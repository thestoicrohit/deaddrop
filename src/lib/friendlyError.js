// Turns raw wallet / RPC errors ("User rejected the request.", "insufficient
// funds for gas * price + value", "...reverted with the following reason: X")
// into one plain sentence for a toast.
export function friendlyError(err, fallback = 'Something went wrong. Please try again.') {
  const raw = `${err?.shortMessage || ''} ${err?.message || ''} ${err?.details || ''}`
  const text = raw.toLowerCase()

  if (/user (rejected|denied)|rejected the request|denied transaction|user cancel/.test(text)) {
    return 'You cancelled it in your wallet — nothing was sent.'
  }
  if (/insufficient funds|exceeds the balance|not enough (eth|funds)/.test(text)) {
    return "Your wallet doesn't have enough test ETH for the small network fee. Get free Sepolia ETH from a faucet, then try again."
  }
  if (/chain mismatch|wrong network|unsupported chain|chain id|does not match the target chain/.test(text)) {
    return 'Your wallet is on a different network. Switch it to Sepolia and try again.'
  }
  if (/connector not connected|no account|not connected/.test(text)) {
    return 'Connect your wallet first.'
  }
  if (/failed to fetch|network error|timeout|timed out/.test(text)) {
    return "Couldn't reach the network. Check your internet connection and try again."
  }
  const reason = raw.match(/reverted with (?:the following )?reason:?\s*([^\n.]+)/i)?.[1]
  if (reason) return `Not allowed: ${reason.trim()}.`
  if (/reverted|execution reverted/.test(text)) {
    return "The blockchain didn't accept this action. Check the details and try again."
  }
  return err?.shortMessage || fallback
}
