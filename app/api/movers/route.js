import { NextResponse } from "next/server";
import { fetchMovers } from "@/lib/movers";

export const dynamic = "force-dynamic";
export const revalidate = 0;

// GET /api/movers → { gainers, losers, actives } (S&P500/나스닥100 중 상승·하락·거래량 TOP3)
export async function GET() {
  try {
    const data = await fetchMovers(3);
    return NextResponse.json(data, {
      headers: { "Cache-Control": "no-store, max-age=0" },
    });
  } catch (e) {
    return NextResponse.json(
      { ok: false, error: String(e?.message || e) },
      { status: 502, headers: { "Cache-Control": "no-store, max-age=0" } }
    );
  }
}
