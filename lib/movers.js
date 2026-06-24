// 동적 top-movers: Yahoo 무키 predefined 스크리너에서 받아 S&P500/나스닥100 유니버스로 필터.
// 서버 전용 (API 라우트에서만 import).

import { UNIVERSE } from "./universe";
import { fetchQuote } from "./yahoo";

const SCR =
  "https://query1.finance.yahoo.com/v1/finance/screener/predefined/saved";

const HEADERS = {
  "User-Agent":
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36",
  Accept: "application/json",
};

async function screener(scrId, count = 100) {
  const res = await fetch(`${SCR}?count=${count}&scrIds=${scrId}`, {
    headers: HEADERS,
    cache: "no-store",
  });
  if (!res.ok) throw new Error(`screener ${scrId} HTTP ${res.status}`);
  const json = await res.json();
  const quotes = json?.finance?.result?.[0]?.quotes;
  if (!Array.isArray(quotes)) throw new Error(`screener ${scrId} no quotes`);
  return quotes;
}

// 스크리너 결과에서 유니버스(S&P500/나스닥100)에 속한 주식만 추출.
function inUniverse(quotes) {
  const out = [];
  for (const q of quotes) {
    const sym = (q.symbol || "").toUpperCase();
    if (q.quoteType && q.quoteType !== "EQUITY") continue;
    if (!UNIVERSE.has(sym)) continue;
    out.push({
      symbol: q.symbol,
      name: q.shortName || q.longName || q.symbol,
      volume: q.regularMarketVolume ?? null,
      pct: q.regularMarketChangePercent ?? null,
    });
  }
  return out;
}

export async function fetchMovers(n = 3) {
  const [g, l, a] = await Promise.all([
    screener("day_gainers"),
    screener("day_losers"),
    screener("most_actives"),
  ]);

  // 필터 후 기준값으로 직접 재정렬 → 정확한 상승/하락/거래량 TOP n.
  const gainers = inUniverse(g)
    .sort((x, y) => (y.pct ?? -1e9) - (x.pct ?? -1e9))
    .slice(0, n);
  const losers = inUniverse(l)
    .sort((x, y) => (x.pct ?? 1e9) - (y.pct ?? 1e9))
    .slice(0, n);
  const actives = inUniverse(a)
    .sort((x, y) => (y.volume ?? -1) - (x.volume ?? -1))
    .slice(0, n);

  // 표시용 현재가/등락/스파크라인은 차트 엔드포인트로 (지수 카드와 일관성).
  const uniq = [
    ...new Set([...gainers, ...losers, ...actives].map((x) => x.symbol)),
  ];
  const settled = await Promise.allSettled(uniq.map((s) => fetchQuote(s)));
  const qmap = {};
  settled.forEach((r, i) => {
    if (r.status === "fulfilled") qmap[uniq[i]] = r.value;
  });

  const attach = (arr) =>
    arr.map((x) => {
      const q = qmap[x.symbol];
      return {
        symbol: x.symbol,
        name: x.name,
        volume: x.volume,
        price: q?.price ?? null,
        change: q?.change ?? null,
        changePct: q?.changePct ?? null,
        currency: q?.currency ?? "USD",
        spark: q?.spark ?? [],
        ok: !!(q && q.ok),
      };
    });

  return {
    gainers: attach(gainers),
    losers: attach(losers),
    actives: attach(actives),
    fetchedAt: Date.now(),
    ok: true,
  };
}
