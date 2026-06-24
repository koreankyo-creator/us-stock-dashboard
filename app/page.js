"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { INDEX_ITEMS, FX_ITEMS, META_BY_SYMBOL } from "@/lib/symbols";

const REFRESH_MS = 30_000;

/* ───────────────── 포맷 헬퍼 ───────────────── */
function fmtPrice(v) {
  if (v == null || Number.isNaN(v)) return "—";
  return v.toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}
function fmtSigned(v, digits = 2) {
  if (v == null || Number.isNaN(v)) return "—";
  const s = v.toLocaleString("en-US", {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });
  return (v >= 0 ? "+" : "") + s;
}
function fmtVol(v) {
  if (v == null) return null;
  if (v >= 1e9) return (v / 1e9).toFixed(1) + "B";
  if (v >= 1e6) return (v / 1e6).toFixed(1) + "M";
  if (v >= 1e3) return (v / 1e3).toFixed(1) + "K";
  return String(v);
}
function fmtTimeKST(ms) {
  if (!ms) return "—";
  return new Date(ms).toLocaleString("ko-KR", {
    timeZone: "Asia/Seoul",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  });
}
function dirOf(change) {
  if (change == null) return "flat";
  if (change > 0) return "up";
  if (change < 0) return "down";
  return "flat";
}

/* ───────────────── 미니 스파크라인 ───────────────── */
function Sparkline({ data, dir }) {
  if (!data || data.length < 2) return <div className="spark" />;
  const w = 220;
  const h = 30;
  const min = Math.min(...data);
  const max = Math.max(...data);
  const span = max - min || 1;
  const step = w / (data.length - 1);
  const pts = data
    .map((v, i) => {
      const x = i * step;
      const y = h - ((v - min) / span) * (h - 4) - 2;
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(" ");
  const stroke =
    dir === "up"
      ? "var(--green)"
      : dir === "down"
      ? "var(--red)"
      : "var(--muted)";
  return (
    <svg className="spark" viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none">
      <polyline
        points={pts}
        fill="none"
        stroke={stroke}
        strokeWidth="1.6"
        strokeLinejoin="round"
        strokeLinecap="round"
      />
    </svg>
  );
}

/* ───────────────── 카드 (지수·환율·종목 공용) ───────────────── */
function Card({ item, onOpen }) {
  const ok = item && item.ok;
  const dir = ok ? dirOf(item.change) : "nodata";
  return (
    <div
      className={`card ${ok ? "" : "nodata"}`}
      onClick={() => ok && onOpen({ symbol: item.symbol, name: item.name })}
      role={ok ? "button" : undefined}
      title={ok ? "클릭하면 가격 추이 차트" : undefined}
    >
      <div className="card-head">
        <span className="card-name">{item.name}</span>
        <span className="card-sym">{item.symbol}</span>
      </div>

      {ok ? (
        <>
          <div className="price">
            {fmtPrice(item.price)}
            {item.currency ? <span className="cur">{item.currency}</span> : null}
          </div>
          <div className={`delta-pill ${dir}`}>
            <span className="arrow">
              {dir === "up" ? "▲" : dir === "down" ? "▼" : "■"}
            </span>
            {fmtSigned(item.change)}{" "}
            {item.changePct != null ? `(${fmtSigned(item.changePct)}%)` : ""}
          </div>
          {item.sub ? <div className="card-sub">{item.sub}</div> : null}
          <Sparkline data={item.spark} dir={dir} />
        </>
      ) : (
        <>
          <div className="nodata-msg">데이터 없음</div>
          <div className="nodata-sub">다음 갱신 때 재시도합니다.</div>
          <div className="spark" />
        </>
      )}
    </div>
  );
}

/* ───────────────── 상세 차트 모달 ───────────────── */
const RANGE_OPTIONS = [
  { key: "1d", label: "1일" },
  { key: "5d", label: "5일" },
  { key: "1mo", label: "1개월" },
  { key: "6mo", label: "6개월" },
  { key: "1y", label: "1년" },
];

function DetailChart({ points }) {
  if (!points || points.length < 2)
    return <div className="chart-msg">표시할 데이터가 충분하지 않습니다.</div>;
  const w = 760;
  const h = 260;
  const pad = 10;
  const vals = points.map((p) => p.c);
  const min = Math.min(...vals);
  const max = Math.max(...vals);
  const span = max - min || 1;
  const iw = w - pad * 2;
  const ih = h - pad * 2;
  const step = iw / (points.length - 1);
  const coords = points.map((p, i) => [
    pad + i * step,
    pad + ih - ((p.c - min) / span) * ih,
  ]);
  const line = coords.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(" ");
  const area =
    `${pad},${pad + ih} ` + line + ` ${pad + iw},${pad + ih}`;
  const rising = vals[vals.length - 1] >= vals[0];
  const color = rising ? "var(--green)" : "var(--red)";
  return (
    <svg viewBox={`0 0 ${w} ${h}`} width="100%" preserveAspectRatio="none" style={{ display: "block" }}>
      <defs>
        <linearGradient id="fillGrad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={color} stopOpacity="0.18" />
          <stop offset="100%" stopColor={color} stopOpacity="0" />
        </linearGradient>
      </defs>
      <polygon points={area} fill="url(#fillGrad)" stroke="none" />
      <polyline points={line} fill="none" stroke={color} strokeWidth="1.8" strokeLinejoin="round" strokeLinecap="round" />
    </svg>
  );
}

function ChartModal({ meta, onClose }) {
  const [rangeKey, setRangeKey] = useState("1mo");
  const [state, setState] = useState({ loading: true, error: null, data: null });

  useEffect(() => {
    let alive = true;
    setState({ loading: true, error: null, data: null });
    fetch(`/api/chart?symbol=${encodeURIComponent(meta.symbol)}&range=${rangeKey}`)
      .then((r) => r.json())
      .then((d) => {
        if (!alive) return;
        if (d && d.ok) setState({ loading: false, error: null, data: d });
        else setState({ loading: false, error: d?.error || "불러오기 실패", data: null });
      })
      .catch((e) => {
        if (!alive) return;
        setState({ loading: false, error: String(e), data: null });
      });
    return () => {
      alive = false;
    };
  }, [meta.symbol, rangeKey]);

  useEffect(() => {
    const onKey = (e) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const last = state.data?.points?.[state.data.points.length - 1]?.c;
  const first = state.data?.points?.[0]?.c;
  const diff = last != null && first != null ? last - first : null;
  const diffPct = diff != null && first ? (diff / first) * 100 : null;
  const dir = dirOf(diff);

  return (
    <div className="overlay" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <div className="modal-head">
          <h2>
            {meta.name}
            <span className="sym">{meta.symbol}</span>
          </h2>
          <button className="close" onClick={onClose}>
            닫기 ✕
          </button>
        </div>

        {state.data && last != null && (
          <div className={`delta-pill ${dir}`}>
            {fmtPrice(last)} · 구간 {fmtSigned(diff)}{" "}
            {diffPct != null ? `(${fmtSigned(diffPct)}%)` : ""}
          </div>
        )}

        <div className="ranges">
          {RANGE_OPTIONS.map((r) => (
            <button
              key={r.key}
              className={r.key === rangeKey ? "active" : ""}
              onClick={() => setRangeKey(r.key)}
            >
              {r.label}
            </button>
          ))}
        </div>

        <div className="chart-box">
          {state.loading ? (
            <div className="chart-msg">불러오는 중…</div>
          ) : state.error ? (
            <div className="chart-msg err">데이터 없음 — {state.error}</div>
          ) : (
            <DetailChart points={state.data.points} />
          )}
        </div>
      </div>
    </div>
  );
}

/* ───────────────── 종목 묶음 (상승/하락/거래량 TOP3) ───────────────── */
function MoverBlock({ tagClass, tagText, list, withVolume, onOpen }) {
  return (
    <div className="movers-block">
      <div className="sub-head">
        <span className={`tag ${tagClass}`}>{tagText}</span> TOP 3
      </div>
      <div className="grid">
        {list && list.length > 0 ? (
          list.map((m) => (
            <Card
              key={tagClass + m.symbol}
              item={{
                ...m,
                sub: withVolume && m.volume != null ? `거래량 ${fmtVol(m.volume)}` : null,
              }}
              onOpen={onOpen}
            />
          ))
        ) : (
          <div className="empty">데이터 없음</div>
        )}
      </div>
    </div>
  );
}

/* ───────────────── 메인 페이지 ───────────────── */
export default function Page() {
  const [quotes, setQuotes] = useState({});
  const [movers, setMovers] = useState(null);
  const [updatedAt, setUpdatedAt] = useState(null);
  const [status, setStatus] = useState("loading");
  const [selected, setSelected] = useState(null);
  const timer = useRef(null);

  const load = useCallback(async () => {
    try {
      const [qRes, mRes] = await Promise.allSettled([
        fetch("/api/quote", { cache: "no-store" }).then((r) => r.json()),
        fetch("/api/movers", { cache: "no-store" }).then((r) => r.json()),
      ]);

      let anyOk = false;
      if (qRes.status === "fulfilled" && qRes.value?.quotes) {
        const map = {};
        for (const q of qRes.value.quotes) map[q.symbol] = q;
        setQuotes(map);
        if (qRes.value.quotes.some((q) => q.ok)) anyOk = true;
      }
      if (mRes.status === "fulfilled" && mRes.value?.ok) {
        setMovers(mRes.value);
        anyOk = true;
      }
      setUpdatedAt(Date.now());
      setStatus(anyOk ? "ok" : "error");
    } catch {
      setStatus("error");
    }
  }, []);

  useEffect(() => {
    load();
    timer.current = setInterval(load, REFRESH_MS);
    return () => clearInterval(timer.current);
  }, [load]);

  // 지수 카드 데이터 만들기
  const indexCards = INDEX_ITEMS.map((meta) => {
    const q = quotes[meta.symbol];
    return { ...meta, ...(q || {}), ok: !!(q && q.ok) };
  });
  const fxCards = FX_ITEMS.map((meta) => {
    const q = quotes[meta.symbol];
    return { ...meta, ...(q || {}), ok: !!(q && q.ok) };
  });

  const okCount =
    indexCards.filter((c) => c.ok).length +
    fxCards.filter((c) => c.ok).length +
    (movers
      ? [...movers.gainers, ...movers.losers, ...movers.actives].filter((m) => m.ok).length
      : 0);
  const total =
    INDEX_ITEMS.length + FX_ITEMS.length + (movers ? 9 : 0);

  return (
    <div className="wrap">
      <div className="topbar">
        <div className="brand">
          <div className="title">
            US 마켓 <span className="sep">·</span> 실시간
          </div>
          <div className="subtle">
            마지막 갱신 <b>{fmtTimeKST(updatedAt)}</b> KST · 수신{" "}
            <b>
              {okCount}/{total}
            </b>
          </div>
        </div>
        <div className={`livepill ${status}`}>
          <span className="dot" />
          {status === "loading"
            ? "불러오는 중…"
            : status === "error"
            ? "갱신 오류"
            : "30초 자동 갱신"}
        </div>
      </div>

      {/* 지수 */}
      <section className="group">
        <h2 className="group-title">미국 주요 지수</h2>
        <div className="grid">
          {indexCards.map((c) => (
            <Card key={c.symbol} item={c} onOpen={setSelected} />
          ))}
        </div>
      </section>

      {/* 오늘의 핫 종목 */}
      <section className="group">
        <h2 className="group-title">
          오늘의 핫 종목{" "}
          <span className="group-note">S&P 500 · 나스닥 100 구성종목 중</span>
        </h2>
        {movers ? (
          <>
            <MoverBlock
              tagClass="up"
              tagText="▲ 상승"
              list={movers.gainers}
              onOpen={setSelected}
            />
            <MoverBlock
              tagClass="down"
              tagText="▼ 하락"
              list={movers.losers}
              onOpen={setSelected}
            />
            <MoverBlock
              tagClass="vol"
              tagText="거래량"
              list={movers.actives}
              withVolume
              onOpen={setSelected}
            />
          </>
        ) : (
          <div className="empty">
            {status === "loading" ? "불러오는 중…" : "데이터 없음 — 종목 순위를 가져오지 못했습니다."}
          </div>
        )}
      </section>

      {/* 환율 */}
      <section className="group">
        <h2 className="group-title">환율</h2>
        <div className="grid">
          {fxCards.map((c) => (
            <Card key={c.symbol} item={c} onOpen={setSelected} />
          ))}
        </div>
      </section>

      <div className="footnote">
        데이터 출처: Yahoo Finance 공개 엔드포인트(<code>query1.finance.yahoo.com</code>) ·
        API 키 없이 호출. 종목 순위는 무키 스크리너(상승/하락/거래량)를 S&P 500·나스닥 100
        구성종목(스냅샷)으로 필터링한 결과입니다. 표시값은 지연/비공식일 수 있으며 투자 판단의
        근거로 쓰지 마세요. 가져오지 못한 항목은 <b>데이터 없음</b>으로 표시됩니다.
      </div>

      {selected && <ChartModal meta={selected} onClose={() => setSelected(null)} />}
    </div>
  );
}
