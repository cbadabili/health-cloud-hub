import { describe, expect, it, vi } from "vitest";

vi.mock("@/integrations/supabase/client", () => ({ supabase: {} }));

import { bmi, buildClinicalDocumentPath, parseVitals, summariseVitals, validateClinicalFile } from "./encounters";

describe("parseVitals", () => {
  it("accepts a normal set and rounds decimals", () => {
    const result = parseVitals({ systolic: "128", diastolic: "82", temperature_c: "37,14", pulse: "" });
    expect(result).toEqual({ values: { systolic: 128, diastolic: 82, temperature_c: 37.1 } });
  });

  it("refuses an empty form, half a blood pressure and impossible values", () => {
    expect(parseVitals({})).toEqual({ error: "Enter at least one measurement." });
    expect(parseVitals({ systolic: "120" })).toEqual({ error: "Enter both systolic and diastolic blood pressure." });
    expect(parseVitals({ systolic: "80", diastolic: "120" })).toEqual({ error: "Systolic pressure must be higher than diastolic." });
    expect("error" in parseVitals({ pulse: "400" })).toBe(true);
    expect("error" in parseVitals({ pulse: "72.5" })).toBe(true);
    expect("error" in parseVitals({ spo2: "abc" })).toBe(true);
  });
});

describe("vitals summary", () => {
  it("calculates BMI and summarises", () => {
    expect(bmi(70, 175)).toBe(22.9);
    expect(bmi(null, 175)).toBeNull();
    expect(summariseVitals({ systolic: 120, diastolic: 80, weight_kg: 70, height_cm: 175 })).toBe("BP 120/80 · 70 kg · 175 cm · BMI 22.9");
  });
});

describe("clinical documents", () => {
  const file = (type: string, size: number, name = "x") => new File([new Uint8Array(size)], name, { type });

  it("allows PDF/JPG/PNG up to 10 MB", () => {
    expect(validateClinicalFile(file("application/pdf", 10))).toBeNull();
    expect(validateClinicalFile(file("image/gif", 10))).toMatch(/PDF, JPG or PNG/);
    expect(validateClinicalFile(file("image/png", 0))).toMatch(/empty/);
    expect(validateClinicalFile(file("image/png", 10 * 1024 * 1024 + 1))).toMatch(/10 MB/);
  });

  it("stores files in the practice and patient folder under a random name", () => {
    expect(buildClinicalDocumentPath("p1", "pt1", file("image/jpeg", 1, "Mpho's lab result.jpeg"), "abc")).toBe("p1/pt1/abc.jpg");
  });
});
