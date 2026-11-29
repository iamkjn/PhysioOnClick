import { describe, expect, it } from "vitest";
import { paymentMessage, whatsappShareUrl } from "@/lib/payment-share";

const URL_ = "https://physioonclick.co.uk/pay/abc";

describe("whatsappShareUrl", () => {
  it("opens the patient's own chat for UK and international numbers", () => {
    expect(whatsappShareUrl("07557 684395", "Hi")).toBe("https://wa.me/447557684395?text=Hi");
    expect(whatsappShareUrl("+44 (0)7557 684395", "Hi")).toBe("https://wa.me/447557684395?text=Hi");
    expect(whatsappShareUrl("+1 416 555 0100", "Hi")).toBe("https://wa.me/14165550100?text=Hi");
    expect(whatsappShareUrl("0044 7557 684395", "Hi")).toBe("https://wa.me/447557684395?text=Hi");
  });
  it("lets the sender choose the chat when there is no usable number", () => {
    for (const phone of [undefined, "", "12345", "ask daughter"]) {
      expect(whatsappShareUrl(phone, "a & b")).toBe("https://wa.me/?text=a%20%26%20b");
    }
  });
});

describe("paymentMessage", () => {
  it("greets the holder and names the family member", () => {
    const text = paymentMessage({ holderName: "Atiya Abedin", patientName: "Saera Abedin", title: "Initial assessment", amountPence: 8000, url: URL_ });
    expect(text).toContain("Hello Atiya,");
    expect(text).toContain("£80");
    expect(text).toContain("Initial assessment for Saera Abedin");
    expect(text).toContain(URL_);
  });
  it("does not name the patient to themselves", () => {
    const text = paymentMessage({ holderName: "John Smith", patientName: "John Smith", title: "Follow-up", amountPence: 7000, url: URL_ });
    expect(text).toContain("Hello John,");
    expect(text).not.toContain("for John");
  });
});
