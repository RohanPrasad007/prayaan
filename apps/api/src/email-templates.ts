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

export async function renderOtpEmail(
  code: string,
  purpose: 'sign-in' | 'action confirmation',
  configuredProductName?: string,
) {
  const productName = emailProductName(configuredProductName);
  const subject =
    purpose === 'sign-in'
      ? `Your ${productName} sign-in code`
      : `Confirm your ${productName} action`;
  const text = `Your ${productName} ${purpose} code is ${code}. It expires in 5 minutes. If you did not request this code, ignore this email.`;
  const html = await render(
    createElement(
      Html,
      null,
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
          createElement(Heading, null, `${productName} verification`),
          createElement(
            Text,
            null,
            `Use this code to ${purpose === 'sign-in' ? 'sign in' : 'confirm your action'}:`,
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
          createElement(
            Text,
            null,
            'The code expires in 5 minutes. If you did not request it, ignore this email.',
          ),
        ),
      ),
    ),
  );
  return { subject, text, html };
}
