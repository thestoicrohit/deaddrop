import { createConfig, http, fallback } from 'wagmi'
import { sepolia }                      from 'wagmi/chains'
import { injected }                     from 'wagmi/connectors'

// Read-only RPC for blockchain data. Tried in order; if one is down or
// rate-limits, the next takes over. (rpc.sepolia.org, the old default, is gone.)
const alchemyKey = import.meta.env.VITE_ALCHEMY_KEY
const rpcUrls = [
  alchemyKey && `https://eth-sepolia.g.alchemy.com/v2/${alchemyKey}`,
  'https://ethereum-sepolia-rpc.publicnode.com',
  'https://sepolia.gateway.tenderly.co',
].filter(Boolean)

// Free public RPCs rate-limit hard, so be gentle: poll once per Sepolia block
// (~12 s) instead of every 4 s, group calls into one HTTP request / one
// multicall, and don't hammer a server that just said "429 slow down".
export const wagmiConfig = createConfig({
  chains:          [sepolia],
  connectors:      [injected()],   // MetaMask and any EIP-1193 wallet
  pollingInterval: 12_000,
  batch:           { multicall: { wait: 50 } },
  transports: {
    [sepolia.id]: fallback(
      rpcUrls.map((url) => http(url, { batch: { wait: 50, batchSize: 10 }, retryCount: 1, retryDelay: 1_000 })),
    ),
  },
})

export { sepolia }
