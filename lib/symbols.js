// 정적으로 표시할 지수/환율 정의. (대표 종목은 동적 top-movers로 별도 처리 → lib/movers.js)

export const INDEX_ITEMS = [
  { symbol: "^GSPC", name: "S&P 500" },
  { symbol: "^IXIC", name: "나스닥 종합" },
  { symbol: "^DJI", name: "다우존스" },
  { symbol: "^SOX", name: "필라델피아 반도체" },
];

export const FX_ITEMS = [{ symbol: "KRW=X", name: "원/달러" }];

export const STATIC_GROUPS = [
  { id: "index", title: "미국 주요 지수", items: INDEX_ITEMS },
  { id: "fx", title: "환율", items: FX_ITEMS },
];

export const STATIC_ITEMS = [...INDEX_ITEMS, ...FX_ITEMS];
export const STATIC_SYMBOLS = STATIC_ITEMS.map((i) => i.symbol);
export const META_BY_SYMBOL = Object.fromEntries(
  STATIC_ITEMS.map((i) => [i.symbol, i])
);
