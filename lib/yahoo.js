// Yahoo Finance 무키(no API key) 차트 엔드포인트 래퍼.
// 브라우저에서 직접 부르면 CORS로 막히므로, 반드시 서버(API 라우트)에서만 호출한다.

const BASE = "https://query1.finance.yahoo.com/v8/finance/chart";

const HEADERS = {
  // User-Agent가 없으면 Yahoo가 종종 응답을 거부한다.
  "User-Agent":
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36",
  Accept: "application/json",
};

async function fetchChartRaw(symbol, { range, interval, signal }) {
  const url = `${BASE}/${encodeURIComponent(
    symbol
  )}?range=${range}&interval=${interval}`;
  const res = await fetch(url, { headers: HEADERS, signal, cache: "no-store" });
  if (!res.ok) throw new Error(`Yahoo ${symbol} HTTP ${res.status}`);
  const json = await res.json();
  const result = json?.chart?.result?.[0];
  if (!result || !result.meta) throw new Error(`Yahoo ${symbol} empty result`);
  return result;
}

function withTimeout(ms) {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), ms);
  return { signal: ctrl.signal, clear: () => clearTimeout(t) };
}

// 카드용 시세 한 종목: 현재가/전일종가/등락 + 당일 미니 스파크라인.
export async function fetchQuote(symbol) {
  const { signal, clear } = withTimeout(8000);
  try {
    const r = await fetchChartRaw(symbol, {
      range: "1d",
      interval: "5m",
      signal,
    });
    const meta = r.meta;
    const price =
      typeof meta.regularMarketPrice === "number"
        ? meta.regularMarketPrice
        : null;
    const prevClose =
      typeof meta.chartPreviousClose === "number"
        ? meta.chartPreviousClose
        : typeof meta.previousClose === "number"
        ? meta.previousClose
        : null;

    if (price == null) throw new Error(`Yahoo ${symbol} no price`);

    const change = prevClose != null ? price - prevClose : null;
    const changePct =
      prevClose != null && prevClose !== 0 ? (change / prevClose) * 100 : null;

    // 스파크라인 데이터 (null 값 제거)
    const ts = r.timestamp || [];
    const closes = r.indicators?.quote?.[0]?.close || [];
    const spark = [];
    for (let i = 0; i < ts.length; i++) {
      const c = closes[i];
      if (typeof c === "number") spark.push(c);
    }

    return {
      symbol,
      price,
      prevClose,
      change,
      changePct,
      currency: meta.currency || null,
      marketTime: meta.regularMarketTime || null,
      spark,
      ok: true,
    };
  } finally {
    clear();
  }
}

// 상세 차트용 시계열.
export async function fetchSeries(symbol, range, interval) {
  const { signal, clear } = withTimeout(8000);
  try {
    const r = await fetchChartRaw(symbol, { range, interval, signal });
    const ts = r.timestamp || [];
    const closes = r.indicators?.quote?.[0]?.close || [];
    const points = [];
    for (let i = 0; i < ts.length; i++) {
      const c = closes[i];
      if (typeof c === "number") points.push({ t: ts[i], c });
    }
    return {
      symbol,
      currency: r.meta?.currency || null,
      prevClose:
        typeof r.meta?.chartPreviousClose === "number"
          ? r.meta.chartPreviousClose
          : null,
      points,
      ok: true,
    };
  } finally {
    clear();
  }
}
