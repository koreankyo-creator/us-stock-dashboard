import { NextResponse } from "next/server";
import { fetchSeries } from "@/lib/yahoo";

export const dynamic = "force-dynamic";
export const revalidate = 0;

// 허용 범위: 클라이언트가 임의 값을 넣지 못하도록 화이트리스트.
const RANGES = {
  "1d": { range: "1d", interval: "5m" },
  "5d": { range: "5d", interval: "30m" },
  "1mo": { range: "1mo", interval: "1d" },
  "6mo": { range: "6mo", interval: "1d" },
  "1y": { range: "1y", interval: "1d" },
};

// GET /api/chart?symbol=AAPL&range=1mo
export async function GET(request) {
  const { searchParams } = new URL(request.url);
  const symbol = searchParams.get("symbol");
  const rangeKey = searchParams.get("range") || "1mo";

  if (!symbol) {
    return NextResponse.json({ ok: false, error: "symbol 필요" }, { status: 400 });
  }
  const cfg = RANGES[rangeKey] || RANGES["1mo"];

  try {
    const data = await fetchSeries(symbol, cfg.range, cfg.interval);
    return NextResponse.json(
      { ...data, rangeKey },
      { headers: { "Cache-Control": "no-store, max-age=0" } }
    );
  } catch (e) {
    return NextResponse.json(
      { ok: false, symbol, error: String(e?.message || e) },
      { status: 502, headers: { "Cache-Control": "no-store, max-age=0" } }
    );
  }
}
