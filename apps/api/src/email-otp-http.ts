import { emailOtpDeliveryContext } from "./email-otp-delivery-context.js";

export async function checkedEmailOtpResponse(
  request: Request, handler: (request: Request) => Promise<Response>,
): Promise<Response> {
  const delivery = { failed: false };
  const upstream = await emailOtpDeliveryContext.run(delivery, () => handler(request));
  if (!delivery.failed) return upstream;
  return Response.json({ error: { code: "OTP_DELIVERY_UNAVAILABLE",
    message: "Verification code could not be sent. Please try again." } }, { status: 503 });
}
