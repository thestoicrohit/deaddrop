// Vercel serverless function — turns check-in reminder emails on or off for a
// wallet. The caller proves they own the wallet by signing reminderMessage();
// the request is then forwarded to the Google Apps Script that also stores
// email signups (scripts/google-sheets-leads.gs), which keeps a "Reminders"
// sheet and sends the emails once a day.
//
// Env vars (same as api/leads.js, no VITE_ prefix):
//   LEADS_WEBHOOK_URL     the Apps Script "Web app" URL
//   LEADS_WEBHOOK_SECRET  must match SECRET in the script
import { verifyMessage, isAddress } from 'viem'
import { reminderMessage, REMINDER_AUTH_TTL_MS } from '../src/lib/reminderMessage.js'

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST')
    return res.status(405).json({ ok: false, error: 'Method not allowed' })
  }

  const body = typeof req.body === 'string' ? safeParse(req.body) : (req.body || {})
  const action = body.action === 'unsubscribe' ? 'unsubscribe' : 'subscribe'
  const { address, issuedAt, signature } = body
  const email = String(body.email || '').trim().toLowerCase().slice(0, 254)

  if (!isAddress(address || '') || typeof issuedAt !== 'string' || typeof signature !== 'string') {
    return res.status(400).json({ ok: false, error: 'Missing wallet signature.' })
  }
  if (action === 'subscribe' && !EMAIL_RE.test(email)) {
    return res.status(400).json({ ok: false, error: 'Please enter a valid email address.' })
  }

  const issued = Date.parse(issuedAt)
  const age = Date.now() - issued
  if (!Number.isFinite(issued) || age > REMINDER_AUTH_TTL_MS || age < -5 * 60 * 1000) {
    return res.status(401).json({ ok: false, error: 'That signature expired. Please try again.' })
  }

  let valid = false
  try {
    valid = await verifyMessage({ address, message: reminderMessage({ action, address, email, issuedAt }), signature })
  } catch { /* malformed signature */ }
  if (!valid) return res.status(401).json({ ok: false, error: 'Wallet signature did not verify.' })

  const url = process.env.LEADS_WEBHOOK_URL
  if (!url) return res.status(503).json({ ok: false, error: 'Reminders are not set up yet.' })

  try {
    const r = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        secret: process.env.LEADS_WEBHOOK_SECRET || '',
        action: action === 'subscribe' ? 'reminder_on' : 'reminder_off',
        wallet: address.toLowerCase(),
        email,
      }),
      redirect: 'follow',
    })
    const data = await r.json().catch(() => ({}))
    if (!r.ok || !data.ok) throw new Error(data.error || `Webhook responded ${r.status}`)
    // An older copy of the Apps Script (before reminders) answers ok without this.
    if (!data.reminders) return res.status(503).json({ ok: false, error: 'Reminders are not set up yet.' })
    return res.status(200).json({ ok: true })
  } catch (err) {
    console.error('[reminders] forward failed:', err.message)
    return res.status(502).json({ ok: false, error: "Couldn't save that right now. Please try again." })
  }
}

function safeParse(s) {
  try { return JSON.parse(s) } catch { return {} }
}
