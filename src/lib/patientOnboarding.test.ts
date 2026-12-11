import { describe, expect, it } from "vitest";
import {
  buildFirstVisitReason,
  filterPatientPractices,
  firstVisitError,
  normalisePatientPractice,
} from "./patientOnboarding";

const practice = normalisePatientPractice({
  practice_id: "practice-1",
  practice_name: "Northbridge Family Clinic",
  country: "BW",
  timezone: "Africa/Gaborone",
  locations: [
    { site_id: "site-1", site_name: "Village Branch", address: "12 Village Road, Gaborone" },
    null,
    { site_id: "invalid" },
  ],
});

describe("patient practice directory", () => {
  it("keeps valid locations and discards malformed entries", () => {
    expect(practice.locations).toEqual([{
      siteId: "site-1",
      siteName: "Village Branch",
      address: "12 Village Road, Gaborone",
    }]);
  });

  it("searches practice names and location addresses without case sensitivity", () => {
    expect(filterPatientPractices([practice], "northbridge")).toHaveLength(1);
    expect(filterPatientPractices([practice], "village road")).toHaveLength(1);
    expect(filterPatientPractices([practice], "missing clinic")).toHaveLength(0);
  });
});

describe("first visit preparation", () => {
  it("requires a meaningful main concern", () => {
    expect(firstVisitError({ concern: "Too short", started: "", additional: "" }))
      .toBe("Describe your main concern in at least 10 characters.");
    expect(firstVisitError({ concern: "A persistent headache", started: "", additional: "" })).toBeNull();
  });

  it("includes the patient's optional details in the booking reason", () => {
    expect(buildFirstVisitReason({
      concern: "  A persistent headache  ",
      started: " Three days ago ",
      additional: " I take no regular medicines ",
    })).toBe("Main concern: A persistent headache\nWhen it started: Three days ago\nMedicines, allergies or questions: I take no regular medicines");
  });

  it("keeps even the longest permitted input within the booking limit", () => {
    const details = { concern: "c".repeat(650), started: "s".repeat(80), additional: "a".repeat(200) };
    expect(buildFirstVisitReason(details)).toHaveLength(998);
    expect(firstVisitError(details)).toBeNull();
  });
});
