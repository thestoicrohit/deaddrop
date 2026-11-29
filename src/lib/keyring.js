// Remembers the wallet signatures that unlock encrypted content, so the user
// signs once per visit instead of on every page.
//
// Signatures live in this module's memory only — never in localStorage or
// sessionStorage. They are gone when the tab is closed or reloaded, when the
// wallet account changes, after IDLE_MS without any activity, or when the user
// presses "Lock".
import { useEffect, useState, useSyncExternalStore } from 'react'
import { useAccount, useSignMessage } from 'wagmi'

export const IDLE_MS = 30 * 60 * 1000 // auto-lock after 30 minutes idle

const UPLOAD_AUTH_KEY = 'deaddrop-upload-auth' // see lib/ipfs.js

const sigs = new Map() // `${address}|${message}` -> signature
const listeners = new Set()
let version = 0
let owner = null
let idleTimer = null

const slot = (address, message) => `${address.toLowerCase()}|${message}`

function emit() {
  version++
  listeners.forEach((fn) => fn())
}

function armIdleTimer() {
  clearTimeout(idleTimer)
  if (sigs.size) idleTimer = setTimeout(lockAll, IDLE_MS)
}

export function subscribe(fn) {
  listeners.add(fn)
  return () => listeners.delete(fn)
}

const getVersion = () => version

export function isUnlocked() {
  return sigs.size > 0
}

export function cachedSignature(address, message) {
  return address ? sigs.get(slot(address, message)) || null : null
}

/** Returns the cached signature, or asks the wallet once and remembers it. */
export async function signOnce(address, message, signFn) {
  if (!address) throw new Error('Connect your wallet first.')
  const hit = cachedSignature(address, message)
  if (hit) return hit
  const signature = await signFn({ message })
  sigs.set(slot(address, message), signature)
  owner = address.toLowerCase()
  armIdleTimer()
  emit()
  return signature
}

/** Forget every signature (and the upload permission). Content locks again. */
export function lockAll() {
  clearTimeout(idleTimer)
  const had = sigs.size > 0
  sigs.clear()
  try { sessionStorage.removeItem(UPLOAD_AUTH_KEY) } catch { /* private mode */ }
  if (had) emit()
}

/** Called whenever the connected account changes. */
export function setKeyringOwner(address) {
  const next = address ? address.toLowerCase() : null
  if (owner && next !== owner) lockAll()
  owner = next
}

/** Any user activity pushes the auto-lock back. */
export function touchKeyring() {
  if (sigs.size) armIdleTimer()
}

/** Re-renders when the keyring locks or unlocks. */
export function useKeyringUnlocked() {
  useSyncExternalStore(subscribe, getVersion)
  return isUnlocked()
}

/**
 * A key derived from a fixed-message signature (Memory Capsules, Private Safe,
 * identity keypair). Reuses this visit's signature when there is one.
 *
 *   const { key, ensure, unlocking } = useDerivedKey(MEMORY_MESSAGE, deriveMemoryKey)
 *   const k = await ensure()   // signs only if needed; throws if declined
 */
export function useDerivedKey(message, derive) {
  const { address } = useAccount()
  const { signMessageAsync } = useSignMessage()
  const v = useSyncExternalStore(subscribe, getVersion)
  const [state, setState] = useState({ key: null, for: null })
  const [unlocking, setUnlocking] = useState(false)

  useEffect(() => {
    let alive = true
    const sig = cachedSignature(address, message)
    if (!sig) { setState({ key: null, for: null }); return }
    Promise.resolve(derive(sig)).then((key) => { if (alive) setState({ key, for: address }) })
    return () => { alive = false }
  }, [address, message, v]) // eslint-disable-line react-hooks/exhaustive-deps

  const key = state.for && state.for === address ? state.key : null

  const ensure = async () => {
    if (key) return key
    setUnlocking(true)
    try {
      const sig = await signOnce(address, message, signMessageAsync)
      const k = await derive(sig)
      setState({ key: k, for: address })
      return k
    } finally {
      setUnlocking(false)
    }
  }

  return { key, ensure, unlocking }
}
