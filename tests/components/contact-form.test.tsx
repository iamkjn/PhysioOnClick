import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/firebase", () => ({
  auth: null,
  db: null,
  storage: null,
}));

// The form must never write to the database from the browser (that would skip the
// server's rate limit and spam check). If anything tries, this mock records it.
const addDocMock = vi.fn();
vi.mock("firebase/firestore", () => ({
  addDoc: (...args: unknown[]) => addDocMock(...args),
  collection: vi.fn(),
  serverTimestamp: vi.fn(),
}));

vi.mock("@/lib/patient-account", () => ({
  ensurePatientRecord: vi.fn(),
  mergePatientProfileDetails: vi.fn(),
}));

import { ContactForm } from "@/components/contact-form";

async function fillValidForm() {
  const user = userEvent.setup();

  await user.type(screen.getByPlaceholderText("Your name"), "Test Patient");
  await user.type(screen.getByPlaceholderText("your@email.com"), "patient@example.com");
  await user.type(screen.getByPlaceholderText("07xxx xxxxxx"), "07721904401");
  await user.selectOptions(screen.getByDisplayValue("Select service"), "Follow-Up Session");
  await user.type(
    screen.getByPlaceholderText("Tell us about your condition or question..."),
    "This is a valid enquiry message with enough detail.",
  );
  await user.click(screen.getByRole("checkbox", { name: /i consent/i }));

  return user;
}

async function submit() {
  const user = userEvent.setup();
  render(<ContactForm />);
  await fillValidForm();
  await user.click(screen.getByRole("button", { name: /send enquiry/i }));
}

describe("ContactForm", () => {
  beforeEach(() => {
    addDocMock.mockReset();
    global.fetch = vi.fn();
  });

  it("shows email success when the API sends the notification", async () => {
    (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce(
      new Response(JSON.stringify({ ok: true, saved: true, emailSent: true }), { status: 200 }),
    );

    await submit();

    await waitFor(() => {
      expect(screen.getByText(/notification has also been emailed/i)).toBeInTheDocument();
    });
    expect(screen.queryByText(/we could not save your enquiry/i)).not.toBeInTheDocument();
  });

  it("counts an enquiry that was emailed but not stored as sent", async () => {
    (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce(
      new Response(JSON.stringify({ ok: true, saved: false, emailSent: true }), { status: 200 }),
    );

    await submit();

    await waitFor(() => {
      expect(screen.getByText(/notification has also been emailed/i)).toBeInTheDocument();
    });
    expect(screen.queryByText(/we could not save your enquiry/i)).not.toBeInTheDocument();
  });

  it("says it could not send, and offers email, when the server could not be reached", async () => {
    (global.fetch as ReturnType<typeof vi.fn>).mockRejectedValueOnce(new TypeError("network down"));

    await submit();

    await waitFor(() => {
      expect(screen.getByText(/we could not save your enquiry/i)).toBeInTheDocument();
    });
    expect(screen.getByRole("link", { name: /email instead/i })).toBeInTheDocument();
    expect(addDocMock).not.toHaveBeenCalled();
  });

  it("does not claim success when the server neither stored nor emailed the enquiry", async () => {
    (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce(
      new Response(JSON.stringify({ ok: true, saved: false, emailSent: false }), { status: 200 }),
    );

    await submit();

    await waitFor(() => {
      expect(screen.getByText(/we could not save your enquiry/i)).toBeInTheDocument();
    });
    expect(addDocMock).not.toHaveBeenCalled();
  });

  it("tells the visitor to wait when rate limited, without writing anywhere else", async () => {
    (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce(
      new Response(JSON.stringify({ error: "Too many enquiries sent. Please wait a minute and try again." }), { status: 429 }),
    );

    await submit();

    await waitFor(() => {
      expect(screen.getByText(/too many enquiries sent/i)).toBeInTheDocument();
    });
    expect(addDocMock).not.toHaveBeenCalled();
  });
});
