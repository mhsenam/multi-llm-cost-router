/** Routing history + cost totals.
 *
 * Uses Redis when REDIS_URL is set, otherwise an in-memory store.
 * Redis failures never crash the app: any error falls back to memory.
 */

export interface HistoryEntry {
  at: string;
  prompt: string;
  model: string;
  complexity: number;
  costUsd: number;
  savedUsd: number;
  mock: boolean;
}

export interface Totals {
  requests: number;
  totalCostUsd: number;
  totalSavedUsd: number;
  history: HistoryEntry[];
}

const MAX_HISTORY = 20;

const memory: Totals = {
  requests: 0,
  totalCostUsd: 0,
  totalSavedUsd: 0,
  history: [],
};

let redis: import("ioredis").default | null = null;
let redisFailed = false;

async function getRedis(): Promise<import("ioredis").default | null> {
  if (redisFailed || redis) return redis;
  const url = process.env.REDIS_URL;
  if (!url) return null;
  try {
    const { default: Redis } = await import("ioredis");
    redis = new Redis(url, {
      lazyConnect: true,
      maxRetriesPerRequest: 1,
      enableReadyCheck: false,
    });
    redis.on("error", () => {
      redisFailed = true;
    });
    await redis.connect().catch(() => {
      redisFailed = true;
    });
    if (redisFailed) return null;
    return redis;
  } catch {
    redisFailed = true;
    return null;
  }
}

const TOTALS_KEY = "llm-router:totals";
const HISTORY_KEY = "llm-router:history";

export async function recordRun(entry: HistoryEntry): Promise<void> {
  memory.requests += 1;
  memory.totalCostUsd += entry.costUsd;
  memory.totalSavedUsd += entry.savedUsd;
  memory.history.unshift(entry);
  memory.history = memory.history.slice(0, MAX_HISTORY);

  const client = await getRedis();
  if (!client) return;
  try {
    await client
      .multi()
      .incr(`${TOTALS_KEY}:requests`)
      .incrbyfloat(`${TOTALS_KEY}:cost`, entry.costUsd)
      .incrbyfloat(`${TOTALS_KEY}:saved`, entry.savedUsd)
      .lpush(HISTORY_KEY, JSON.stringify(entry))
      .ltrim(HISTORY_KEY, 0, MAX_HISTORY - 1)
      .exec();
  } catch {
    // Redis write failed — in-memory totals above are already recorded.
  }
}

export async function getTotals(): Promise<Totals> {
  const client = await getRedis();
  if (!client) return { ...memory, history: [...memory.history] };
  try {
    const [requests, cost, saved, history] = await Promise.all([
      client.get(`${TOTALS_KEY}:requests`),
      client.get(`${TOTALS_KEY}:cost`),
      client.get(`${TOTALS_KEY}:saved`),
      client.lrange(HISTORY_KEY, 0, MAX_HISTORY - 1),
    ]);
    return {
      requests: Number(requests ?? 0),
      totalCostUsd: Number(cost ?? 0),
      totalSavedUsd: Number(saved ?? 0),
      history: history.map((h) => JSON.parse(h) as HistoryEntry),
    };
  } catch {
    return { ...memory, history: [...memory.history] };
  }
}

export function usingRedis(): boolean {
  return Boolean(process.env.REDIS_URL) && !redisFailed;
}
