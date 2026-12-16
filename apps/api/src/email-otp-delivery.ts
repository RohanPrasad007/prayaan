import nodemailer from 'nodemailer';
import { brandedEmailSender } from './email-brand.js';
import { renderOtpEmail } from './email-templates.js';
import { config } from './config.js';
import { requestPresentationLanguage } from './presentation-language.js';

export type SmtpSettings = {
  host: string;
  port: number;
  user: string;
  password: string;
  from: string;
};

export type SmtpDeliveryReceipt = { messageId: string };

export async function sendEmailOtp(
  email: string,
  otp: string,
  settings: SmtpSettings,
  purpose: 'sign-in' | 'action confirmation' = 'sign-in',
): Promise<SmtpDeliveryReceipt> {
  const message = await renderOtpEmail(
    otp,
    purpose,
    config.EMAIL_PRODUCT_NAME,
    requestPresentationLanguage.getStore(),
  );
  const transport = nodemailer.createTransport({
    host: settings.host,
    port: settings.port,
    secure: settings.port === 465,
    requireTLS: settings.port !== 465,
    auth: { user: settings.user, pass: settings.password },
    connectionTimeout: 8000,
    greetingTimeout: 8000,
    socketTimeout: 8000,
  });
  const result = await transport.sendMail({
    from: brandedEmailSender(settings.from, config.EMAIL_PRODUCT_NAME),
    to: email,
    ...message,
  });
  if (!result.accepted.includes(email))
    throw new Error('SMTP_RECIPIENT_REJECTED');
  return { messageId: result.messageId };
}
