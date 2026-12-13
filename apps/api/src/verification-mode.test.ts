import { describe, expect, it } from "vitest";
import { isSimulatedVerificationEnabled } from "./verification-mode.js";

describe("simulated verification gate", () => {
  it("keeps production strict even when the legacy development flag is on", () => {
    expect(isSimulatedVerificationEnabled("production", "true", "strict")).toBe(false);
  });

  it("requires the explicit simulated mode for production integration", () => {
    expect(isSimulatedVerificationEnabled("production", "false", "simulated")).toBe(true);
  });

  it("preserves the existing development demo workflow", () => {
    expect(isSimulatedVerificationEnabled("development", "true", "strict")).toBe(true);
    expect(isSimulatedVerificationEnabled("development", "false", "strict")).toBe(false);
  });
});
