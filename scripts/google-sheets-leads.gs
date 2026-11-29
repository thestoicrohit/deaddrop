/**
 * DeadDrop — email signups + check-in reminders (Google Sheet + Apps Script)
 *
 * First-time setup (about 3 minutes):
 *  1. Create a new Google Sheet (e.g. "DeadDrop Leads").
 *  2. Extensions → Apps Script. Delete the sample code, paste this whole file.
 *  3. Change SECRET below to any long random string. Save.
 *  4. Deploy → New deployment → type "Web app".
 *       Execute as:     Me
 *       Who has access: Anyone
 *     Click Deploy, authorize, and copy the "Web app URL".
 *  5. In Vercel → your project → Settings → Environment Variables, add:
 *       LEADS_WEBHOOK_URL    = the Web app URL from step 4
 *       LEADS_WEBHOOK_SECRET = the same SECRET string from step 3
 *     Then redeploy (Deployments → ⋯ → Redeploy).
 *
 * Turning on reminder emails (once):
 *  6. Fill in WEB_APP_URL below with the same Web app URL. Save.
 *  7. In the toolbar's function menu pick `setupDailyReminders` and click Run.
 *     Google asks you to allow sending email and reading the web — allow it.
 *     From then on `sendReminders` runs by itself every morning.
 *
 * If you ever edit this script, use Deploy → Manage deployments → Edit →
 * Version: New version, so the URL stays the same.
 *
 * Gmail lets a normal Google account send about 100 emails a day.
 */
const SECRET = 'CHANGE_ME_TO_A_LONG_RANDOM_STRING'
const WEB_APP_URL = 'PASTE_THE_WEB_APP_URL_HERE' // used for the one-click "stop" link

const SITE_URL = 'https://deaddrop-lilac.vercel.app'
const RPC_URL = 'https://ethereum-sepolia-rpc.publicnode.com'
const VAULT_ADDRESS = '0x7b55e1f631137B1d9421a8dc306cBE7aD532D4f9'
const GET_VAULT_INFO = '0x90229af7' // getVaultInfo(address)

const HEADER = ['timestamp', 'email', 'name', 'source', 'page']
const REMINDER_HEADER = ['wallet', 'email', 'active', 'updated', 'last_sent']

// ── Incoming requests from the website (api/leads.js, api/reminders.js) ──────
function doPost(e) {
  let body = {}
  try { body = JSON.parse(e.postData.contents) } catch (err) { return json({ ok: false, error: 'bad json' }) }
  if (body.secret !== SECRET) return json({ ok: false, error: 'unauthorized' })

  if (body.action === 'reminder_on' || body.action === 'reminder_off') {
    return json(saveReminder(body))
  }

  const lock = LockService.getScriptLock()
  lock.waitLock(10000)
  try {
    const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheets()[0]
    if (sheet.getLastRow() === 0) sheet.appendRow(HEADER)
    // Prefix a quote on values starting with = + - @ so they can't run as formulas.
    sheet.appendRow(HEADER.map((k) => safeCell(body[k])))
  } finally {
    lock.releaseLock()
  }
  return json({ ok: true })
}

// One-click "stop these emails" link from inside a reminder.
function doGet(e) {
  const wallet = String((e.parameter || {}).w || '').toLowerCase()
  const token = String((e.parameter || {}).t || '')
  if (!/^0x[0-9a-f]{40}$/.test(wallet) || token !== unsubscribeToken(wallet)) {
    return HtmlService.createHtmlOutput('<p style="font-family:sans-serif">This link is not valid.</p>')
  }
  saveReminder({ action: 'reminder_off', wallet: wallet, email: '' })
  return HtmlService.createHtmlOutput(
    '<div style="font-family:sans-serif;max-width:420px;margin:60px auto;text-align:center">' +
    '<h2>Reminders stopped</h2><p>You won’t get check-in emails for this wallet any more. ' +
    'You can turn them back on from your DeadDrop dashboard.</p></div>'
  )
}

function saveReminder(body) {
  const wallet = String(body.wallet || '').toLowerCase()
  if (!/^0x[0-9a-f]{40}$/.test(wallet)) return { ok: false, error: 'bad wallet' }
  const on = body.action === 'reminder_on'
  const email = String(body.email || '').trim().toLowerCase()

  const lock = LockService.getScriptLock()
  lock.waitLock(10000)
  try {
    const sheet = reminderSheet()
    const rows = sheet.getDataRange().getValues()
    let rowIndex = -1
    for (let i = 1; i < rows.length; i++) if (rows[i][0] === wallet) { rowIndex = i + 1; break }
    const now = new Date().toISOString()
    if (rowIndex === -1) {
      if (!on) return { ok: true, reminders: true }
      sheet.appendRow([wallet, safeCell(email), 'yes', now, ''])
    } else {
      sheet.getRange(rowIndex, 2, 1, 4).setValues([[
        on ? safeCell(email) : rows[rowIndex - 1][1], on ? 'yes' : 'no', now, on ? '' : rows[rowIndex - 1][4],
      ]])
    }
  } finally {
    lock.releaseLock()
  }

  if (on) {
    sendMail(email, 'Check-in reminders are on', [
      'You’ll get an email from DeadDrop a week before your check-in is due, the day before, and if it’s ever missed.',
      'Nothing else. We never email about anything but your vault.',
    ], wallet)
  }
  return { ok: true, reminders: true }
}

// ── Daily job ────────────────────────────────────────────────────────────────
function setupDailyReminders() {
  ScriptApp.getProjectTriggers()
    .filter((t) => t.getHandlerFunction() === 'sendReminders')
    .forEach((t) => ScriptApp.deleteTrigger(t))
  ScriptApp.newTrigger('sendReminders').timeBased().everyDays(1).atHour(9).create()
  sendReminders() // run once now so you can see it work
}

function sendReminders() {
  const sheet = reminderSheet()
  const rows = sheet.getDataRange().getValues()
  const now = Math.floor(Date.now() / 1000)

  for (let i = 1; i < rows.length; i++) {
    const wallet = rows[i][0], email = rows[i][1], active = rows[i][2], lastSent = String(rows[i][4] || '')
    if (active !== 'yes' || !email) continue

    const v = vaultInfo(wallet)
    if (!v) continue

    let key = '', subject = '', lines = []
    if (v.state === 0) {
      const due = v.lastPing + v.threshold
      const daysLeft = (due - now) / 86400
      const dueText = formatDate(due)
      if (daysLeft <= 0) {
        key = 'late:' + due
        subject = 'Your DeadDrop check-in is overdue'
        lines = [
          'Your check-in was due on ' + dueText + ' and hasn’t happened yet.',
          'If you don’t check in, a grace period can start, and after it ends the people you named can open your vault.',
          'If you’re reading this, just open DeadDrop and press “I’m still here”.',
        ]
      } else if (daysLeft <= 1) {
        key = 'last:' + due
        subject = 'Check in with DeadDrop by tomorrow'
        lines = ['Your check-in is due ' + dueText + '. It takes one tap: open DeadDrop and press “I’m still here”.']
      } else if (daysLeft <= 7) {
        key = 'soon:' + due
        subject = 'Your DeadDrop check-in is due in ' + Math.ceil(daysLeft) + ' days'
        lines = ['Your next check-in is due on ' + dueText + '. Open DeadDrop and press “I’m still here” any time before then.']
      }
    } else if (v.state === 1) {
      const end = v.graceStart + v.graceDuration
      key = 'grace:' + v.graceStart
      subject = 'Action needed: your DeadDrop grace period has started'
      lines = [
        'Your vault went quiet, so its grace period started.',
        'It ends on ' + formatDate(end) + '. After that, the people you named can open what you left them.',
        'If this is a mistake, open DeadDrop and press “I’m still here”. That cancels it straight away.',
      ]
    }

    if (key && key !== lastSent) {
      sendMail(email, subject, lines, wallet)
      sheet.getRange(i + 1, 5).setValue(key)
    }
  }
}

// ── Helpers ──────────────────────────────────────────────────────────────────
function vaultInfo(wallet) {
  const data = GET_VAULT_INFO + '000000000000000000000000' + wallet.slice(2)
  const res = UrlFetchApp.fetch(RPC_URL, {
    method: 'post',
    contentType: 'application/json',
    muteHttpExceptions: true,
    payload: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'eth_call', params: [{ to: VAULT_ADDRESS, data: data }, 'latest'] }),
  })
  const out = JSON.parse(res.getContentText() || '{}')
  if (!out.result || out.result.length < 2 + 64 * 5) return null // no vault (call reverted)
  const word = (n) => parseInt(out.result.slice(2 + 64 * n, 2 + 64 * (n + 1)), 16)
  return { state: word(0), lastPing: word(1), threshold: word(2), graceDuration: word(3), graceStart: word(4) }
}

function sendMail(to, subject, lines, wallet) {
  const stop = WEB_APP_URL.indexOf('http') === 0
    ? WEB_APP_URL + '?w=' + wallet + '&t=' + unsubscribeToken(wallet)
    : SITE_URL + '/dashboard'
  const html =
    '<div style="font-family:Georgia,serif;max-width:520px;margin:0 auto;padding:32px 24px;color:#0B2B26">' +
    '<p style="font-size:13px;letter-spacing:.2em;text-transform:uppercase;color:#557562;margin:0 0 20px">DeadDrop</p>' +
    lines.map((l) => '<p style="font-family:Helvetica,Arial,sans-serif;font-size:15px;line-height:1.6;margin:0 0 14px">' + l + '</p>').join('') +
    '<p style="margin:28px 0"><a href="' + SITE_URL + '/dashboard" style="background:#0B2B26;color:#EEF4F0;padding:12px 22px;border-radius:999px;text-decoration:none;font-family:Helvetica,Arial,sans-serif;font-size:14px">Open DeadDrop</a></p>' +
    '<p style="font-family:Helvetica,Arial,sans-serif;font-size:12px;color:#557562">Wallet ' + wallet.slice(0, 6) + '…' + wallet.slice(-4) +
    ' · <a href="' + stop + '" style="color:#557562">Stop these emails</a></p></div>'
  MailApp.sendEmail({ to: to, subject: subject, htmlBody: html, name: 'DeadDrop' })
}

function unsubscribeToken(wallet) {
  const bytes = Utilities.computeHmacSha256Signature(wallet, SECRET)
  return bytes.map((b) => ('0' + (b & 0xff).toString(16)).slice(-2)).join('').slice(0, 32)
}

function reminderSheet() {
  const ss = SpreadsheetApp.getActiveSpreadsheet()
  let sheet = ss.getSheetByName('Reminders')
  if (!sheet) {
    sheet = ss.insertSheet('Reminders', ss.getSheets().length) // last, so signups stay the first tab
    sheet.appendRow(REMINDER_HEADER)
  }
  return sheet
}

function formatDate(unixSeconds) {
  return Utilities.formatDate(new Date(unixSeconds * 1000), 'UTC', 'EEEE d MMMM yyyy')
}

function safeCell(v) {
  const s = String(v == null ? '' : v)
  return /^[=+\-@]/.test(s) ? "'" + s : s
}

function json(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON)
}
