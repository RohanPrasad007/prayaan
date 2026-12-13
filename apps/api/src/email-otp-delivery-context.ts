import { AsyncLocalStorage } from "node:async_hooks";

// Better Auth 1.7 catches sendVerificationOTP errors before returning its
// response. The HTTP adapter checks this request-local flag after the plugin
// has awaited SMTP, so clients receive a reliable failure status.
export const emailOtpDeliveryContext = new AsyncLocalStorage<{ failed: boolean }>();
