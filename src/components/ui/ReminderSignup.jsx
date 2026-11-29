import { useState } from 'react'
import { useAccount, useSignMessage } from 'wagmi'
import toast from 'react-hot-toast'
import { reminderMessage } from '@/lib/reminderMessage'
import { friendlyError } from '@/lib/friendlyError'

// "Email me before my check-in is due" — sits under the check-in button.
// The wallet signs a free message so nobody can sign a stranger's wallet up.
// What we remember locally is only a hint for this browser; the real list
// lives in the Google Sheet behind /api/reminders.
const LOCAL_KEY = 'deaddrop-reminder-email'

function readLocal(address) {
  try { return JSON.parse(localStorage.getItem(LOCAL_KEY) || '{}')[address?.toLowerCase()] || '' } catch { return '' }
}
function writeLocal(address, email) {
  try {
    const all = JSON.parse(localStorage.getItem(LOCAL_KEY) || '{}')
    if (email) all[address.toLowerCase()] = email
    else delete all[address.toLowerCase()]
    localStorage.setItem(LOCAL_KEY, JSON.stringify(all))
  } catch { /* private mode */ }
}

export default function ReminderSignup() {
  const { address } = useAccount()
  const { signMessageAsync } = useSignMessage()
  const [saved, setSaved] = useState(() => readLocal(address))
  const [email, setEmail] = useState('')
  const [busy, setBusy] = useState(false)

  if (!address) return null

  const send = async (action) => {
    const clean = email.trim().toLowerCase()
    if (action === 'subscribe' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(clean)) {
      toast.error('Please enter a valid email address.')
      return
    }
    setBusy(true)
    try {
      const issuedAt = new Date().toISOString()
      const signature = await signMessageAsync({ message: reminderMessage({ action, address, email: clean, issuedAt }) })
      const res = await fetch('/api/reminders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action, address, email: clean, issuedAt, signature }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok || !data.ok) throw new Error(data.error || 'Something went wrong. Please try again.')
      if (action === 'subscribe') {
        writeLocal(address, clean); setSaved(clean); setEmail('')
        toast.success('Reminders are on. Check your inbox for a confirmation.')
      } else {
        writeLocal(address, ''); setSaved('')
        toast.success('Reminders stopped.')
      }
    } catch (err) {
      toast.error(friendlyError(err, err?.message))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="mt-5 pt-5" style={{ borderTop: '1px solid rgba(var(--c-4-rgb),0.12)' }}>
      {saved ? (
        <div className="flex items-center justify-between gap-3 flex-wrap">
          <p className="font-inter text-xs" style={{ color: 'rgba(var(--c-4-rgb),0.75)' }}>
            ✉️ Reminders go to <span style={{ color: 'var(--c-5)' }}>{saved}</span>
          </p>
          <button onClick={() => send('unsubscribe')} disabled={busy} className="font-inter text-xs underline underline-offset-2" style={{ color: 'rgba(var(--c-4-rgb),0.6)' }}>
            {busy ? 'Waiting for signature…' : 'Stop'}
          </button>
        </div>
      ) : (
        <>
          <p className="font-inter text-xs mb-2.5" style={{ color: 'rgba(var(--c-4-rgb),0.75)' }}>
            Want a nudge? We’ll email you a week before, the day before, and if a check-in is ever missed.
          </p>
          <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); send('subscribe') }}>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="vault-input flex-1 text-sm"
              autoComplete="email"
            />
            <button type="submit" disabled={busy} className="btn-primary text-xs px-4 whitespace-nowrap">
              {busy ? 'Sign in wallet…' : 'Remind me'}
            </button>
          </form>
        </>
      )}
    </div>
  )
}
