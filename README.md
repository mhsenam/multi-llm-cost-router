# multi-llm-cost-router

Little confession: I was sending every prompt to the most expensive model, and most of my prompts didn't need it. So I built this. You tell it how hard the task is, it routes the prompt to the cheapest model that can actually handle it, streams the answer back, and shows you what you saved versus always using the flagship.

![How it works](docs/architecture.svg)

## What it does

- **You pick the complexity** — Simple / Medium / Complex / Expert. No guessing, you just say how hard it is.
- **The router scores each model** by estimated cost per token (with a small latency penalty) and the cheapest one rated for that complexity wins.
- **Live savings panel** — which model was picked, what it cost, what the most expensive model would have cost, and the savings in $ and %.
- **Streaming + fallback** — answers stream token by token, and if the chosen model fails, the router falls back to the next-cheapest capable one. There's a toggle to simulate a failure so you can watch that happen.
- **Session totals & history** — running cost/savings and a per-run history, stored in Redis when `REDIS_URL` is set, otherwise in memory.

The models and their public list prices (per 1M tokens) live in `lib/models.ts`:

| Model | Capability | Input / Output |
| --- | --- | --- |
| GPT-4o mini | 3/10 | $0.15 / $0.60 |
| Claude 3.5 Haiku | 5/10 | $0.80 / $4.00 |
| GPT-4o | 7/10 | $2.50 / $10.00 |
| Claude 3.5 Sonnet | 9/10 | $3.00 / $15.00 |

The savings baseline is Claude 3.5 Sonnet. Token counts are estimates (~1.3 tokens/word in, expected output by complexity) — costs are estimates, not metered billing.

## Try it

```bash
npm install
cp .env.example .env.local   # every variable is optional
npm run dev                  # http://localhost:3000
```

Pick the "simple" example and watch it route to GPT-4o mini with 95.99% savings vs. Sonnet. Then pick the "expert" example and watch it route to Sonnet with $0 saved — that's the point, it only pays for strength when the task actually needs it. Tick "Simulate first-model failure" once to see the fallback kick in.

## Demo mode (no API key)

With no keys set, the app runs fully in demo mode: the router still picks the cheapest capable model, but a mock provider streams a plausible answer instead of calling a real LLM. The UI says so — there's a "demo mode" badge and mock runs are labelled in the history. Add a key to `.env.local` and restart to go live; models without a key stay on the mock provider.

| Variable | Required? | What it does |
| --- | --- | --- |
| `OPENAI_API_KEY` | No | Enables real GPT-4o mini / GPT-4o calls |
| `ANTHROPIC_API_KEY` | No | Enables real Claude 3.5 Haiku / Sonnet calls |
| `REDIS_URL` | No | e.g. `redis://localhost:6379` — persists history + totals |

No real keys are ever committed — `.env*` is gitignored and only `.env.example` (empty values) ships in the repo.

## Tests

```bash
npm test        # 23/23 passing — router, cost math, mock provider
npm run typecheck
npm run build && npm start   # production
```

MIT — see [LICENSE](LICENSE).
