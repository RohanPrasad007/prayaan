/**
 * Authentication and OTP Challenge models
 */

export interface OTPChallenge {
  challengeId: string;
  maskedPhone?: string;
  maskedEmail?: string;
  expiresAt: string;
  resendAvailableAt: string;
  attemptsRemaining: number;
}

export interface DriverSession {
  userId?: string;
  /** Server session identifier for the UI; transport credentials stay in SecureStore. */
  sessionToken: string;
  driverId: string;
  expiresAt: string;
  issuedAt: string;
  isSimulated: boolean;
}

export interface AuthCredentials {
  email: string;
  phone?: string;
  otp: string;
}
