import { useEffect } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { useAccount } from 'wagmi'
import toast from 'react-hot-toast'
import { lockAll, setKeyringOwner, touchKeyring, useKeyringUnlocked } from '@/lib/keyring'

// Keeps the keyring tied to the connected wallet, pushes back the idle
// auto-lock on activity, and shows a "Lock" pill while anything is unlocked.
export default function LockButton() {
  const { address } = useAccount()
  const unlocked = useKeyringUnlocked()

  useEffect(() => { setKeyringOwner(address) }, [address])

  useEffect(() => {
    const onActivity = () => touchKeyring()
    const evts = ['pointerdown', 'keydown', 'scroll']
    evts.forEach((e) => window.addEventListener(e, onActivity, { passive: true }))
    return () => evts.forEach((e) => window.removeEventListener(e, onActivity))
  }, [])

  const lock = () => {
    lockAll()
    toast('Locked. Your wallet will ask again next time.', { icon: '🔒' })
  }

  return (
    <AnimatePresence>
      {unlocked && (
        <motion.button
          key="lock"
          initial={{ opacity: 0, y: 12, scale: 0.94 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 12, scale: 0.94 }}
          transition={{ type: 'spring', stiffness: 380, damping: 28 }}
          whileTap={{ scale: 0.95 }}
          onClick={lock}
          title="Unlocked for this visit. Locks itself when you close the tab, switch wallet, or after 30 minutes idle."
          className="liquid-glass fixed bottom-12 left-5 z-50 flex items-center gap-2 pl-3 pr-4 py-2.5 font-sora text-xs font-semibold tracking-wide"
          style={{ color: 'var(--c-5)' }}
        >
          <span className="relative flex w-2 h-2">
            <span className="absolute inset-0 rounded-full animate-ping" style={{ background: 'var(--c-4)', opacity: 0.5 }} />
            <span className="relative w-2 h-2 rounded-full" style={{ background: 'var(--c-4)' }} />
          </span>
          Unlocked
          <span style={{ opacity: 0.45 }}>·</span>
          <span>Lock</span>
        </motion.button>
      )}
    </AnimatePresence>
  )
}
