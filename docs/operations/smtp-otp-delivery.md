# SMTP OTP delivery investigation

VT's `EMAIL_OTP_ACCEPTED` and `ACTION_OTP_ACCEPTED` events mean the configured SMTP server accepted the recipient. They do **not** prove that the message reached the inbox, that the user opened it, or that sign-in succeeded. The events include `providerMessageId` so the sender mailbox or provider support can trace an individual attempt without logging the code or recipient address. Action confirmations also include `confirmationId`, which is not the OTP.

For a controlled test inbox:

1. Record the API deployment revision, request ID, UTC time, and `providerMessageId` from the Vercel function log. Do not copy the OTP, SMTP password, or full mail content into logs or Trello.
2. In the mailbox, search All Mail, Spam and Trash for the message ID and the VT sign-in subject around the recorded time. Check the SMTP sender account's Sent mail or delivery/bounce view if the recipient mailbox has no message.
3. If the provider accepted the message but no recipient copy appears, inspect provider delivery, deferral, bounce and suppression records. Treat SMTP acceptance as inconclusive until the recipient account sees the message.
4. Complete one real OTP sign-in in Vendor and Fleet with the controlled account. Run a separate action-confirmation email and verify its inbox receipt and confirmed action. Record the deployment and outcome without preserving the codes.

The 7 December 2026 API preview returned a successful SMTP acceptance event for a tester OTP, but the tester inbox search did not find it. The hosted acceptance card remains [Blocked](https://trello.com/c/Je6ochoz) until delivery and sign-in are observed.
