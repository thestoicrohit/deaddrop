import { useEffect } from 'react'
import { BrowserRouter, Routes, Route, useLocation } from 'react-router-dom'
import { AnimatePresence, MotionConfig, motion } from 'framer-motion'
import { Toaster } from 'react-hot-toast'
import { useAppStore } from '@/store/useAppStore'
import { useWalletSync } from '@/hooks/useWalletSync'

// Layout
import Navbar from '@/components/layout/Navbar'
import SettingsPanel from '@/components/ui/SettingsPanel'
import FlowingCanvas from '@/components/ui/FlowingCanvas'
import AIAssistant from '@/components/ui/AIAssistant'
import LockButton from '@/components/ui/LockButton'

// Pages
import EntryPage from '@/pages/EntryPage'
import AboutPage from '@/pages/AboutPage'
import ConnectPage from '@/pages/ConnectPage'
import ProfilesPage from '@/pages/ProfilesPage'
import ProfileDetailPage from '@/pages/ProfileDetailPage'
import PrivateSafePage from '@/pages/PrivateSafePage'
import MemorySpacePage from '@/pages/MemorySpacePage'
import LegacyPage from '@/pages/LegacyPage'
import ClaimPage from '@/pages/ClaimPage'
import OrganizationsPage from '@/pages/OrganizationsPage'
import LegalPage from '@/pages/LegalPage'
import DashboardPage from '@/pages/DashboardPage'
import ActivityPage from '@/pages/ActivityPage'

// Page transition wrapper
function PageWrapper({ children }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 14, filter: 'blur(6px)' }}
      animate={{ opacity: 1, y: 0, filter: 'blur(0px)', transitionEnd: { filter: 'none' } }}
      exit={{ opacity: 0, y: -6, filter: 'blur(4px)' }}
      transition={{ duration: 0.7, ease: [0.32, 0.72, 0, 1] }}
      // filter must end as 'none' and only `opacity` here: will-change: transform makes this wrapper the
      // containing block for position:fixed children, which stretched the
      // full-screen background canvas down the whole page.
      style={{ willChange: 'opacity' }}
    >
      {children}
    </motion.div>
  )
}

function AppRoutes() {
  const location = useLocation()
  const { walletConnected } = useAppStore()
  const isEntry = location.pathname === '/'
  useWalletSync() // keeps wagmi ↔ Zustand in sync

  return (
    <>
      <Navbar />

      {/* No `mode="wait"` — the incoming page mounts immediately rather than
          waiting on the outgoing page's exit animation to finish. Gating
          navigation itself on animation completion is fragile (a throttled
          tab, reduced-motion settings, or a slow device can all stall an
          exit fade indefinitely) for a purely decorative crossfade. */}
      <AnimatePresence initial={false}>
        <Routes location={location} key={location.pathname}>
          <Route path="/" element={<PageWrapper><EntryPage /></PageWrapper>} />
          <Route path="/about" element={<PageWrapper><AboutPage /></PageWrapper>} />
          <Route path="/connect" element={<PageWrapper><ConnectPage /></PageWrapper>} />
          <Route path="/profiles" element={<PageWrapper><ProfilesPage /></PageWrapper>} />
          <Route path="/profiles/:id" element={<PageWrapper><ProfileDetailPage /></PageWrapper>} />
          <Route path="/safe" element={<PageWrapper><PrivateSafePage /></PageWrapper>} />
          <Route path="/memory" element={<PageWrapper><MemorySpacePage /></PageWrapper>} />
          <Route path="/legacy" element={<PageWrapper><LegacyPage /></PageWrapper>} />
          <Route path="/claim" element={<PageWrapper><ClaimPage /></PageWrapper>} />
          <Route path="/dashboard" element={<PageWrapper><DashboardPage /></PageWrapper>} />
          <Route path="/activity" element={<PageWrapper><ActivityPage /></PageWrapper>} />
          <Route path="/organizations" element={<PageWrapper><OrganizationsPage /></PageWrapper>} />
          <Route path="/privacy" element={<PageWrapper><LegalPage /></PageWrapper>} />
          <Route path="/terms" element={<PageWrapper><LegalPage /></PageWrapper>} />
        </Routes>
      </AnimatePresence>

      {/* Global floating UI — hidden on entry */}
      {!isEntry && <AIAssistant />}
    </>
  )
}

// Feeds the pointer position to the glass surface under it, so its specular
// highlight (--mx / --my in index.css) follows the cursor.
function GlassPointer() {
  useEffect(() => {
    const onMove = (e) => {
      const el = e.target.closest?.('.glass-card, .vault-card, .liquid-glass')
      if (!el) return
      const r = el.getBoundingClientRect()
      el.style.setProperty('--mx', `${e.clientX - r.left}px`)
      el.style.setProperty('--my', `${e.clientY - r.top}px`)
    }
    window.addEventListener('pointermove', onMove, { passive: true })
    return () => window.removeEventListener('pointermove', onMove)
  }, [])
  return null
}

// Mirrors the display settings onto <html> so CSS (index.css) can react.
function ThemeInitializer() {
  const { theme, textSize, reduceMotion } = useAppStore()

  useEffect(() => {
    const cl = document.documentElement.classList
    cl.remove('dark', 'light', 'gold', 'text-size-sm', 'text-size-md', 'text-size-lg')
    cl.add(theme, `text-size-${textSize}`)
    cl.toggle('reduce-motion', reduceMotion)
  }, [theme, textSize, reduceMotion])

  return null
}

export default function App() {
  const { reduceMotion } = useAppStore()
  return (
    <BrowserRouter>
      <ThemeInitializer />
      <GlassPointer />
      <MotionConfig reducedMotion={reduceMotion ? 'always' : 'user'}>
        {/* `isolate` makes this the stacking context, so the background
            canvas (z-index -1) paints above the page colour but under
            every page's content. */}
        <div
          className="relative isolate min-h-screen transition-colors duration-400"
          style={{ backgroundColor: 'var(--bg-primary)' }}
        >
          <FlowingCanvas />
          <AppRoutes />
        </div>
        <SettingsPanel />
        <LockButton />
      </MotionConfig>

      <Toaster
        position="bottom-right"
        toastOptions={{
          style: {
            background: 'rgba(var(--c-0-rgb),0.96)',
            color: 'var(--c-5)',
            border: '1px solid rgba(var(--c-4-rgb),0.2)',
            backdropFilter: 'blur(10px)',
            fontFamily: 'Geist, system-ui, sans-serif',
            fontSize: '0.875rem',
            borderRadius: '12px',
          },
          success: {
            iconTheme: { primary: 'var(--c-4)', secondary: 'var(--c-5)' },
          },
          error: {
            iconTheme: { primary: 'var(--c-2)', secondary: 'var(--c-5)' },
          },
        }}
      />
    </BrowserRouter>
  )
}
