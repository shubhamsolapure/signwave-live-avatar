import { describe, expect, it } from "vitest";
import {
  getLocalDateKey,
  getPreviousDateKey,
  getUpdatedPracticeStreak,
  isPracticeStreakActive,
} from "./practice-progress";

describe("practice progress dates", () => {
  it("uses the local calendar date rather than a UTC date", () => {
    expect(getLocalDateKey(new Date(2026, 10, 29, 23, 30))).toBe("2026-11-29");
  });

  it("finds the previous date across month and year boundaries", () => {
    expect(getPreviousDateKey("2026-01-01")).toBe("2025-12-31");
    expect(getPreviousDateKey("2026-03-01")).toBe("2026-02-28");
  });

  it("starts a new streak after the first practice day", () => {
    expect(getUpdatedPracticeStreak(null, 0, "2026-11-29")).toBe(1);
  });

  it("increments only when the previous practice day was yesterday", () => {
    expect(getUpdatedPracticeStreak("2026-11-28", 4, "2026-11-29")).toBe(5);
  });

  it("does not increment more than once on the same day", () => {
    expect(getUpdatedPracticeStreak("2026-11-29", 4, "2026-11-29")).toBe(4);
  });

  it("restarts after a missed day", () => {
    expect(getUpdatedPracticeStreak("2026-11-27", 8, "2026-11-29")).toBe(1);
  });

  it("keeps a streak active only for today or yesterday", () => {
    expect(isPracticeStreakActive("2026-11-29", "2026-11-29")).toBe(true);
    expect(isPracticeStreakActive("2026-11-28", "2026-11-29")).toBe(true);
    expect(isPracticeStreakActive("2026-11-27", "2026-11-29")).toBe(false);
    expect(isPracticeStreakActive(null, "2026-11-29")).toBe(false);
  });
});
