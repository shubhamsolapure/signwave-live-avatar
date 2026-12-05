import { describe, expect, it } from "vitest";
import { parseResearchSignXml } from "./parser";
import { HAMNOSYS_RESEARCH_FIXTURES } from "./fixtures";

describe("HamNoSys research XML adapter", () => {
  it("parses the synthetic research fixtures without claiming ISL validity", () => {
    for (const fixture of HAMNOSYS_RESEARCH_FIXTURES) {
      const parsed = parseResearchSignXml(fixture.xml);
      expect(parsed.status).toBe("experimental");
      expect(parsed.validation.valid).toBe(true);
      expect(parsed.validation.messages.join(" ")).toContain("not a verified ISL sign");
    }
  });

  it("rejects malformed XML", () => {
    expect(() => parseResearchSignXml("<research-sign><hand></research-sign>")).toThrow();
  });

  it("rejects unknown elements", () => {
    expect(() => parseResearchSignXml('<research-sign><script /></research-sign>')).toThrow("Unsupported XML element");
  });

  it("rejects unsupported attributes and tokens", () => {
    expect(() => parseResearchSignXml('<research-sign unexpected="x"><hand side="right" handshape="flat" location="chest" movement="hold"/></research-sign>')).toThrow("Unsupported attribute");
    expect(() => parseResearchSignXml('<research-sign><hand side="right" handshape="invented" location="chest" movement="hold"/></research-sign>')).toThrow("Unsupported handshape token");
  });

  it("rejects repetition counts outside the supported range", () => {
    expect(() => parseResearchSignXml('<research-sign><hand side="right" handshape="flat" location="chest" movement="tap" repetitions="3"/></research-sign>')).toThrow("Repetitions must be 1 or 2");
  });
});
