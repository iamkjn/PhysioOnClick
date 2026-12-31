import { describe, expect, it } from "vitest";

import { BORDERLINE_AT, HOLD_AT, scoreSubmission, senderKeys } from "@/lib/spam-check";

// The cold sales pitch that reached the contact form on 31 Dec 2026, with the
// sender's name, address, number and links replaced by placeholders.
const pitch = {
  name: "Alex Example",
  email: "mail@examplestudio.eu",
  phone: "0761234567",
  message:
    "Dear team at PhysioOnClick :) I'm Alex, and I've been building websites and automations for several years. " +
    "I took a close look at your website and found a smaller error that's easy to miss when it's your own site. " +
    "I'd be happy to tell you what it is, free of charge. Here's what I can offer you: - Would you like to fix it " +
    "yourself? I'll send you exact instructions at a low price. - Would you rather not deal with it at all? I'm " +
    "happy to fix it for you. - Would you like something new? I'll build you a preview of how your new website " +
    "could look in a modern design, with or without online booking. You don't have to order anything for it, the " +
    "preview is completely free and without obligation. I also build automations that take a lot of everyday work " +
    "off your hands. A phone assistant books appointments according to your rules, and automatic reminders make " +
    "sure fewer appointments are missed. You can try my phone assistant right away on my website: " +
    "https://example-systems.com/en/physioonclick Just reply with Error, Instructions, Fix or Preview and I'll " +
    "get back to you :) If this isn't of interest, a short reply with Unsubscribe or Stop is enough, and you " +
    "won't hear from me again. Kind regards :) Alex Example Systems Hauptstrasse 1, 1234 Exampledorf, Austria " +
    "WhatsApp +41 76 123 45 67",
};

describe("scoreSubmission: sales pitches are held", () => {
  it("holds the 31 Dec cold pitch, with reasons", () => {
    const v = scoreSubmission(pitch);
    expect(v.level).toBe("held");
    expect(v.score).toBeGreaterThanOrEqual(HOLD_AT);
    expect(v.reasons.join(" | ")).toMatch(/link/i);
    expect(v.reasons.join(" | ")).toMatch(/unsubscribe|opt-out/i);
  });

  it("holds a shorter SEO / lead-generation pitch", () => {
    const v = scoreSubmission({
      name: "Sam Rankwell",
      email: "sam@rankwell-seo.com",
      phone: "",
      message:
        "Hi, I help physio clinics get more patients with Google. We offer a free audit of your website and can " +
        "improve your SEO and Google rankings quickly. Reply STOP to opt out of further messages.",
    });
    expect(v.level).toBe("held");
  });

  it("holds an obvious link-and-crypto scam", () => {
    const v = scoreSubmission({
      name: "Pat Lee",
      email: "pat@mailbox.example",
      phone: "",
      message: "Great investment opportunity in bitcoin, see www.cryptodeal.example for guaranteed results today.",
    });
    expect(v.level).toBe("held");
  });
});

describe("scoreSubmission: real patients are never held", () => {
  const patients: Array<[string, { name: string; email: string; phone: string; message: string }]> = [
    [
      "mentions the website they found us on",
      {
        name: "Jean Brown",
        email: "jean.brown@gmail.com",
        phone: "07700 900123",
        message:
          "I found you through your website. I've had lower back pain for three weeks and wondered if you could visit me at home in Giffnock.",
      },
    ],
    [
      "gives a relative's contact details",
      {
        name: "Sam Taylor",
        email: "sam@example.com",
        phone: "+44 7700 900123",
        message:
          "My dad (78) had a stroke in October and needs help with walking. Do you do home visits in Paisley? You can also reach my wife at wife.taylor@example.com.",
      },
    ],
    [
      "asks about the free chat",
      {
        name: "Priya Shah",
        email: "priya@outlook.com",
        phone: "",
        message:
          "Do you offer a free consultation first? I work on a laptop all day and my neck and shoulder are really stiff.",
      },
    ],
    [
      "short and plain",
      { name: "Anne Reid", email: "anne@example.com", phone: "", message: "Hi, how much is a home visit in Clydebank? Thanks, Anne" },
    ],
    [
      "writes for a parent",
      {
        name: "Chris Ma",
        email: "chris@example.com",
        phone: "0141 496 0000",
        message:
          "I'd like to book a session for my mother. She's 82 and had a fall last month, and she is nervous, so she would prefer someone at home.",
      },
    ],
    [
      "is a web developer with a sore wrist",
      {
        name: "Dev Patel",
        email: "dev@example.com",
        phone: "07700 900456",
        message:
          "I'm a web developer and sit at a desk all day. My wrist hurts and my elbow aches. Can you help? My site is mysite.com if you want to see what I do.",
      },
    ],
    [
      "cites the practice's own web address",
      {
        name: "Lena Ford",
        email: "lena@example.com",
        phone: "",
        message: "I saw physioonclick.co.uk on Facebook. My knee swells after walking, can someone call me back?",
      },
    ],
  ];

  it.each(patients)("%s", (_label, input) => {
    const v = scoreSubmission(input);
    expect(v.level).not.toBe("held");
    expect(v.score).toBeLessThan(BORDERLINE_AT);
  });

  it("does not hold a care home that sends a link and mentions a partnership (delivered, at most labelled)", () => {
    const v = scoreSubmission({
      name: "Morag Dunn",
      email: "manager@sunnycarehome.co.uk",
      phone: "0141 496 0001",
      message:
        "We are a care home in Paisley and would like to explore a partnership for physiotherapy for several residents. See www.sunnycarehome.co.uk for details. Please call me.",
    });
    expect(v.level).not.toBe("held");
  });

  it("scores an empty or missing message as fine", () => {
    expect(scoreSubmission({ name: "A B", message: "" }).level).toBe("ok");
    expect(scoreSubmission({}).level).toBe("ok");
  });
});

describe("scoreSubmission: levels", () => {
  it("labels a middling score as borderline (delivered with a warning label)", () => {
    const v = scoreSubmission({
      name: "Jo Bloggs",
      email: "jo@example.com",
      phone: "",
      message:
        "Hello, we offer web design and SEO services for local businesses like yours. Our team would love to chat about how we can help you.",
    });
    expect(v.score).toBeGreaterThanOrEqual(BORDERLINE_AT);
    expect(v.level === "borderline" || v.level === "held").toBe(true);
  });
});

describe("senderKeys", () => {
  it("makes a stable key per email and per phone number", () => {
    expect(senderKeys({ email: " Mail@ExampleStudio.eu ", phone: "07645 13741" })).toEqual([
      "email:mail@examplestudio.eu",
      "phone:0764513741",
    ]);
  });

  it("treats +44 and 0 forms of the same UK number as one key", () => {
    expect(senderKeys({ phone: "+44 7700 900123" })).toEqual(["phone:07700900123"]);
    expect(senderKeys({ phone: "07700 900123" })).toEqual(["phone:07700900123"]);
  });

  it("skips blanks and implausibly short numbers", () => {
    expect(senderKeys({ email: "", phone: "" })).toEqual([]);
    expect(senderKeys({ phone: "123" })).toEqual([]);
  });

  it("never lets a slash into a document id", () => {
    const [key] = senderKeys({ email: "a/b@example.com" });
    expect(key).not.toContain("/");
  });
});
