import { config } from "./config.js";

export function isSimulatedVerificationEnabled(
  nodeEnv: "development" | "test" | "production",
  allowDemoKyc: "true" | "false",
  verificationMode: "strict" | "simulated",
): boolean {
  return verificationMode === "simulated" || (nodeEnv !== "production" && allowDemoKyc === "true");
}

export function simulatedVerificationEnabled(): boolean {
  return isSimulatedVerificationEnabled(config.NODE_ENV, config.ALLOW_DEMO_KYC, config.VERIFICATION_MODE);
}
