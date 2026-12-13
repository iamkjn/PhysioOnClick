import { describe, expect, it } from "vitest";

import sitemap from "@/app/sitemap";

describe("sitemap exclusions", () => {
  it("leaves out the never-crawled online-era pages but keeps their siblings", async () => {
    const urls = (await sitemap()).map((e) => e.url.replace("https://physioonclick.co.uk", ""));
    for (const gone of [
      "/how-online-physiotherapy-works",
      "/guides/what-online-physiotherapy-cannot-do",
      "/online-physiotherapy-for/low-back-pain",
      "/online-physiotherapy-for/rotator-cuff-repair-rehab",
      "/online-physiotherapy-for/multiple-sclerosis",
    ]) {
      expect(urls).not.toContain(gone);
    }
    expect(urls).toContain("/guides");
    expect(urls).toContain("/online-physiotherapy-for/neck-pain");
  });
});
