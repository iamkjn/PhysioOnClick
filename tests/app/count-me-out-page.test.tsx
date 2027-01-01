import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import CountMeOutPage, { metadata } from "@/app/count-me-out/page";

describe("/count-me-out", () => {
  afterEach(() => window.localStorage.clear());

  it("is kept out of search results", () => {
    expect(metadata.robots).toEqual({ index: false, follow: false });
  });

  it("says this device is counted, and switches it off with one tap", () => {
    render(<CountMeOutPage />);
    expect(screen.getByText(/this device is counted/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /don.t count this device/i }));
    expect(window.localStorage.getItem("poc-internal-device")).toBe("1");
    expect(screen.getByText(/this device is not counted/i)).toBeInTheDocument();
  });

  it("can count the device again", () => {
    window.localStorage.setItem("poc-internal-device", "1");
    render(<CountMeOutPage />);
    expect(screen.getByText(/this device is not counted/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /count this device again/i }));
    expect(window.localStorage.getItem("poc-internal-device")).toBeNull();
    expect(screen.getByText(/this device is counted/i)).toBeInTheDocument();
  });
});
