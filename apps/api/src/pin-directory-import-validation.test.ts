import { expect, it } from "vitest";
import { assertCompletePinSnapshot, pinField, validSourceDate } from "./pin-directory-import-validation.js";

it("rejects impossible source dates and accepts an actual release date", () => {
  expect(validSourceDate("2026-02-31")).toBe(false);
  expect(validSourceDate("2026-08-10")).toBe(true);
});

it("rejects future release dates using the India calendar day", () => {
  const beforeMidnightInIndia = new Date("2026-11-05T18:29:59.000Z");
  const afterMidnightInIndia = new Date("2026-11-05T18:30:00.000Z");
  expect(validSourceDate("2026-11-06", beforeMidnightInIndia)).toBe(false);
  expect(validSourceDate("2026-11-06", afterMidnightInIndia)).toBe(true);
  expect(validSourceDate("2026-11-07", afterMidnightInIndia)).toBe(false);
});

it("maps postal CSV header variants including Delivery", () => {
  const row = { Pincode: "110001", OfficeName: " Connaught Place ", District: "New Delhi",
    StateName: "Delhi", Delivery: "Delivery" };
  expect(pinField(row, "pincode", "pin")).toBe("110001");
  expect(pinField(row, "statename", "state")).toBe("Delhi");
  expect(pinField(row, "deliverystatus", "delivery")).toBe("Delivery");
});

it("rejects an empty or partial all-India snapshot before commit", () => {
  expect(() => assertCompletePinSnapshot(0, 0, 0, 0)).toThrow("PIN_DIRECTORY_INCOMPLETE");
  expect(() => assertCompletePinSnapshot(100_000, 0, 9_999, 30)).toThrow("PIN_DIRECTORY_INCOMPLETE");
  expect(() => assertCompletePinSnapshot(100_000, 25_000, 15_000, 30)).toThrow("PIN_DIRECTORY_INCOMPLETE");
  expect(() => assertCompletePinSnapshot(100_000, 1_000, 15_000, 30)).not.toThrow();
});
