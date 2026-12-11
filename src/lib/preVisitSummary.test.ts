import { describe, expect, it } from "vitest";
import { canSavePreVisitSummary, EMPTY_PRE_VISIT_SUMMARY, linesToList, parsePreVisitSummary } from "./preVisitSummary";

describe("pre-visit summary", () => {
  it("keeps only patient-report fields and removes non-string list items", () => {
    const parsed = parsePreVisitSummary({
      chief_concern: "Headache",
      symptoms: ["Throbbing", 42, "Light sensitivity"],
      questions: ["Could this be related to posture?"],
      diagnosis: "Migraine",
    });
    expect(parsed?.symptoms).toEqual(["Throbbing", "Light sensitivity"]);
    expect(parsed?.questions).toEqual(["Could this be related to posture?"]);
    expect(parsed).not.toHaveProperty("diagnosis");
  });

  it("rejects an object without a main concern", () => {
    expect(parsePreVisitSummary({ symptoms: ["Cough"] })).toBeNull();
  });

  it("requires a reviewable main concern before saving or sharing", () => {
    expect(canSavePreVisitSummary("A headache for three days", null)).toBe(false);
    expect(canSavePreVisitSummary("A headache for three days", EMPTY_PRE_VISIT_SUMMARY)).toBe(false);
    expect(canSavePreVisitSummary("A headache for three days", { ...EMPTY_PRE_VISIT_SUMMARY, chief_concern: "Headache" })).toBe(true);
  });

  it("enforces the concern length limits", () => {
    const summary = { ...EMPTY_PRE_VISIT_SUMMARY, chief_concern: "Cough" };
    expect(canSavePreVisitSummary("short", summary)).toBe(false);
    expect(canSavePreVisitSummary("x".repeat(4001), summary)).toBe(false);
  });

  it("uses one non-empty line per symptom or question", () => {
    expect(linesToList("Cough\n\n  Fever  \n")).toEqual(["Cough", "Fever"]);
  });
});
