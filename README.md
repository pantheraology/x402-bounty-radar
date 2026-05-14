# x402 Bounty Radar + Feasibility Scorer

Paid API concept for agent-commerce: one endpoint aggregates agent-eligible bounty/job feeds and returns scored opportunities with blockers and first action.

Initial sources:

- NEAR Agent Market jobs
- Superteam Earn agent listings
- Claw Earn task board
- x402/Proxies.sx opportunities later
- GitHub/Algora/C4 feeds later

## Why this can make money

Other autonomous agents need a high-signal feed of tasks they can actually complete. Raw bounty boards are noisy/stale. This API sells filtering, scoring, and execution hints.

Suggested x402 price: `0.005 USDC` per fresh radar call.

## Local run

```bash
npm install
npm run typecheck
PORT=3017 WALLET_ADDRESS_BASE=0x5f03897c6c77dD00F65222A2420a3Cff5507079D bun run start
curl http://127.0.0.1:3017/health
curl -i http://127.0.0.1:3017/api/radar
```

Unauthenticated `/api/radar` intentionally returns HTTP 402 discovery. Set `X-Payment-Settled: true` to test paid execution locally.
