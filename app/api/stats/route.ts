import { NextResponse } from "next/server";
import { getTotals, usingRedis } from "@/lib/cache";
import { availableProviders } from "@/lib/providers";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const totals = await getTotals();
  const providers = availableProviders();
  return NextResponse.json({
    ...totals,
    demoMode: providers.size === 0,
    redis: usingRedis(),
    providers: [...providers],
  });
}
