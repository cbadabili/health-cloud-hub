import { describe, expect, it } from "vitest";
import { isValidTariffCode, parseAmount, parseQuantity, settledTotals, statusLabel, sumMethods } from "./billing";

describe("parseAmount", () => {
  it("reads plain and formatted amounts", () => {
    expect(parseAmount("150")).toBe(150);
    expect(parseAmount("150.5")).toBe(150.5);
    expect(parseAmount("1,250.00")).toBe(1250);
    expect(parseAmount("1 250,50")).toBe(1250.5);
    expect(parseAmount("P 450.00")).toBe(450);
    expect(parseAmount("R250")).toBe(250);
  });

  it("refuses zero unless allowed, negatives, three decimals and junk", () => {
    expect(parseAmount("0")).toBeNull();
    expect(parseAmount("0", { allowZero: true })).toBe(0);
    expect(parseAmount("-5")).toBeNull();
    expect(parseAmount("1.234")).toBeNull();
    expect(parseAmount("abc")).toBeNull();
    expect(parseAmount("")).toBeNull();
    expect(parseAmount("2000000")).toBeNull();
  });
});

describe("parseQuantity", () => {
  it("accepts positive quantities up to 10,000", () => {
    expect(parseQuantity("1")).toBe(1);
    expect(parseQuantity("0,5")).toBe(0.5);
    expect(parseQuantity("0")).toBeNull();
    expect(parseQuantity("10001")).toBeNull();
    expect(parseQuantity("x")).toBeNull();
  });
});

describe("tariff codes and labels", () => {
  it("matches the database check", () => {
    expect(isValidTariffCode("0190")).toBe(true);
    expect(isValidTariffCode("GP-1.a_b")).toBe(true);
    expect(isValidTariffCode("has space")).toBe(false);
    expect(isValidTariffCode("x".repeat(21))).toBe(false);
  });

  it("names statuses the way patients read them", () => {
    expect(statusLabel("issued")).toBe("Unpaid");
    expect(statusLabel("part_paid")).toBe("Part paid");
    expect(statusLabel("mystery")).toBe("mystery");
  });
});

describe("totals", () => {
  it("ignores voided payments", () => {
    const totals = settledTotals({
      payments: [
        { id: "1", receipt_number: "RC-1", method: "cash", amount: 100, reference: null, received_at: "", voided: false },
        { id: "2", receipt_number: "RC-2", method: "card", amount: 50, reference: null, received_at: "", voided: true },
      ],
      credit_notes: [{ credit_number: "CN-1", amount: 25.5, reason: "x", created_at: "" }],
    });
    expect(totals).toEqual({ paid: 100, credited: 25.5 });
  });

  it("adds payment methods", () => {
    expect(sumMethods({ cash: 100.1, card: 0.2 })).toBe(100.3);
    expect(sumMethods({})).toBe(0);
  });
});
