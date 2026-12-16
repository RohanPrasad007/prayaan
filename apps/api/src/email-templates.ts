import { createElement } from 'react';
import {
  Body,
  Container,
  Head,
  Heading,
  Html,
  Preview,
  Section,
  Text,
} from '@react-email/components';
import { emailProductName } from './email-brand.js';
import { render } from '@react-email/render';
import {
  otpMessageCopy,
  presentationLocales,
  resolvePresentationLanguage,
} from './presentation-language.js';

export async function renderOtpEmail(
  code: string,
  purpose: 'sign-in' | 'action confirmation',
  configuredProductName?: string,
  language: unknown = 'en',
) {
  const productName = emailProductName(configuredProductName);
  const copy = otpMessageCopy(language, productName, code);
  const subject =
    purpose === 'sign-in' ? copy.signInSubject : copy.actionSubject;
  const text = purpose === 'sign-in' ? copy.signInText : copy.actionText;
  const html = await render(
    createElement(
      Html,
      { lang: presentationLocales[resolvePresentationLanguage(language)] },
      createElement(Head),
      createElement(Preview, null, subject),
      createElement(
        Body,
        {
          style: {
            backgroundColor: '#f5f5f4',
            fontFamily: 'Arial, sans-serif',
          },
        },
        createElement(
          Container,
          {
            style: {
              maxWidth: '520px',
              margin: '40px auto',
              padding: '32px',
              backgroundColor: '#fff',
            },
          },
          createElement(Heading, null, copy.heading),
          createElement(
            Text,
            null,
            purpose === 'sign-in'
              ? copy.signInInstruction
              : copy.actionInstruction,
          ),
          createElement(
            Section,
            {
              style: {
                fontSize: '30px',
                fontWeight: 'bold',
                letterSpacing: '6px',
                padding: '16px 0',
              },
            },
            code,
          ),
          createElement(Text, null, copy.expiry),
        ),
      ),
    ),
  );
  return { subject, text, html };
}
