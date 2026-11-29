// Shared by the browser (ReminderSignup) and the server (api/reminders.js), so
// keep this file free of Vite-only syntax (no `@/` imports, no import.meta.env).
//
// The wallet signs this to prove the person asking for (or stopping) reminders
// owns that wallet. It is free and moves nothing.

export const REMINDER_AUTH_TTL_MS = 15 * 60 * 1000 // a signature is good for 15 minutes

export function reminderMessage({ action, address, email, issuedAt }) {
  return action === 'unsubscribe'
    ? [
        'DeadDrop: stop check-in reminder emails for this wallet.',
        '',
        'This does not move funds or cost gas.',
        `Wallet: ${address.toLowerCase()}`,
        `Issued: ${issuedAt}`,
      ].join('\n')
    : [
        'DeadDrop: email me before my check-in is due.',
        '',
        'This does not move funds or cost gas.',
        `Wallet: ${address.toLowerCase()}`,
        `Email: ${email.toLowerCase()}`,
        `Issued: ${issuedAt}`,
      ].join('\n')
}
