Routes each prompt to the cheapest model that can handle it — and shows the savings live.

# Multi-LLM Cost Router

A Next.js app that routes every prompt to the cheapest LLM that can handle it, streams the answer back, and shows live savings vs. always using the most expensive model.

- **Prompt + complexity selector** — you say how hard the task is (Simple / Medium / Complex / Expert).
- **Cost-aware router** — each candidate model is scored by estimated cost per token (with a small latency penalty) and the cheapest model rated for that complexity wins.
- **Live savings panel** — chosen model, estimated cost, what the most expensive model would have cost, and savings in $ and %.
- **Streaming + fallback** — answers stream token-by-token; if the chosen model fails, the router falls back to the next-cheapest capable model (there's a toggle to simulate a failure and watch it happen).
- **Session totals & history** — running cost/savings totals and a per-run history, stored in Redis when `REDIS_URL` is set, otherwise in memory.

## How it works / architecture

```
User prompt + complexity
        │
        ▼
lib/router.ts  — filters models by capability >= complexity,
                 scores them by estimated cost (+ latency penalty),
                 picks the cheapest. Returns the ranking + savings.
        │
        ▼
app/api/route/route.ts — tries models in ranking order:
    • has an API key? → stream via the Vercel AI SDK (OpenAI / Anthropic)
    • no key?         → mock provider streams plausible text (demo mode)
    • a model fails?  → next-cheapest capable model
  Response headers carry the routing decision (model, cost, savings);
  the body is the streamed answer. Runs are recorded in lib/cache.ts.
        │
        ▼
app/page.tsx + components/SavingsPanel.tsx — prompt form, streamed
  answer, live savings panel, session totals + history table.
```

Models (`lib/models.ts`, public list prices per 1M tokens):

| Model | Capability | Input / Output |
| --- | --- | --- |
| GPT-4o mini | 3/10 | $0.15 / $0.60 |
| Claude 3.5 Haiku | 5/10 | $0.80 / $4.00 |
| GPT-4o | 7/10 | $2.50 / $10.00 |
| Claude 3.5 Sonnet | 9/10 | $3.00 / $15.00 |

The "most expensive model" baseline for savings is Claude 3.5 Sonnet. Token counts are estimated (~1.3 tokens/word in, expected output by complexity); costs are estimates, not metered billing.

Key files:

- `lib/models.ts` — candidate models, prices, capability, complexity levels
- `lib/cost.ts` — token estimates, cost math, savings, USD formatting
- `lib/router.ts` — scoring + cheapest-capable selection + fallback order
- `lib/mock.ts` — mock provider (demo mode)
- `lib/providers.ts` — Vercel AI SDK wrappers for OpenAI / Anthropic
- `lib/cache.ts` — Redis-or-memory history + totals (never crashes without Redis)
- `app/api/route/route.ts` — streaming route endpoint with fallback
- `app/api/stats/route.ts` — session totals + history
- `tests/` — vitest tests for router, cost math, and the mock provider

## Setup

Requires Node 20+.

```bash
cp .env.example .env.local
# Edit .env.local — every variable is optional (see below)
npm install
```

Environment variables:

| Variable | Required? | What it does |
| --- | --- | --- |
| `OPENAI_API_KEY` | No | Enables real GPT-4o mini / GPT-4o calls |
| `ANTHROPIC_API_KEY` | No | Enables real Claude 3.5 Haiku / Sonnet calls |
| `REDIS_URL` | No | e.g. `redis://localhost:6379` — persists routing history + totals. Without it, an in-memory store is used and the app still works. |

No real keys are ever committed — `.env*` is gitignored and only `.env.example` (empty values) ships in the repo.

## How to run

```bash
npm run dev     # http://localhost:3000
npm run build && npm start   # production
npm test        # vitest
npm run typecheck
```

### Demo mode (no API key)

With no `OPENAI_API_KEY` / `ANTHROPIC_API_KEY` set, the app runs fully in demo mode: the router still picks the cheapest capable model, but the mock provider streams a plausible answer and simulated token/cost numbers instead of calling a real LLM. The UI shows a "demo mode — no API key, mock provider" badge, and mock runs are labelled in the history. Add one or both keys to `.env.local` and restart to get real answers — models without a key stay on the mock provider, models with a key go live.

## Demo note

Good 30-second demo: pick the "simple" example (complexity 2) and watch it route to GPT-4o mini with ~95%+ savings vs. Claude 3.5 Sonnet; then pick the "expert" example (complexity 9) and watch it route to Sonnet with $0 saved — the point being the router only pays for strength when the task needs it. Tick "Simulate first-model failure" once to show the fallback moving to the next-cheapest model.

## License

MIT — see [LICENSE](LICENSE).
