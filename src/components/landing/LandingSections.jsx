import { motion } from 'framer-motion'
import { tok } from '@/lib/themePalette'

const EASE = [0.32, 0.72, 0, 1]

function Reveal({ children, delay = 0, className = '', y = 24 }) {
  return (
    <motion.div
      className={className}
      initial={{ opacity: 0, y, filter: 'blur(8px)' }}
      whileInView={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
      viewport={{ once: true, margin: '-80px' }}
      transition={{ duration: 1, delay, ease: EASE }}
    >
      {children}
    </motion.div>
  )
}

/* ─── 01 · THE PROBLEM ───────────────────────────────────────────
   Deliberate palette break: warm rust/amber reads as loss and
   urgency (mortality salience) against the cool forest-green
   trust palette everywhere else on the page. It's the one place
   the app leans into an uncomfortable feeling on purpose. ──── */
function ProblemSection() {
  const STATS = [
    { value: '1 in 5', label: 'bitcoin is thought to be lost for good, much of it because nobody else had the keys.' },
    { value: '1 card', label: 'is all it takes. When the payment stops, the cloud account and every photo in it can go with it.' },
    { value: '0', label: 'ways back in once the only person with the password is gone.' },
  ]
  return (
    <section className="relative py-28 px-6 md:px-14 lg:px-20" style={{ background: '#1A0F0A' }}>
      <div className="absolute inset-0 pointer-events-none" style={{
        background: 'radial-gradient(ellipse 55% 60% at 30% 20%, rgba(209,96,31,0.1) 0%, transparent 70%)',
      }} />
      <div className="relative max-w-5xl mx-auto">
        <Reveal>
          <p className="font-sora text-[10px] tracking-[0.25em] uppercase mb-4" style={{ color: 'rgba(209,96,31,0.75)' }}>
            The part nobody plans for
          </p>
          <h2 className="font-display leading-[1.05] mb-6" style={{ fontSize: 'clamp(2.3rem, 4.4vw, 3.9rem)', color: '#F3D9C4' }}>
            Everything you keep online was built to keep people <em style={{ fontStyle: 'italic', color: '#D1601F' }}>out.</em>
            <br className="hidden md:block" /> Including the person meant to inherit it.
          </h2>
        </Reveal>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mt-14">
          {STATS.map((s, i) => (
            <Reveal key={s.value} delay={0.1 + i * 0.12}>
              <div className="p-6 rounded-2xl h-full" style={{ background: 'rgba(209,96,31,0.06)', border: '1px solid rgba(209,96,31,0.18)' }}>
                <p className="font-sora font-bold text-4xl mb-3" style={{ color: '#D1601F', letterSpacing: '-0.03em' }}>{s.value}</p>
                <p className="font-inter text-sm leading-relaxed" style={{ color: 'rgba(243,217,196,0.7)' }}>{s.label}</p>
              </div>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  )
}

/* ─── 02 · WHAT WE'RE TRYING TO PROVE ────────────────────────────
   Back to the trust-green world — calm, deliberate, the opposite
   feeling of the section above on purpose. ──────────────────── */
/* ─── 03 · HOW IT WORKS ──────────────────────────────────────────
   The actual mechanism, plainly, as a real sequence — numbering
   here is legitimate because it IS a fixed order of events. ─── */
function HowItWorksSection() {
  const STEPS = [
    { n: '01', title: 'Seal it', body: 'Add a letter, photos, files or ETH. Each one is locked on your own device with a key only your wallet can make.' },
    { n: '02', title: 'Check in', body: 'Every few months, tap one button to say you’re still here. That resets the clock.' },
    { n: '03', title: 'If you go quiet', body: 'Miss a check-in and a grace period begins on its own. Nobody has to notice, file anything or ask.' },
    { n: '04', title: 'They receive it', body: 'When the grace period ends, the people you named can open what you left them. Check in at any point and nothing happens.' },
  ]
  return (
    <section className="relative py-28 px-6 md:px-14 lg:px-20" style={{ background: 'var(--c-1)' }}>
      <div className="max-w-5xl mx-auto">
        <Reveal>
          <p className="font-sora text-[10px] tracking-[0.25em] uppercase mb-4" style={{ color: 'rgba(var(--c-4-rgb),0.65)' }}>
            How it works
          </p>
          <h2 className="font-display leading-[1.05] mb-16" style={{ fontSize: 'clamp(2.3rem, 4.4vw, 3.9rem)', color: 'var(--c-5)', maxWidth: '30ch' }}>
            Set it up once. <em style={{ color: 'var(--c-4)' }}>It does the rest.</em>
          </h2>
        </Reveal>

        <div className="relative">
          <div className="hidden md:block absolute left-0 right-0 top-6 h-px" style={{ background: 'linear-gradient(to right, transparent, rgba(var(--c-4-rgb),0.25) 8%, rgba(var(--c-4-rgb),0.25) 92%, transparent)' }} />
          <div className="grid grid-cols-1 md:grid-cols-4 gap-10 md:gap-6">
            {STEPS.map((s, i) => (
              <Reveal key={s.n} delay={0.08 + i * 0.12}>
                <div className="relative">
                  <div
                    className="w-12 h-12 rounded-full flex items-center justify-center font-sora font-bold text-sm mb-5 relative z-10"
                    style={{ background: 'var(--c-1)', border: '2px solid rgba(var(--c-4-rgb),0.45)', color: 'var(--c-4)' }}
                  >{s.n}</div>
                  <h3 className="font-sora font-semibold text-base mb-2.5" style={{ color: 'var(--c-5)' }}>{s.title}</h3>
                  <p className="font-inter text-sm leading-relaxed" style={{ color: 'rgba(var(--c-4-rgb),0.6)' }}>{s.body}</p>
                </div>
              </Reveal>
            ))}
          </div>
        </div>
      </div>
    </section>
  )
}

/* ─── 04 · TRUST / PROOF BAR ─────────────────────────────────── */
/* ─── 05 · FINAL CTA ─────────────────────────────────────────── */
function FinalCtaSection({ onPrimary, onSecondary, primaryLabel, secondaryLabel }) {
  return (
    <section className="relative py-32 px-6 text-center" style={{ background: 'var(--c-1)' }}>
      <div className="max-w-2xl mx-auto">
        <Reveal>
          <h2 className="font-display leading-[1.05] mb-5" style={{ fontSize: 'clamp(2.4rem, 4.6vw, 4rem)', color: 'var(--c-5)' }}>
            Write it down<br /><em style={{ color: 'var(--c-4)' }}>while it’s easy.</em>
          </h2>
          <p className="font-inter text-sm mb-10" style={{ color: 'rgba(var(--c-4-rgb),0.6)' }}>
            About two minutes. You don’t need a wallet to start.
          </p>
          <div className="flex flex-wrap gap-3 justify-center">
            <button
              onClick={onPrimary}
              className="cta-pill group"
              style={{ background: 'var(--c-5)', color: 'var(--c-0)', boxShadow: '0 10px 40px -12px rgba(var(--c-4-rgb),0.55)' }}
            >
              {primaryLabel}
              <span className="cta-icon" style={{ background: 'rgba(var(--c-0-rgb),0.12)' }}>
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"><path d="M7 17 17 7M8 7h9v9" /></svg>
              </span>
            </button>
            <button
              onClick={onSecondary}
              className="cta-pill"
              style={{ padding: '0.75rem 1.4rem', color: 'rgba(var(--c-5-rgb),0.7)', boxShadow: 'inset 0 0 0 1px rgba(var(--c-5-rgb),0.14)' }}
            >
              {secondaryLabel}
            </button>
          </div>
        </Reveal>
      </div>
    </section>
  )
}

export default function LandingSections({ onPrimary, onSecondary, primaryLabel, secondaryLabel }) {
  return (
    <>
      <ProblemSection />
      <HowItWorksSection />
      <FinalCtaSection
        onPrimary={onPrimary}
        onSecondary={onSecondary}
        primaryLabel={primaryLabel}
        secondaryLabel={secondaryLabel}
      />
    </>
  )
}
