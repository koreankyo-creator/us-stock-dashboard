import { NextResponse } from "next/server";
import { STATIC_SYMBOLS } from "@/lib/symbols";
import { fetchQuote } from "@/lib/yahoo";

export const dynamic = "force-dynamic";
export const revalidate = 0;

// GET /api/quote        → 기본 전체 심볼
// GET /api/quote?symbols=AAPL,MSFT
export async function GET(request) {
  const { searchParams } = new URL(request.url);
  const raw = searchParams.get("symbols");
  const symbols = raw
    ? raw.split(",").map((s) => s.trim()).filter(Boolean)
    : STATIC_SYMBOLS;

  const settled = await Promise.allSettled(symbols.map((s) => fetchQuote(s)));

  const quotes = settled.map((res, i) => {
    if (res.status === "fulfilled") return res.value;
    return { symbol: symbols[i], ok: false, error: String(res.reason?.message || res.reason) };
  });

  return NextResponse.json(
    { quotes, fetchedAt: Date.now() },
    { headers: { "Cache-Control": "no-store, max-age=0" } }
  );
}
