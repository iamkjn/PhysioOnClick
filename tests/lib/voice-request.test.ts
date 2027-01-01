import { describe, expect, it } from "vitest";

import {
  buildVoiceRequestBody,
  postcodeCovered,
  EMPTY_VOICE_ANSWERS,
  matchConcern,
  matchUrgency,
  parseCommand,
  parseSpokenConsent,
  parseSpokenName,
  cleanConcernNote,
  collapseRepeats,
  parseSpokenPhone,
  parseSpokenPostcode,
  isEmergencyText,
  parseYesNo,
  pickBestVoice,
  phoneForSpeech,
  postcodeForSpeech,
  spokenToDigits,
} from "@/lib/voice-request";
import { parseVisitRequest } from "@/lib/visit-request";

describe("spokenToDigits", () => {
  it("reads number words, oh and digits", () => {
    expect(spokenToDigits("oh seven one two three")).toBe("07123");
    expect(spokenToDigits("07123 456 789")).toBe("07123456789");
  });
  it("handles double and triple", () => {
    expect(spokenToDigits("double seven")).toBe("77");
    expect(spokenToDigits("triple five")).toBe("555");
    expect(spokenToDigits("zero seven double one")).toBe("0711");
  });
});

describe("parseSpokenPhone", () => {
  it("adds the leading 0 when someone says only ten digits", () => {
    expect(parseSpokenPhone("7700 900123")).toBe("07700 900123");
    expect(parseSpokenPhone("seven seven zero zero nine zero zero one two three")).toBe("07700 900123");
    expect(parseSpokenPhone("141 496 0123")).toBe("01414 960123");
  });
  it("handles +44 with or without the (0), and 0044", () => {
    expect(parseSpokenPhone("+44 (0) 7700 900123")).toBe("07700 900123");
    expect(parseSpokenPhone("0044 7700 900123")).toBe("07700 900123");
  });
  it("rejects numbers that are too short or obviously made up", () => {
    expect(parseSpokenPhone("7700 9001")).toBe("");
    expect(parseSpokenPhone("07777 777777")).toBe("");
    expect(parseSpokenPhone("9700 900123")).toBe("");
  });

  it("accepts a UK mobile said in words and formats it like the form", () => {
    expect(parseSpokenPhone("oh seven one two three four five six seven eight nine")).toBe("07123 456789");
  });
  it("accepts digits as the recogniser usually returns them", () => {
    expect(parseSpokenPhone("07123456789")).toBe("07123 456789");
  });
  it("turns +44 into 0", () => {
    expect(parseSpokenPhone("plus four four seven one two three four five six seven eight nine")).toBe("07123 456789");
  });
  it("rejects too few digits", () => {
    expect(parseSpokenPhone("oh seven one two three")).toBe("");
    expect(parseSpokenPhone("hello there")).toBe("");
  });
});

describe("read-back helpers", () => {
  it("reads a phone number digit by digit in two chunks", () => {
    expect(phoneForSpeech("07123 456789")).toBe("0 7 1 2 3, 4 5 6 7 8 9");
  });
  it("reads a postcode character by character", () => {
    expect(postcodeForSpeech("G72 8FE")).toBe("G, 7, 2, 8, F, E");
  });
});

describe("parseSpokenPostcode", () => {
  it("accepts a typed-style postcode", () => {
    expect(parseSpokenPostcode("G72 8FE")).toBe("G72 8FE");
    expect(parseSpokenPostcode("g728fe")).toBe("G72 8FE");
  });
  it("accepts letters and numbers spoken separately", () => {
    expect(parseSpokenPostcode("g seven two eight f e")).toBe("G72 8FE");
    expect(parseSpokenPostcode("my postcode is G 72 8 F E")).toBe("G72 8FE");
  });
  it("accepts double digits and mis-heard letters", () => {
    expect(parseSpokenPostcode("g double seven eight gee e")).toBe("G77 8GE");
  });
  it("accepts a four-character outward code", () => {
    expect(parseSpokenPostcode("EH54 6XX")).toBe("EH54 6XX");
  });
  it("rejects anything that is not a full postcode", () => {
    expect(parseSpokenPostcode("Glasgow")).toBe("");
    expect(parseSpokenPostcode("G72")).toBe("");
  });
});

describe("parseSpokenName", () => {
  it("strips the lead-in and tidies the case", () => {
    expect(parseSpokenName("my name is krunal nayak")).toBe("Krunal Nayak");
    expect(parseSpokenName("It's Jane Smith.")).toBe("Jane Smith");
    expect(parseSpokenName("Hello, this is mary o'neil")).toBe("Mary O'neil");
  });
  it("keeps names already in mixed case", () => {
    expect(parseSpokenName("McDonald")).toBe("McDonald");
  });
  it("rejects blanks, numbers and long rambles", () => {
    expect(parseSpokenName("")).toBe("");
    expect(parseSpokenName("my name is")).toBe("");
    expect(parseSpokenName("0712345")).toBe("");
    expect(parseSpokenName("well I was thinking that maybe someone could come round")).toBe("");
  });
});

describe("parseYesNo", () => {
  it("hears yes and no", () => {
    expect(parseYesNo("yes")).toBe(true);
    expect(parseYesNo("Yeah that's right")).toBe(true);
    expect(parseYesNo("no")).toBe(false);
    expect(parseYesNo("no that's wrong")).toBe(false);
  });
  it("does not guess", () => {
    expect(parseYesNo("banana")).toBeNull();
    expect(parseYesNo("yes no")).toBeNull();
    expect(parseYesNo("")).toBeNull();
  });
});

describe("parseSpokenConsent", () => {
  it("counts only an explicit agreement", () => {
    expect(parseSpokenConsent("I agree")).toBe(true);
    expect(parseSpokenConsent("yes I agree")).toBe(true);
    expect(parseSpokenConsent("yes")).toBe(true);
  });
  it("treats a refusal, or anything unclear, as not agreed", () => {
    expect(parseSpokenConsent("I do not agree")).toBe(false);
    expect(parseSpokenConsent("no")).toBe(false);
    expect(parseSpokenConsent("I'm not sure")).toBeNull();
    expect(parseSpokenConsent("what does that mean")).toBeNull();
    expect(parseSpokenConsent("")).toBeNull();
  });
});

describe("matchConcern / matchUrgency", () => {
  it("maps what was said to a condition tile", () => {
    expect(matchConcern("I've got a bad back")).toBe("back-neck");
    expect(matchConcern("my mum had a stroke")).toBe("neuro");
    expect(matchConcern("after my knee replacement")).toBe("post-surgery");
    expect(matchConcern("my dad keeps falling")).toBe("falls");
    expect(matchConcern("something unusual")).toBe("other");
  });
  it("maps urgency and leaves unknown blank", () => {
    expect(matchUrgency("as soon as possible")).toBe("asap");
    expect(matchUrgency("sometime this week")).toBe("week");
    expect(matchUrgency("I'm flexible")).toBe("flexible");
    expect(matchUrgency("purple")).toBe("");
  });
});

describe("parseCommand", () => {
  it("recognises the global commands", () => {
    expect(parseCommand("stop")).toBe("stop");
    expect(parseCommand("can you repeat that")).toBe("repeat");
    expect(parseCommand("start over please")).toBe("restart");
    expect(parseCommand("go back")).toBe("back");
    expect(parseCommand("Krunal Nayak")).toBeNull();
  });
});

describe("buildVoiceRequestBody", () => {
  const answers = {
    ...EMPTY_VOICE_ANSWERS,
    name: "Jane Smith",
    phone: "07123 456789",
    postcode: "G72 8FE",
    concern: "back-neck",
    urgency: "asap",
    note: "bad back for two weeks",
  };

  it("is accepted by the same validation the full form uses", () => {
    const parsed = parseVisitRequest(buildVoiceRequestBody(answers, { channel: "direct" }));
    expect("value" in parsed).toBe(true);
    if ("value" in parsed) {
      expect(parsed.value.name).toBe("Jane Smith");
      expect(parsed.value.postcode).toBe("G72 8FE");
      expect(parsed.value.concern).toBe("back-neck");
      expect(parsed.value.note).toContain("bad back for two weeks");
    }
  });

  it("always carries the consent the patient gave aloud, and the voice marker", () => {
    const body = buildVoiceRequestBody(answers, { channel: "direct" });
    expect(body.consent).toBe(true);
    expect(body.via).toBe("voice");
  });

  it("caps the spoken note at the form's limit", () => {
    const body = buildVoiceRequestBody({ ...answers, note: "x".repeat(900) }, { channel: "direct" });
    expect(body.note.length).toBeLessThanOrEqual(500);
  });
});

describe("isEmergencyText", () => {
  it("stops the booking for emergencies", () => {
    expect(isEmergencyText("she has chest pain")).toBe(true);
    expect(isEmergencyText("he can't breathe")).toBe(true);
    expect(isEmergencyText("I think he is having a stroke")).toBe(true);
    expect(isEmergencyText("we need an ambulance")).toBe(true);
  });
  it("lets ordinary requests through", () => {
    expect(isEmergencyText("my mum had a stroke last year")).toBe(false);
    expect(isEmergencyText("bad back for two weeks")).toBe(false);
  });
});

describe("pickBestVoice", () => {
  it("prefers a natural British voice over a plain one", () => {
    const voices = [
      { name: "Alex", lang: "en-US", localService: true },
      { name: "Google UK English Female", lang: "en-GB" },
      { name: "Microsoft Sonia Online (Natural) - English (United Kingdom)", lang: "en-GB" },
    ];
    expect(pickBestVoice(voices)?.name).toContain("Sonia");
  });
  it("uses an enhanced Apple voice when that is the best on offer", () => {
    const voices = [
      { name: "Fred", lang: "en-US", localService: true },
      { name: "Samantha", lang: "en-US", localService: true },
      { name: "Serena (Enhanced)", lang: "en-GB", localService: true },
    ];
    expect(pickBestVoice(voices)?.name).toBe("Serena (Enhanced)");
  });
  it("never picks a novelty voice, and returns null with no English voice", () => {
    expect(pickBestVoice([{ name: "Zarvox", lang: "en-US" }, { name: "Daniel", lang: "en-GB" }])?.name).toBe("Daniel");
    expect(pickBestVoice([{ name: "Amelie", lang: "fr-FR" }])).toBeNull();
    expect(pickBestVoice([])).toBeNull();
  });
});

describe("smart answer cleaning", () => {
  it("collapses a phrase the phone recognised twice", () => {
    expect(collapseRepeats("Krunal NayakKrunal Nayak")).toBe("Krunal Nayak");
    expect(collapseRepeats("Krunal Nayak Krunal Nayak")).toBe("Krunal Nayak");
    expect(collapseRepeats("07700 900123 07700 900123")).toBe("07700 900123");
    expect(collapseRepeats("Anna Banana")).toBe("Anna Banana");
  });
  it("keeps only the name, whatever words come before or after it", () => {
    expect(parseSpokenName("Krunal NayakKrunal Nayak")).toBe("Krunal Nayak");
    expect(parseSpokenName("my name is krunal nayak")).toBe("Krunal Nayak");
    expect(parseSpokenName("my full name is my name is krunal nayak")).toBe("Krunal Nayak");
    expect(parseSpokenName("hi, it's Jane Smith, thanks")).toBe("Jane Smith");
    expect(parseSpokenName("um my first name is Priya and last name is Shah")).toBe("Priya Shah");
    expect(parseSpokenName("yes")).toBe("");
  });
  it("keeps only the problem in the note", () => {
    expect(cleanConcernNote("um I have a bad back")).toBe("Bad back");
    expect(cleanConcernNote("I need help with my knee after surgery")).toBe("My knee after surgery");
    expect(cleanConcernNote("knee pain")).toBe("Knee pain");
  });
  it("reads a postcode or phone said twice", () => {
    expect(parseSpokenPostcode("G72 8FE G72 8FE")).toBe("G72 8FE");
    expect(parseSpokenPhone("07700900123 07700900123")).toBe("07700 900123");
  });
});

describe("outside the home-visit area", () => {
  const base = { name: "Jane Smith", phone: "07700 900123", postcode: "AB10 1AA", concern: "back-neck", urgency: "asap", note: "bad back" };
  it("sends a home visit by default", () => {
    const body = buildVoiceRequestBody(base, { channel: "direct" });
    expect(body.visitType).toBe("home");
    expect(body.note).toBe("Said by voice: bad back");
  });
  it("treats Aberdeen as outside and Glasgow as inside", () => {
    expect(postcodeCovered("AB10 1AA")).toBe(false);
    expect(postcodeCovered("G72 8FE")).toBe(true);
  });
  it("passes the server's own checks as a video request", () => {
    const parsed = parseVisitRequest(buildVoiceRequestBody({ ...base, visit: "video" }, { channel: "direct" }));
    expect("value" in parsed).toBe(true);
    if ("value" in parsed) expect(parsed.value.visitType).toBe("video");
  });
  it("sends an online video assessment when they chose it, and says so in the note", () => {
    const body = buildVoiceRequestBody({ ...base, visit: "video" }, { channel: "direct" });
    expect(body.visitType).toBe("video");
    expect(body.note).toContain("asked for an online video assessment");
    expect(body.note).toContain("Said by voice: bad back");
    expect(body.note.length).toBeLessThanOrEqual(500);
  });
});
