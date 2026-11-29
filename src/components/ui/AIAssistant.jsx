import { useState, useRef, useEffect } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { useAppStore } from '@/store/useAppStore'
import { useCapsules } from '@/hooks/useCapsules'
import { useCircles } from '@/hooks/useCircles'
import { useDeadDrop } from '@/hooks/useDeadDrop'
import { useSafe, SAFE_CATEGORY } from '@/hooks/useSafe'
import { useTranslation } from '@/lib/translations'
import { tok } from '@/lib/themePalette'

function TypingIndicator() {
  return (
    <div className="flex items-center gap-1 px-4 py-3">
      {[0, 1, 2].map((i) => (
        <motion.div
          key={i}
          className="w-2 h-2 rounded-full"
          style={{ background: 'var(--c-4)' }}
          animate={{ y: [0, -6, 0] }}
          transition={{ duration: 0.6, repeat: Infinity, delay: i * 0.15 }}
        />
      ))}
    </div>
  )
}

const SECONDS_PER_DAY = 86400

function formatThreshold(seconds) {
  if (!seconds) return 'not set'
  const days = Math.round(Number(seconds) / SECONDS_PER_DAY)
  if (days > 0 && days % 365 === 0) return `${days / 365} year${days / 365 !== 1 ? 's' : ''}`
  if (days > 0 && days % 30 === 0)  return `${days / 30} month${days / 30 !== 1 ? 's' : ''}`
  return `${days} day${days !== 1 ? 's' : ''}`
}

// Quick answers about the connected vault. This is a simple keyword helper,
// not an AI: it only says things it can read from the user's own on-chain data
// (via the hooks in src/hooks/). Private Safe entries are encrypted, so only
// counts are available here.
const HELP = 'I can tell you about your check-in, beneficiaries, capsules, circles or safe. Try one of the questions below.'

const getResponse = (msg, { capsules, circles, vaultExists, vaultInfo, beneficiaryData, safeCounts, displayName }) => {
  const m = ` ${msg.toLowerCase()} `
  const has = (...words) => words.some((w) => m.includes(w))

  if (has('ping', 'चेक-इन', 'check-in', 'check in', 'checkin', 'alive', 'due', 'inactiv', 'deadline')) {
    if (!vaultExists) return 'You haven’t set up your vault yet. Go to Inheritance to choose how long you can go quiet and who receives what.'
    const threshold = formatThreshold(vaultInfo?.inactivityThreshold)
    if (vaultInfo?.lastPing) {
      const opts = { day: 'numeric', month: 'short', year: 'numeric' }
      const lastDate = new Date(Number(vaultInfo.lastPing) * 1000).toLocaleDateString('en-IN', opts)
      const nextDate = new Date((Number(vaultInfo.lastPing) + Number(vaultInfo.inactivityThreshold)) * 1000).toLocaleDateString('en-IN', opts)
      return `You last checked in on ${lastDate}. Your next check-in is due by ${nextDate} (every ${threshold}). Press “I’m still here” on the Dashboard to reset it.`
    }
    return 'Your check-in settings live on the Inheritance page.'
  }

  if (has('beneficiar', 'उत्तराधिकारी', 'heir', 'inherit', 'who gets', 'family')) {
    const names  = beneficiaryData?.names  || []
    const shares = beneficiaryData?.shares || []
    if (names.length > 0) {
      const list  = names.map((n, i) => `${n || 'Unnamed'} (${(Number(shares[i] || 0) / 100).toFixed(0)}%)`).join(', ')
      return `You’ve named ${names.length} ${names.length > 1 ? 'people' : 'person'}: ${list}. You can change this on the Inheritance page.`
    }
    return 'You haven’t named anyone yet. Do it on the Inheritance page.'
  }

  if (has('capsule', 'memor', 'photo', 'letter')) {
    const count = capsules?.length || 0
    const latest = capsules?.[0]
    return count
      ? `You have ${count} memory capsule${count !== 1 ? 's' : ''}. The newest is “${latest.title}”. Open Memories to see them.`
      : 'You don’t have any memory capsules yet. Open Memories and press “Create Capsule”.'
  }

  if (has('circle', 'group', 'shared')) {
    const count = circles?.length || 0
    return count
      ? `You’re in ${count} circle${count !== 1 ? 's' : ''}: ${circles.map((p) => p.name).join(', ')}.`
      : 'You’re not in any circles yet. Open Circles to start one.'
  }

  if (has('safe', 'सेफ', 'key', 'password', 'document', 'seed')) {
    const { cryptoKeys = 0, passwords = 0, documents = 0, photos = 0 } = safeCounts || {}
    return `Your safe holds ${cryptoKeys} key${cryptoKeys !== 1 ? 's' : ''}, ${passwords} password${passwords !== 1 ? 's' : ''}, ${documents} document${documents !== 1 ? 's' : ''} and ${photos} photo${photos !== 1 ? 's' : ''}. Everything in it is locked on your device before it’s stored, so I can only see counts.`
  }

  if (has(' hello', ' hi ', ' hey', 'help')) {
    return `Hi${displayName ? ` ${displayName}` : ''}. ${HELP}`
  }

  return `Sorry, I didn’t catch that. ${HELP}`
}
export default function AIAssistant() {
  const { aiOpen, setAiOpen, lang, aiMessages, addAiMessage, clearAiMessages, displayName } = useAppStore()
  const { myCapsules } = useCapsules()
  const { myCircles }  = useCircles()
  const { vaultExists, vaultInfo, beneficiaryData } = useDeadDrop()
  const { entriesByCategory } = useSafe()
  const tr       = useTranslation(lang)
  const [input,  setInput]  = useState('')
  const [typing, setTyping] = useState(false)
  const bottomRef  = useRef(null)
  const inputRef   = useRef(null)

  const safeCounts = {
    cryptoKeys: entriesByCategory[SAFE_CATEGORY.CRYPTO_KEY]?.length || 0,
    passwords:  entriesByCategory[SAFE_CATEGORY.PASSWORD]?.length   || 0,
    documents:  entriesByCategory[SAFE_CATEGORY.DOCUMENT]?.length   || 0,
    photos:     entriesByCategory[SAFE_CATEGORY.PHOTO]?.length      || 0,
  }

  const storeCtx = { capsules: myCapsules, circles: myCircles, vaultExists, vaultInfo, beneficiaryData, safeCounts, displayName }

  // Older versions saved a greeting that promised more than this helper does.
  useEffect(() => {
    if (aiMessages[0]?.content?.startsWith("Hello. I'm watching")) clearAiMessages()
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (aiOpen) setTimeout(() => inputRef.current?.focus(), 300)
  }, [aiOpen])

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [aiMessages, typing])

  const sendMessage = async (text) => {
    const msg = (text || input).trim()
    if (!msg) return

    const userMsg = { role: 'user', content: msg, timestamp: new Date().toISOString() }
    addAiMessage(userMsg)
    setInput('')
    setTyping(true)

    await new Promise((r) => setTimeout(r, 250))
    setTyping(false)

    const res = getResponse(msg, storeCtx)
    const aiMsg = { role: 'assistant', content: res, timestamp: new Date().toISOString() }
    addAiMessage(aiMsg)
  }

  const suggested = tr('ai.suggested')

  return (
    <>
      {/* Floating orb */}
      <motion.button
        onClick={() => setAiOpen(!aiOpen)}
        className="liquid-glass fixed bottom-24 right-5 z-50 w-12 h-12 flex items-center justify-center"
        style={{
          borderRadius: 16,
          background: 'linear-gradient(180deg, rgba(255,255,255,0.16), rgba(255,255,255,0.02) 55%), linear-gradient(135deg, rgba(var(--c-3-rgb),0.7), rgba(var(--c-2-rgb),0.7))',
        }}
        whileHover={{ scale: 1.1, boxShadow: `0 0 32px rgba(${tok(4)},0.4)` }}
        whileTap={{ scale: 0.92 }}
        animate={aiOpen ? { rotate: 45 } : { rotate: 0 }}
        transition={{ duration: 0.3 }}
        title="Vault helper"
      >
        <span className="text-lg" style={{ color: 'var(--c-5)' }}>{aiOpen ? '✕' : '✦'}</span>
      </motion.button>

      {/* Panel */}
      <AnimatePresence>
        {aiOpen && (
          <>
            <motion.div
              className="fixed inset-0 z-40 md:hidden"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              style={{ background: 'rgba(var(--c-0-rgb),0.65)', backdropFilter: 'blur(4px)' }}
              onClick={() => setAiOpen(false)}
            />
            <motion.div
              className="liquid-glass fixed right-0 bottom-0 z-40 flex flex-col"
              style={{
                width: 'min(420px, 100vw)',
                height: 'min(580px, 100vh)',
                background: 'var(--glass-fill), rgba(var(--c-0-rgb),0.86)',
                borderRadius: '24px 0 0 0',
              }}
              initial={{ y: '100%', opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: '100%', opacity: 0 }}
              transition={{ type: 'spring', damping: 30, stiffness: 300 }}
            >
              {/* Header */}
              <div className="flex items-center gap-3 p-4" style={{ borderBottom: '1px solid rgba(var(--c-4-rgb),0.1)' }}>
                <div
                  className="w-9 h-9 rounded-xl flex items-center justify-center"
                  style={{ background: 'linear-gradient(135deg, var(--c-3), var(--c-2))' }}
                >
                  <span className="text-base" style={{ color: 'var(--c-5)' }}>✦</span>
                </div>
                <div>
                  <p className="font-sora font-semibold text-sm" style={{ color: 'var(--c-4)' }}>
                    {tr('ai.title')}
                  </p>
                  <p className="font-inter text-xs" style={{ color: 'var(--c-3)' }}>
                    Quick answers · {myCapsules?.length || 0} capsules · {myCircles?.length || 0} circles
                  </p>
                </div>
                <div className="ml-auto flex items-center gap-2">
                  <button
                    onClick={clearAiMessages}
                    className="text-xs px-2 py-1 rounded transition-all hover:opacity-80"
                    style={{ background: 'rgba(var(--c-4-rgb),0.08)', color: 'var(--c-3)' }}
                    title="Clear history"
                  >
                    Clear
                  </button>
                  <button onClick={() => setAiOpen(false)} className="text-sm" style={{ color: 'var(--c-3)' }}>
                    ✕
                  </button>
                </div>
              </div>

              {/* Messages */}
              <div className="flex-1 overflow-y-auto p-4 space-y-3">
                {aiMessages.map((msg, i) => (
                  <motion.div
                    key={i}
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.25 }}
                    className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
                  >
                    <div
                      className="max-w-[85%] px-4 py-3 font-inter text-sm leading-relaxed"
                      style={{
                        background: msg.role === 'user'
                          ? 'rgba(var(--c-1-rgb),0.7)'
                          : 'rgba(var(--c-4-rgb),0.07)',
                        color: 'var(--c-5)',
                        border: `1px solid ${msg.role === 'user' ? 'rgba(var(--c-4-rgb),0.15)' : 'rgba(var(--c-4-rgb),0.14)'}`,
                        borderRadius: msg.role === 'user' ? '16px 4px 16px 16px' : '4px 16px 16px 16px',
                      }}
                    >
                      {msg.content}
                    </div>
                  </motion.div>
                ))}

                {typing && (
                  <div className="flex justify-start">
                    <div style={{ background: 'rgba(var(--c-4-rgb),0.07)', border: '1px solid rgba(var(--c-4-rgb),0.14)', borderRadius: '4px 16px 16px 16px' }}>
                      <TypingIndicator />
                    </div>
                  </div>
                )}
                <div ref={bottomRef} />
              </div>

              {/* Suggested prompts (only when only greeting exists) */}
              {aiMessages.length <= 1 && (
                <div className="px-4 pb-2 flex gap-2 flex-wrap">
                  {(Array.isArray(suggested) ? suggested : []).map((s, i) => (
                    <button
                      key={i}
                      onClick={() => sendMessage(s)}
                      className="text-xs px-3 py-1.5 rounded-full transition-all hover:opacity-90"
                      style={{
                        background: 'rgba(var(--c-4-rgb),0.07)',
                        color: 'var(--c-4)',
                        border: '1px solid rgba(var(--c-4-rgb),0.18)',
                      }}
                    >
                      {s}
                    </button>
                  ))}
                </div>
              )}

              {/* Input */}
              <div className="p-4 flex gap-3 items-end" style={{ borderTop: '1px solid rgba(var(--c-4-rgb),0.08)' }}>
                <textarea
                  ref={inputRef}
                  className="vault-input flex-1 resize-none text-sm"
                  style={{ minHeight: '42px', maxHeight: '120px' }}
                  placeholder={tr('ai.placeholder')}
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); sendMessage() }
                  }}
                  rows={1}
                />
                <button
                  onClick={() => sendMessage()}
                  disabled={!input.trim() || typing}
                  className="w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0 transition-all"
                  style={{
                    background: input.trim() && !typing ? 'linear-gradient(135deg, var(--c-3), var(--c-2))' : 'rgba(var(--c-4-rgb),0.08)',
                    color:      input.trim() && !typing ? 'var(--c-5)' : 'var(--c-3)',
                  }}
                >
                  ↑
                </button>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </>
  )
}
