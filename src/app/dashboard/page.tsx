"use client";

import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import GridLayout from "react-grid-layout";
import type { Layout as LayoutItem } from "react-grid-layout";
import "react-grid-layout/css/styles.css";
import "react-resizable/css/styles.css";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import AdminShell from "@/components/admin/AdminShell";
import PageShell, { adminCardStyle, btnPrimary, btnSecondary } from "@/components/admin/PageShell";
import AdminIcon from "@/components/admin/AdminIcon";
import PurchaseCountryCard from "@/components/admin/PurchaseCountryCard";
import { useAdminAuthGuard } from "@/components/admin/useAdminAuthGuard";
import { useIsMobile } from "@/components/admin/useIsMobile";
import { useUnansweredInquiryCount } from "@/components/admin/useUnansweredInquiryCount";
import { usePendingTrainerCount } from "@/components/admin/usePendingTrainerCount";
import { usePendingLectureCount } from "@/components/admin/usePendingLectureCount";
import {
  DailyRevenue,
  fetchDailyRevenue,
  fetchRangeStats,
  fetchMonthlyRevenue,
  fetchStatsOverview,
  fetchStatsTimeseries,
  fetchTodayStats,
  MonthlyRevenue,
  RangeStats,
  PlatformStats,
  TodayStats,
} from "@/apis/stats";
import { countryNameKo } from "@/utils/countryName";
import { BudgetAlertSetting, budgetSpendPeriod, getBudgetSetting } from "@/apis/cost";

const RANGE_OPTIONS = [
  { days: 7, label: "최근 7일" },
  { days: 30, label: "최근 30일" },
  { days: 60, label: "최근 60일" },
  { days: 90, label: "최근 90일" },
] as const;
const DEFAULT_RANGE_DAYS = 60;

/* ───────────────────────── 그리드 레이아웃 ───────────────────────── */

/* react-grid-layout 1.x (monitor-smp 와 같은 버전).
 * 2.x 는 드래그·리사이즈 중 위치를 ref 에만 두고 칸이 바뀔 때만 다시 그려서 카드가 칸 단위로 뚝뚝 끊겨 움직였다.
 * 1.x 의 WidthProvider 는 React 19 에서 폭을 0 으로 잡아서, 폭은 useElementSize 로 직접 재서 넘긴다. */
type Layout = LayoutItem[];

const LAYOUT_KEY = "zigg-admin-dashboard-layout-v1";
const GRID_COLS = 12;
const ROW_H = 54;
const GAP = 14;

type CardId =
  | "kpi-users"
  | "kpi-signup"
  | "kpi-auditions"
  | "kpi-applications"
  | "today"
  | "revenue"
  | "pending"
  | "growth"
  | "countries"
  | "purchase-countries"
  | "aws";

const DEFAULT_LAYOUT: LayoutItem[] = [
  { i: "kpi-users", x: 0, y: 0, w: 3, h: 2, minW: 2, minH: 2 },
  { i: "kpi-signup", x: 3, y: 0, w: 3, h: 2, minW: 2, minH: 2 },
  { i: "kpi-auditions", x: 6, y: 0, w: 3, h: 2, minW: 2, minH: 2 },
  { i: "kpi-applications", x: 9, y: 0, w: 3, h: 2, minW: 2, minH: 2 },
  { i: "today", x: 0, y: 2, w: 12, h: 6, minW: 4, minH: 4 },
  { i: "revenue", x: 0, y: 8, w: 8, h: 8, minW: 4, minH: 5 },
  { i: "pending", x: 8, y: 8, w: 4, h: 8, minW: 3, minH: 4 },
  { i: "growth", x: 0, y: 16, w: 8, h: 6, minW: 4, minH: 4 },
  { i: "countries", x: 8, y: 16, w: 4, h: 6, minW: 3, minH: 4 },
  { i: "aws", x: 0, y: 22, w: 4, h: 3, minW: 2, minH: 2 },
  { i: "purchase-countries", x: 4, y: 22, w: 8, h: 7, minW: 4, minH: 5 },
];
const CARD_ORDER = DEFAULT_LAYOUT.map((l) => l.i as CardId);

/** h(칸) → px. 모바일 1열 쌓기에서도 같은 높이를 쓴다. */
const rowsToPx = (h: number) => h * ROW_H + (h - 1) * GAP;

/** 저장된 레이아웃을 기본값과 병합 — 새 카드는 기본 위치, 사라진 카드는 제거, min 제약은 항상 기본값. */
function loadLayout(): LayoutItem[] {
  try {
    const raw = window.localStorage.getItem(LAYOUT_KEY);
    if (!raw) return DEFAULT_LAYOUT;
    const saved = JSON.parse(raw) as Partial<LayoutItem>[];
    if (!Array.isArray(saved)) return DEFAULT_LAYOUT;
    return DEFAULT_LAYOUT.map((def) => {
      const s = saved.find((x) => x && x.i === def.i);
      if (!s || ![s.x, s.y, s.w, s.h].every((n) => typeof n === "number" && Number.isFinite(n))) return def;
      return {
        ...def,
        x: Math.max(0, Math.min(GRID_COLS - 1, s.x as number)),
        y: Math.max(0, s.y as number),
        w: Math.max(def.minW ?? 1, Math.min(GRID_COLS, s.w as number)),
        h: Math.max(def.minH ?? 1, s.h as number),
      };
    });
  } catch {
    return DEFAULT_LAYOUT;
  }
}

function saveLayout(layout: Layout) {
  try {
    const slim = layout.map(({ i, x, y, w, h }) => ({ i, x, y, w, h }));
    window.localStorage.setItem(LAYOUT_KEY, JSON.stringify(slim));
  } catch {
    /* 저장 실패해도 화면은 정상 */
  }
}

function clearLayout() {
  try {
    window.localStorage.removeItem(LAYOUT_KEY);
  } catch {
    /* noop */
  }
}

/* ───────────────────────── 유틸 ───────────────────────── */

function toIsoDate(d: Date): string {
  return d.toISOString().split("T")[0];
}

function nfmt(n: number) {
  return n.toLocaleString("ko-KR");
}

function usd(n: number) {
  return `$${n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

/** SVG(recharts) 속성엔 CSS var() 가 안 먹으므로 토큰 실제 값을 읽어 쓴다. */
function useAdminTokens() {
  const [t, setT] = useState({ blue: "", good: "", ink2: "", ink3: "", border: "" });
  useEffect(() => {
    const cs = getComputedStyle(document.documentElement);
    const g = (k: string) => cs.getPropertyValue(k).trim();
    setT({
      blue: g("--admin-blue"),
      good: g("--admin-good"),
      ink2: g("--admin-ink-2"),
      ink3: g("--admin-ink-3"),
      border: g("--admin-border"),
    });
  }, []);
  return t;
}

/** 요소 크기 측정 (차트를 카드 크기에 맞추기 위함) */
function useElementSize<T extends HTMLElement>() {
  const ref = useRef<T | null>(null);
  const [size, setSize] = useState({ width: 0, height: 0 });
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const update = () => {
      const r = el.getBoundingClientRect();
      setSize((prev) =>
        Math.round(prev.width) === Math.round(r.width) && Math.round(prev.height) === Math.round(r.height)
          ? prev
          : { width: r.width, height: r.height },
      );
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return [ref, size] as const;
}

/* ───────────────────────── 공통 카드 ───────────────────────── */

const cardFill: React.CSSProperties = {
  ...adminCardStyle,
  height: "100%",
  width: "100%",
  display: "flex",
  flexDirection: "column",
  minHeight: 0,
  overflow: "hidden",
};

const CardHeader: React.FC<{ title: string; sub?: React.ReactNode; right?: React.ReactNode }> = ({
  title,
  sub,
  right,
}) => (
  <div
    style={{
      display: "flex",
      justifyContent: "space-between",
      alignItems: "flex-start",
      gap: 10,
      flexWrap: "wrap",
      marginBottom: 12,
      flexShrink: 0,
    }}
  >
    <div style={{ minWidth: 0, flex: "1 1 160px" }}>
      <h3 style={{ fontSize: 15, fontWeight: 700, margin: 0 }}>{title}</h3>
      <p
        title={typeof sub === "string" ? sub : undefined}
        style={{
          fontSize: 12,
          color: "var(--admin-ink-3)",
          margin: "4px 0 0",
          minHeight: 16,
          overflow: "hidden",
          textOverflow: "ellipsis",
          whiteSpace: "nowrap",
        }}
      >
        {sub}
      </p>
    </div>
    {right}
  </div>
);

/* ───────────────────────── KPI 카드 ───────────────────────── */

interface KpiCardProps {
  label: string;
  value: number | null;
  delta?: number;
  trendLabel?: string;
  tone?: "blue" | "good" | "warn";
}

const TONE = {
  blue: { tint: "var(--admin-blue-tint)", fg: "var(--admin-blue)" },
  good: { tint: "var(--admin-good-tint)", fg: "var(--admin-good)" },
  warn: { tint: "var(--admin-warn-tint)", fg: "var(--admin-warn)" },
} as const;

const KpiCard: React.FC<KpiCardProps> = ({ label, value, delta, trendLabel, tone = "blue" }) => {
  const t = TONE[tone];
  const deltaSign = typeof delta === "number" ? (delta >= 0 ? "+" : "") : "";
  return (
    <div style={{ ...cardFill, padding: 18, gap: 8, containerType: "size" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 8 }}>
        <span style={{ fontSize: 13, color: "var(--admin-ink-2)", fontWeight: 500 }}>{label}</span>
        <span
          style={{
            fontSize: 11,
            fontWeight: 700,
            padding: "3px 8px",
            borderRadius: 999,
            background: typeof delta === "number" ? t.tint : "transparent",
            color: t.fg,
            minHeight: 20,
            visibility: typeof delta === "number" ? "visible" : "hidden",
          }}
        >
          {deltaSign}
          {typeof delta === "number" ? nfmt(delta) : "0"}
        </span>
      </div>
      <div style={{ flex: 1, minHeight: 0, display: "flex", alignItems: "center" }}>
        <span
          style={{
            fontSize: "clamp(24px, min(30cqh, 16cqw), 72px)",
            fontWeight: 700,
            letterSpacing: -0.8,
            lineHeight: 1,
            fontVariantNumeric: "tabular-nums",
            color: value == null ? "var(--admin-ink-3)" : "var(--admin-ink)",
          }}
        >
          {value == null ? "—" : nfmt(value)}
        </span>
      </div>
      <div style={{ fontSize: 12, color: "var(--admin-ink-3)", minHeight: 16 }}>{trendLabel}</div>
    </div>
  );
};

/* ───────────────────────── 오늘 지표 ───────────────────────── */

interface TodayTile {
  key: keyof TodayStats;
  label: string;
  note?: string;
  format?: (n: number) => string;
  sub?: (t: TodayStats) => string;
}

const TODAY_TILES: TodayTile[] = [
  { key: "newUsers", label: "신규 가입" },
  { key: "activeUsers", label: "활동 유저", note: "추정" },
  { key: "reels", label: "릴스 업로드" },
  { key: "challengeReels", label: "챌린지 릴스" },
  { key: "reelViews", label: "릴스 조회수" },
  { key: "reelViewers", label: "릴스 시청자" },
  { key: "posts", label: "게시글" },
  { key: "comments", label: "댓글" },
  { key: "applications", label: "오디션 지원" },
  { key: "chatMessages", label: "채팅 메시지" },
  {
    key: "paidPurchases",
    label: "결제 건수",
    sub: (t) => (t.unpricedPurchases > 0 ? `가격 미설정 ${nfmt(t.unpricedPurchases)}건` : ""),
  },
  { key: "revenueUsd", label: "추정 매출", format: usd },
  { key: "ongoingAuditions", label: "진행중 오디션" },
  { key: "ongoingChallenges", label: "진행중 챌린지" },
];

/** 지표 타일 하나 (오늘 지표·구간 지표 공용). 부가 줄은 비어 있어도 자리를 유지한다. */
const StatTile: React.FC<{ label: string; note?: string; text: string; sub: string; dim?: boolean }> = ({
  label,
  note,
  text,
  sub,
  dim,
}) => (
  <div
    style={{
      containerType: "size",
      background: "var(--admin-bg)",
      border: "1px solid var(--admin-border)",
      borderRadius: 10,
      padding: "10px 12px",
      display: "flex",
      flexDirection: "column",
      gap: 4,
      minWidth: 0,
      minHeight: 0,
      opacity: dim ? 0.5 : 1,
      transition: "opacity .15s",
    }}
  >
    <span
      style={{
        fontSize: 12,
        color: "var(--admin-ink-2)",
        fontWeight: 500,
        overflow: "hidden",
        textOverflow: "ellipsis",
        whiteSpace: "nowrap",
      }}
    >
      {label}
      {note && (
        <span style={{ fontSize: 10, color: "var(--admin-ink-3)", marginLeft: 4 }}>({note})</span>
      )}
    </span>
    <span
      style={{
        flex: 1,
        display: "flex",
        alignItems: "center",
        fontSize: "clamp(18px, min(30cqh, 17cqw), 48px)",
        fontWeight: 700,
        letterSpacing: -0.5,
        lineHeight: 1,
        fontVariantNumeric: "tabular-nums",
        color: text === "—" ? "var(--admin-ink-3)" : "var(--admin-ink)",
        minHeight: 0,
      }}
    >
      {text}
    </span>
    <span
      title={sub}
      style={{
        fontSize: 10.5,
        color: "var(--admin-warn)",
        height: 13,
        lineHeight: "13px",
        overflow: "hidden",
        textOverflow: "ellipsis",
        whiteSpace: "nowrap",
      }}
    >
      {sub}
    </span>
  </div>
);

/* ───────────────────────── 지표 (오늘 / 구간) ───────────────────────── */

/** KST 기준 오늘 yyyy-MM-dd */
function kstToday(): string {
  return new Date(Date.now() + 9 * 3600 * 1000).toISOString().slice(0, 10);
}

/** yyyy-MM-dd 에 n일 더하기 (UTC 산술이라 시간대 영향 없음) */
function addDays(iso: string, n: number): string {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

type RangePreset = "today" | "7d" | "30d" | "90d" | "thisMonth" | "lastMonth";

const RANGE_PRESETS: { key: RangePreset; label: string }[] = [
  { key: "today", label: "오늘" },
  { key: "7d", label: "7일" },
  { key: "30d", label: "30일" },
  { key: "90d", label: "90일" },
  { key: "thisMonth", label: "이번 달" },
  { key: "lastMonth", label: "지난 달" },
];

function presetRange(p: RangePreset): { from: string; to: string } {
  const today = kstToday();
  switch (p) {
    case "today":
      return { from: today, to: today };
    case "7d":
      return { from: addDays(today, -6), to: today };
    case "30d":
      return { from: addDays(today, -29), to: today };
    case "90d":
      return { from: addDays(today, -89), to: today };
    case "thisMonth":
      return { from: `${today.slice(0, 7)}-01`, to: today };
    case "lastMonth": {
      const firstThis = `${today.slice(0, 7)}-01`;
      const lastPrev = addDays(firstThis, -1);
      return { from: `${lastPrev.slice(0, 7)}-01`, to: lastPrev };
    }
  }
}

const RANGE_MAX_DAYS = 366;

interface RangeTile {
  key: keyof RangeStats;
  label: string;
  note?: string;
  format?: (n: number) => string;
  sub?: (r: RangeStats) => string;
}

const RANGE_TILES: RangeTile[] = [
  { key: "newUsers", label: "신규 가입" },
  { key: "activeUsers", label: "활동 유저", note: "중복 제외" },
  { key: "reels", label: "릴스 업로드" },
  { key: "challengeReels", label: "챌린지 릴스" },
  { key: "reelViews", label: "릴스 조회수" },
  { key: "reelViewers", label: "릴스 시청자", note: "중복 제외" },
  { key: "posts", label: "게시글" },
  { key: "comments", label: "댓글" },
  { key: "applications", label: "오디션 지원" },
  { key: "chatMessages", label: "채팅 메시지" },
  {
    key: "paidPurchases",
    label: "결제 건수",
    sub: (r) => `iOS ${nfmt(r.iosPurchases)} · Android ${nfmt(r.androidPurchases)}`,
  },
  {
    key: "revenueUsd",
    label: "총매출",
    format: usd,
    sub: (r) => (r.unpricedPurchases > 0 ? `가격 미설정 ${nfmt(r.unpricedPurchases)}건 제외` : ""),
  },
];

/** 진행중 항목은 기간과 무관한 "지금" 값이라 구간 보기에서도 오늘 지표 값을 그대로 쓴다. */
const ONGOING_TILES: TodayTile[] = TODAY_TILES.filter(
  (t) => t.key === "ongoingAuditions" || t.key === "ongoingChallenges",
);

/**
 * 지표 카드. 기본은 오늘(KST 0시~지금), 기간 필터를 고르면 그 구간 합계로 바뀐다. 서버 부하를 줄이려고
 *  - "오늘"은 대시보드가 이미 받은 today 값을 쓰고(추가 요청 없음),
 *  - 구간은 날짜를 바꿀 때마다가 아니라 프리셋 클릭·[조회] 때만 요청하며,
 *  - 서버가 결과를 캐시(오늘 포함 60초, 과거 구간 1시간)한다.
 */
const MetricsCard: React.FC<{ today: TodayStats | null; todayLoading: boolean }> = ({ today: todayData, todayLoading }) => {
  const isMobile = useIsMobile();
  const [preset, setPreset] = useState<RangePreset | null>("today");
  const [from, setFrom] = useState(() => presetRange("today").from);
  const [to, setTo] = useState(() => presetRange("today").to);
  /** true = 오늘 지표 표시, false = 구간(data) 표시 */
  const [showToday, setShowToday] = useState(true);
  const [data, setData] = useState<RangeStats | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const reqId = useRef(0);

  const load = useCallback(async (f: string, t: string) => {
    const id = ++reqId.current;
    setLoading(true);
    setError("");
    const res = await fetchRangeStats(f, t);
    if (id !== reqId.current) return; // 더 최근 요청이 있으면 무시
    setLoading(false);
    if (res) setData(res);
    else setError("지표를 불러오지 못했어요");
  }, []);

  const today = kstToday();
  const invalid =
    !from || !to
      ? "날짜를 선택하세요"
      : from > to
      ? "시작일이 종료일보다 늦어요"
      : (new Date(`${to}T00:00:00Z`).getTime() - new Date(`${from}T00:00:00Z`).getTime()) / 86400000 + 1 >
        RANGE_MAX_DAYS
      ? `최대 ${RANGE_MAX_DAYS}일까지 조회할 수 있어요`
      : "";

  const applyPreset = (p: RangePreset) => {
    const r = presetRange(p);
    setPreset(p);
    setFrom(r.from);
    setTo(r.to);
    if (p === "today") {
      reqId.current++; // 진행 중인 구간 요청 결과는 버린다
      setLoading(false);
      setError("");
      setShowToday(true);
      return;
    }
    setShowToday(false);
    load(r.from, r.to);
  };

  const dateInput: React.CSSProperties = {
    height: 30,
    padding: "0 8px",
    borderRadius: 8,
    border: "1px solid var(--admin-border)",
    background: "var(--admin-card)",
    color: "var(--admin-ink)",
    fontSize: isMobile ? 16 : 12.5,
    fontVariantNumeric: "tabular-nums",
    minWidth: 0,
  };

  const sub = showToday
    ? todayData
      ? `${todayData.date} (KST) 0시부터 지금까지`
      : todayLoading
      ? "불러오는 중…"
      : "지표를 불러오지 못했어요 — 값은 — 로 표시됩니다"
    : error
    ? error
    : invalid
    ? invalid
    : data
    ? `${data.from} ~ ${data.to} (KST) · ${nfmt(data.days)}일 합계`
    : "불러오는 중…";

  return (
    <div style={{ ...cardFill, padding: 20 }}>
      <CardHeader
        title={showToday ? "오늘 지표" : "구간 지표"}
        sub={sub}
        right={
          <div style={{ display: "flex", flexWrap: "wrap", gap: 8, alignItems: "center", justifyContent: "flex-end" }}>
            <div
              role="tablist"
              style={{
                display: "inline-flex",
                flexWrap: "wrap",
                padding: 3,
                borderRadius: 10,
                background: "var(--admin-bg)",
                border: "1px solid var(--admin-border)",
              }}
            >
              {RANGE_PRESETS.map((p) => {
                const on = preset === p.key;
                return (
                  <button
                    key={p.key}
                    role="tab"
                    aria-selected={on}
                    onClick={() => applyPreset(p.key)}
                    style={{
                      height: 26,
                      padding: "0 10px",
                      borderRadius: 8,
                      fontSize: 12,
                      fontWeight: 600,
                      background: on ? "var(--admin-card)" : "transparent",
                      color: on ? "var(--admin-ink)" : "var(--admin-ink-3)",
                      boxShadow: on ? "0 1px 2px rgba(0,0,0,.06)" : "none",
                      cursor: "pointer",
                    }}
                  >
                    {p.label}
                  </button>
                );
              })}
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
              <input
                type="date"
                aria-label="시작일"
                value={from}
                max={today}
                onChange={(e) => {
                  setFrom(e.target.value);
                  setPreset(null);
                }}
                style={dateInput}
              />
              <span style={{ fontSize: 12, color: "var(--admin-ink-3)" }}>~</span>
              <input
                type="date"
                aria-label="종료일"
                value={to}
                max={today}
                onChange={(e) => {
                  setTo(e.target.value);
                  setPreset(null);
                }}
                style={dateInput}
              />
              <button
                onClick={() => {
                  setShowToday(false);
                  load(from, to);
                }}
                disabled={!!invalid || loading}
                style={{
                  ...btnPrimary,
                  height: 30,
                  padding: "0 12px",
                  fontSize: 12.5,
                  opacity: invalid || loading ? 0.5 : 1,
                  cursor: invalid || loading ? "default" : "pointer",
                }}
              >
                조회
              </button>
            </div>
          </div>
        }
      />
      <div
        style={{
          flex: 1,
          minHeight: 0,
          overflowY: "auto",
          display: "grid",
          gridTemplateColumns: "repeat(auto-fill, minmax(128px, 1fr))",
          gridAutoRows: "minmax(80px, 1fr)",
          gap: 10,
        }}
      >
        {showToday
          ? TODAY_TILES.map((tile) => {
              const raw = todayData ? (todayData[tile.key] as number) : null;
              const text = raw == null || typeof raw !== "number" ? "—" : (tile.format ?? nfmt)(raw);
              const tileSub = todayData && tile.sub ? tile.sub(todayData) : "";
              return <StatTile key={tile.key} label={tile.label} note={tile.note} text={text} sub={tileSub} />;
            })
          : [
              ...RANGE_TILES.map((tile) => {
                const raw = data ? (data[tile.key] as number) : null;
                const text = raw == null || typeof raw !== "number" ? "—" : (tile.format ?? nfmt)(raw);
                const tileSub = data && tile.sub ? tile.sub(data) : "";
                return (
                  <StatTile key={tile.key} label={tile.label} note={tile.note} text={text} sub={tileSub} dim={loading} />
                );
              }),
              ...ONGOING_TILES.map((tile) => {
                const raw = todayData ? (todayData[tile.key] as number) : null;
                const text = raw == null ? "—" : nfmt(raw);
                return <StatTile key={tile.key} label={tile.label} note="현재" text={text} sub="" />;
              }),
            ]}
      </div>
    </div>
  );
};

/* ───────────────────────── 이번 달 AWS 비용 ───────────────────────── */

/**
 * 이번 달 AWS 사용액 (AWS Budgets 실제 사용액). 서버가 하루 한 번만 AWS 를 조회해 캐시하므로
 * 대시보드를 자주 열어도 AWS 호출·비용이 늘지 않는다.
 */
const AwsCostCard: React.FC<{ onGo: () => void }> = ({ onGo }) => {
  const [data, setData] = useState<BudgetAlertSetting | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let alive = true;
    getBudgetSetting()
      .then((r) => alive && setData(r))
      .catch(() => alive && setFailed(true));
    return () => {
      alive = false;
    };
  }, []);

  const spend = data?.actualSpendUsd ?? null;
  const limit = data?.limitUsd ?? null;
  const pct = spend != null && limit ? Math.min(100, (spend / limit) * 100) : 0;
  const bar = pct >= 100 ? "var(--admin-red)" : pct >= 80 ? "var(--admin-warn)" : "var(--admin-blue)";
  const period = data?.configured ? budgetSpendPeriod(data) : null;
  const sub =
    data && data.configured
      ? period && !period.isCurrentMonth
        ? `${period.nextMonthLabel} 금액은 AWS 집계 후 표시돼요 (보통 하루 안) · 한도 ${usd(limit ?? 0)}`
        : `${period ? `청구기간 ${period.range} · ${period.updatedKst} 집계 · ` : ""}한도 ${usd(limit ?? 0)}`
      : failed
      ? "불러오지 못했어요"
      : data
      ? "AWS 예산이 설정되지 않았어요"
      : "불러오는 중…";

  return (
    <div style={{ ...cardFill, padding: 18, gap: 8, containerType: "size" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
        <span style={{ fontSize: 13, color: "var(--admin-ink-2)", fontWeight: 500 }}>
          {period ? `${period.monthLabel} AWS 비용` : data?.configured ? "AWS 비용 (최근 집계)" : "이번 달 AWS 비용"}
          {period && !period.isCurrentMonth && (
            <span style={{ fontSize: 11, color: "var(--admin-warn)", marginLeft: 6 }}>{period.monthLabel} 최종</span>
          )}
        </span>
        <button
          onClick={onGo}
          style={{ fontSize: 12, color: "var(--admin-blue)", fontWeight: 600, background: "transparent", cursor: "pointer" }}
        >
          비용 관리
        </button>
      </div>
      <div style={{ flex: 1, minHeight: 0, display: "flex", alignItems: "center" }}>
        <span
          style={{
            fontSize: "clamp(22px, min(26cqh, 14cqw), 56px)",
            fontWeight: 700,
            letterSpacing: -0.8,
            lineHeight: 1,
            fontVariantNumeric: "tabular-nums",
            color: spend == null ? "var(--admin-ink-3)" : "var(--admin-ink)",
          }}
        >
          {spend == null ? "—" : usd(spend)}
        </span>
      </div>
      <div style={{ height: 6, borderRadius: 3, background: "var(--admin-bg)", overflow: "hidden", flexShrink: 0 }}>
        <div style={{ width: `${pct}%`, height: "100%", background: bar, borderRadius: 3 }} />
      </div>
      <div
        className="zg-aws-sub"
        title={sub}
        style={{
          fontSize: 12,
          color: "var(--admin-ink-3)",
          height: 16,
          overflow: "hidden",
          textOverflow: "ellipsis",
          whiteSpace: "nowrap",
          flexShrink: 0,
        }}
      >
        {sub}
      </div>
    </div>
  );
};

/* ───────────────────────── 매출 차트 ───────────────────────── */

type RevenueTab = "daily" | "monthly";

interface RevenuePoint {
  label: string;
  full: string;
  revenueUsd: number;
  purchases: number;
  unpricedPurchases: number;
  ios?: number;
  android?: number;
  unknown?: number;
}

const RevenueTooltip: React.FC<{ active?: boolean; payload?: { payload: RevenuePoint }[] }> = ({
  active,
  payload,
}) => {
  if (!active || !payload?.length) return null;
  const p = payload[0].payload;
  return (
    <div
      style={{
        background: "var(--admin-ink)",
        color: "var(--admin-card)",
        padding: "8px 10px",
        borderRadius: 8,
        fontSize: 11,
        lineHeight: 1.6,
        minWidth: 150,
      }}
    >
      <div style={{ opacity: 0.65, marginBottom: 2 }}>{p.full}</div>
      <div style={{ display: "flex", justifyContent: "space-between", gap: 12 }}>
        <span>추정 매출</span>
        <strong style={{ fontVariantNumeric: "tabular-nums" }}>{usd(p.revenueUsd)}</strong>
      </div>
      <div style={{ display: "flex", justifyContent: "space-between", gap: 12 }}>
        <span>결제 건수</span>
        <strong style={{ fontVariantNumeric: "tabular-nums" }}>{nfmt(p.purchases)}건</strong>
      </div>
      {p.ios != null && (
        <div style={{ opacity: 0.75 }}>
          iOS {nfmt(p.ios)} · Android {nfmt(p.android ?? 0)}
          {(p.unknown ?? 0) > 0 ? ` · 미상 ${nfmt(p.unknown ?? 0)}` : ""}
        </div>
      )}
      {p.unpricedPurchases > 0 && (
        <div style={{ opacity: 0.75 }}>가격 미설정 {nfmt(p.unpricedPurchases)}건 (매출 제외)</div>
      )}
    </div>
  );
};

/** 매출 기간 필터 — 기본 30일은 대시보드가 이미 받은 값을 쓰고, 나머지만 서버에 요청 */
const REVENUE_PRESETS = RANGE_PRESETS.filter((p) => p.key !== "today");

const RevenueCard: React.FC<{
  daily: DailyRevenue[] | null;
  monthly: MonthlyRevenue[] | null;
  loading: boolean;
}> = ({ daily: defaultDaily, monthly, loading: defaultLoading }) => {
  const [tab, setTab] = useState<RevenueTab>("daily");
  const tokens = useAdminTokens();
  const isMobile = useIsMobile();
  const [preset, setPreset] = useState<RangePreset | null>("30d");
  const [from, setFrom] = useState(() => presetRange("30d").from);
  const [to, setTo] = useState(() => presetRange("30d").to);
  /** null = 기본(최근 30일, 부모가 받은 값) */
  const [rangeDaily, setRangeDaily] = useState<DailyRevenue[] | null>(null);
  const [rangeLoading, setRangeLoading] = useState(false);
  const [rangeError, setRangeError] = useState("");
  const reqId = useRef(0);

  const daily = rangeDaily ?? defaultDaily;
  const loading = rangeLoading || (rangeDaily == null && defaultLoading);

  const loadRange = useCallback(async (f: string, t: string, isDefault: boolean) => {
    const id = ++reqId.current;
    setRangeError("");
    if (isDefault) {
      setRangeDaily(null);
      setRangeLoading(false);
      return;
    }
    setRangeLoading(true);
    const res = await fetchDailyRevenue(f, t);
    if (id !== reqId.current) return;
    setRangeLoading(false);
    if (res) setRangeDaily(res);
    else setRangeError("매출을 불러오지 못했어요");
  }, []);

  const applyPreset = (p: RangePreset) => {
    const r = presetRange(p);
    setPreset(p);
    setFrom(r.from);
    setTo(r.to);
    loadRange(r.from, r.to, p === "30d");
  };

  const todayIso = kstToday();
  const rangeInvalid =
    !from || !to
      ? "날짜를 선택하세요"
      : from > to
      ? "시작일이 종료일보다 늦어요"
      : (new Date(`${to}T00:00:00Z`).getTime() - new Date(`${from}T00:00:00Z`).getTime()) / 86400000 + 1 >
        RANGE_MAX_DAYS
      ? `최대 ${RANGE_MAX_DAYS}일까지 조회할 수 있어요`
      : "";
  const rangeLabel = preset ? REVENUE_PRESETS.find((p) => p.key === preset)?.label ?? "" : "";
  const summaryPrefix =
    preset === "thisMonth" || preset === "lastMonth"
      ? rangeLabel
      : preset
      ? `최근 ${rangeLabel}`
      : "선택 기간";

  const points: RevenuePoint[] | null = useMemo(() => {
    if (tab === "daily") {
      if (!daily) return null;
      return daily.map((d) => ({
        label: d.date.slice(5),
        full: d.date,
        revenueUsd: d.revenueUsd,
        purchases: d.purchases,
        unpricedPurchases: d.unpricedPurchases,
        ios: d.iosPurchases,
        android: d.androidPurchases,
        unknown: d.unknownPlatformPurchases,
      }));
    }
    if (!monthly) return null;
    return monthly.map((m) => ({
      label: m.month.slice(2).replace("-", "."),
      full: m.month,
      revenueUsd: m.revenueUsd,
      purchases: m.purchases,
      unpricedPurchases: m.unpricedPurchases,
    }));
  }, [tab, daily, monthly]);

  // 요약 = 선택한 기간(일별 차트에 보이는 범위) 합계. 탭과 무관.
  const thisMonth = useMemo(() => {
    if (!daily) return null;
    return daily.reduce(
      (acc, d) => ({
        revenue: acc.revenue + d.revenueUsd,
        purchases: acc.purchases + d.purchases,
        unpriced: acc.unpriced + d.unpricedPurchases,
      }),
      { revenue: 0, purchases: 0, unpriced: 0 },
    );
  }, [daily]);

  const hasData = !!points && points.length > 0;

  const summaryNum: React.CSSProperties = {
    fontSize: "clamp(18px, 3.2cqw, 30px)",
    fontWeight: 700,
    letterSpacing: -0.5,
    lineHeight: 1.1,
    fontVariantNumeric: "tabular-nums",
  };

  return (
    <div style={{ ...cardFill, padding: 20, containerType: "inline-size" }}>
      <CardHeader
        title="매출"
        sub="추정 매출 (스토어 가격 × 결제 건수, 수수료·환불 미반영) · USD"
        right={
          <div
            role="tablist"
            style={{
              display: "inline-flex",
              padding: 3,
              borderRadius: 10,
              background: "var(--admin-bg)",
              border: "1px solid var(--admin-border)",
              flexShrink: 0,
            }}
          >
            {(
              [
                { key: "daily", label: "일별" },
                { key: "monthly", label: "월별" },
              ] as const
            ).map((t) => {
              const on = tab === t.key;
              return (
                <button
                  key={t.key}
                  role="tab"
                  aria-selected={on}
                  onClick={() => setTab(t.key)}
                  style={{
                    height: 28,
                    padding: "0 14px",
                    borderRadius: 8,
                    fontSize: 12.5,
                    fontWeight: 600,
                    background: on ? "var(--admin-card)" : "transparent",
                    color: on ? "var(--admin-ink)" : "var(--admin-ink-3)",
                    boxShadow: on ? "0 1px 2px rgba(0,0,0,.06)" : "none",
                    cursor: "pointer",
                  }}
                >
                  {t.label}
                </button>
              );
            })}
          </div>
        }
      />

      {/* 기간 필터 (일별 차트 + 요약에 적용). 월별 탭에선 자리만 유지 */}
      <div
        style={{
          display: "flex",
          flexWrap: "wrap",
          alignItems: "center",
          gap: 8,
          marginBottom: 12,
          flexShrink: 0,
          visibility: tab === "daily" ? "visible" : "hidden",
        }}
      >
        <div
          role="tablist"
          style={{
            display: "inline-flex",
            flexWrap: "wrap",
            padding: 3,
            borderRadius: 10,
            background: "var(--admin-bg)",
            border: "1px solid var(--admin-border)",
          }}
        >
          {REVENUE_PRESETS.map((p) => {
            const on = preset === p.key;
            return (
              <button
                key={p.key}
                role="tab"
                aria-selected={on}
                onClick={() => applyPreset(p.key)}
                style={{
                  height: 26,
                  padding: "0 10px",
                  borderRadius: 8,
                  fontSize: 12,
                  fontWeight: 600,
                  background: on ? "var(--admin-card)" : "transparent",
                  color: on ? "var(--admin-ink)" : "var(--admin-ink-3)",
                  boxShadow: on ? "0 1px 2px rgba(0,0,0,.06)" : "none",
                  cursor: "pointer",
                }}
              >
                {p.label}
              </button>
            );
          })}
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
          {(["from", "to"] as const).map((k, i) => (
            <React.Fragment key={k}>
              {i === 1 && <span style={{ fontSize: 12, color: "var(--admin-ink-3)" }}>~</span>}
              <input
                type="date"
                aria-label={k === "from" ? "매출 시작일" : "매출 종료일"}
                value={k === "from" ? from : to}
                max={todayIso}
                onChange={(e) => {
                  (k === "from" ? setFrom : setTo)(e.target.value);
                  setPreset(null);
                }}
                style={{
                  height: 30,
                  padding: "0 8px",
                  borderRadius: 8,
                  border: "1px solid var(--admin-border)",
                  background: "var(--admin-card)",
                  color: "var(--admin-ink)",
                  fontSize: isMobile ? 16 : 12.5,
                  fontVariantNumeric: "tabular-nums",
                  minWidth: 0,
                }}
              />
            </React.Fragment>
          ))}
          <button
            onClick={() => loadRange(from, to, false)}
            disabled={!!rangeInvalid || rangeLoading}
            style={{
              ...btnPrimary,
              height: 30,
              padding: "0 12px",
              fontSize: 12.5,
              opacity: rangeInvalid || rangeLoading ? 0.5 : 1,
              cursor: rangeInvalid || rangeLoading ? "default" : "pointer",
            }}
          >
            조회
          </button>
        </div>
        <span
          title={rangeError || rangeInvalid}
          style={{
            fontSize: 11.5,
            color: "var(--admin-warn)",
            minWidth: 0,
            overflow: "hidden",
            textOverflow: "ellipsis",
            whiteSpace: "nowrap",
          }}
        >
          {rangeError || (preset ? "" : rangeInvalid)}
        </span>
      </div>

      <div style={{ display: "flex", gap: 24, flexWrap: "wrap", marginBottom: 12, flexShrink: 0 }}>
        <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
          <span style={{ fontSize: 12, color: "var(--admin-ink-2)" }}>{summaryPrefix} 총매출</span>
          <span style={{ ...summaryNum, color: thisMonth ? "var(--admin-ink)" : "var(--admin-ink-3)" }}>
            {thisMonth ? usd(thisMonth.revenue) : "—"}
          </span>
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
          <span style={{ fontSize: 12, color: "var(--admin-ink-2)" }}>{summaryPrefix} 결제 건수</span>
          <span style={{ ...summaryNum, color: thisMonth ? "var(--admin-ink)" : "var(--admin-ink-3)" }}>
            {thisMonth ? `${nfmt(thisMonth.purchases)}건` : "—"}
          </span>
        </div>
        <div style={{ display: "flex", alignItems: "flex-end", minWidth: 0, flex: "1 1 140px" }}>
          <span
            title={thisMonth && thisMonth.unpriced > 0 ? `가격 미설정 결제 ${thisMonth.unpriced}건은 매출에서 빠졌어요` : ""}
            style={{
              fontSize: 11.5,
              color: "var(--admin-warn)",
              height: 16,
              overflow: "hidden",
              textOverflow: "ellipsis",
              whiteSpace: "nowrap",
            }}
          >
            {thisMonth && thisMonth.unpriced > 0 ? `가격 미설정 ${nfmt(thisMonth.unpriced)}건 제외` : ""}
          </span>
        </div>
      </div>

      {/* 차트 영역: 카드 남은 높이를 그대로 차지 → 탭 전환·로딩·빈 상태에도 크기 고정 */}
      <div style={{ flex: 1, minHeight: 0, position: "relative" }}>
        {hasData && tokens.blue ? (
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={points!} margin={{ top: 6, right: 4, left: -8, bottom: 0 }}>
              <CartesianGrid vertical={false} stroke={tokens.border} strokeDasharray="3 4" />
              <XAxis
                dataKey="label"
                tick={{ fontSize: 10, fill: tokens.ink3 }}
                tickLine={false}
                axisLine={{ stroke: tokens.border }}
                interval="preserveStartEnd"
                minTickGap={12}
              />
              <YAxis
                tick={{ fontSize: 10, fill: tokens.ink3 }}
                tickLine={false}
                axisLine={false}
                width={52}
                tickFormatter={(v: number) => `$${v.toLocaleString("en-US", { maximumFractionDigits: 0 })}`}
              />
              <Tooltip
                content={<RevenueTooltip />}
                cursor={{ fill: tokens.border, opacity: 0.5 }}
              />
              <Bar dataKey="revenueUsd" fill={tokens.blue} radius={[4, 4, 0, 0]} maxBarSize={36} />
            </BarChart>
          </ResponsiveContainer>
        ) : (
          <div
            style={{
              position: "absolute",
              inset: 0,
              display: "grid",
              placeItems: "center",
              fontSize: 13,
              color: "var(--admin-ink-3)",
            }}
          >
            {loading ? "불러오는 중…" : points ? "표시할 매출이 없어요." : "매출 데이터를 불러오지 못했어요 (—)"}
          </div>
        )}
      </div>
    </div>
  );
};

/* ───────────────────────── 처리 대기 ───────────────────────── */

const PendingCard: React.FC<{
  items: { label: string; desc: string; icon: string; tint: string; count: number; path: string }[];
  onGo: (path: string) => void;
}> = ({ items, onGo }) => (
  <div style={{ ...cardFill, padding: 20 }}>
    <CardHeader title="처리 대기" sub="응답·승인이 필요한 항목" />
    <div style={{ flex: 1, minHeight: 0, overflowY: "auto", display: "flex", flexDirection: "column", gap: 8 }}>
      {items.map((it) => (
        <button
          key={it.path}
          onClick={() => onGo(it.path)}
          style={{
            display: "flex",
            alignItems: "center",
            gap: 12,
            height: 60,
            flexShrink: 0,
            padding: "0 12px",
            borderRadius: 10,
            border: "1px solid var(--admin-border)",
            background: "var(--admin-card)",
            textAlign: "left",
            cursor: "pointer",
          }}
        >
          <span
            style={{
              width: 36,
              height: 36,
              borderRadius: 10,
              background: it.tint,
              display: "grid",
              placeItems: "center",
              flexShrink: 0,
            }}
          >
            <AdminIcon name={it.icon} size={18} />
          </span>
          <span style={{ display: "flex", flexDirection: "column", gap: 2, minWidth: 0, flex: 1 }}>
            <span style={{ fontSize: 13.5, fontWeight: 600 }}>{it.label}</span>
            <span
              style={{
                fontSize: 11.5,
                color: "var(--admin-ink-3)",
                overflow: "hidden",
                textOverflow: "ellipsis",
                whiteSpace: "nowrap",
              }}
            >
              {it.desc}
            </span>
          </span>
          <span
            style={{
              minWidth: 32,
              height: 24,
              padding: "0 8px",
              borderRadius: 999,
              display: "grid",
              placeItems: "center",
              fontSize: 12,
              fontWeight: 700,
              fontVariantNumeric: "tabular-nums",
              background: it.count > 0 ? "var(--admin-red-tint)" : "var(--admin-bg)",
              color: it.count > 0 ? "var(--admin-red-ink)" : "var(--admin-ink-3)",
              flexShrink: 0,
            }}
          >
            {it.count > 99 ? "99+" : it.count}
          </span>
        </button>
      ))}
    </div>
  </div>
);

/* ───────────────────────── 유저 증가 차트 ───────────────────────── */

const GrowthChart: React.FC<{ series: PlatformStats[] }> = ({ series }) => {
  const [wrapRef, size] = useElementSize<HTMLDivElement>();
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);
  const W = Math.max(200, size.width);
  const H = Math.max(120, size.height);
  const P = 36;

  const empty = series.length < 2;
  const totals = series.map((s) => s.totalUsers);
  const dailies = series.map((s, i) => (i === 0 ? 0 : Math.max(0, s.totalUsers - series[i - 1].totalUsers)));
  const maxTotal = empty ? 1 : Math.max(...totals);
  const minTotal = empty ? 0 : Math.min(...totals);
  const maxDaily = Math.max(1, ...dailies);

  const x = (i: number) => P + (i / Math.max(1, series.length - 1)) * (W - P - P);
  const yT = (v: number) => H - P - ((v - minTotal) / Math.max(1, maxTotal - minTotal)) * (H - P - P);
  const yD = (v: number) => H - P - (v / maxDaily) * (H - P - P);

  const handleMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const wrap = wrapRef.current;
    if (!wrap || empty) return;
    const rect = wrap.getBoundingClientRect();
    const relX = ((e.clientX - rect.left) / rect.width) * W;
    let idx = Math.round(((relX - P) / (W - P - P)) * (series.length - 1));
    if (idx < 0) idx = 0;
    if (idx > series.length - 1) idx = series.length - 1;
    if (idx !== hoverIdx) setHoverIdx(idx);
  };

  return (
    <div
      ref={wrapRef}
      style={{ position: "relative", width: "100%", height: "100%" }}
      onMouseMove={handleMove}
      onMouseLeave={() => setHoverIdx(null)}
    >
      {empty || size.width === 0 ? (
        <div
          style={{
            position: "absolute",
            inset: 0,
            display: "grid",
            placeItems: "center",
            color: "var(--admin-ink-3)",
            fontSize: 13,
          }}
        >
          {empty ? "표시할 데이터가 부족합니다." : ""}
        </div>
      ) : (
        (() => {
          const pathTotal = totals.map((v, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${yT(v).toFixed(1)}`).join(" ");
          const pathDaily = dailies.map((v, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${yD(v).toFixed(1)}`).join(" ");
          const fillTotal = `${pathTotal} L${x(series.length - 1).toFixed(1)},${H - P} L${x(0).toFixed(1)},${H - P} Z`;
          const tickIdx = [
            0,
            Math.floor(series.length / 4),
            Math.floor(series.length / 2),
            Math.floor((3 * series.length) / 4),
            series.length - 1,
          ];
          const hovered = hoverIdx != null ? series[hoverIdx] : null;
          const hoveredDaily = hoverIdx != null ? dailies[hoverIdx] : 0;
          const hx = hoverIdx != null ? x(hoverIdx) : 0;
          const tooltipLeftPct = hoverIdx != null ? (hx / W) * 100 : 0;
          const placeRight = tooltipLeftPct < 55;
          return (
            <>
              <svg viewBox={`0 0 ${W} ${H}`} width="100%" height="100%" style={{ display: "block" }}>
                <defs>
                  <linearGradient id="zg-growth" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" style={{ stopColor: "var(--admin-blue)", stopOpacity: 0.18 }} />
                    <stop offset="100%" style={{ stopColor: "var(--admin-blue)", stopOpacity: 0 }} />
                  </linearGradient>
                </defs>
                {[0, 0.25, 0.5, 0.75, 1].map((f, i) => (
                  <line
                    key={i}
                    x1={P}
                    x2={W - P}
                    y1={P + f * (H - P - P)}
                    y2={P + f * (H - P - P)}
                    style={{ stroke: "var(--admin-border)" }}
                    strokeDasharray="3 4"
                  />
                ))}
                {[0, 0.25, 0.5, 0.75, 1].map((f, i) => {
                  const v = Math.round(maxTotal - f * (maxTotal - minTotal));
                  return (
                    <text key={i} x={4} y={P + f * (H - P - P) + 4} fontSize="10" style={{ fill: "var(--admin-ink-3)" }}>
                      {nfmt(v)}
                    </text>
                  );
                })}
                <path d={fillTotal} fill="url(#zg-growth)" />
                <path d={pathTotal} fill="none" style={{ stroke: "var(--admin-blue)" }} strokeWidth={2} strokeLinejoin="round" />
                <path
                  d={pathDaily}
                  fill="none"
                  style={{ stroke: "var(--admin-good)" }}
                  strokeWidth={1.8}
                  strokeLinejoin="round"
                  opacity={0.9}
                />
                {tickIdx.map((idx, n) => {
                  const date = series[idx]?.statDate ?? "";
                  const label = date ? date.slice(5) : `Day ${idx + 1}`;
                  return (
                    <text
                      key={n}
                      x={x(idx)}
                      y={H - 10}
                      fontSize="10"
                      style={{ fill: "var(--admin-ink-3)" }}
                      textAnchor="middle"
                    >
                      {label}
                    </text>
                  );
                })}
                {hovered && (
                  <>
                    <line
                      x1={hx}
                      x2={hx}
                      y1={P}
                      y2={H - P}
                      style={{ stroke: "var(--admin-ink)" }}
                      strokeOpacity={0.15}
                      strokeDasharray="2 3"
                    />
                    <circle
                      cx={hx}
                      cy={yT(hovered.totalUsers)}
                      r={4}
                      style={{ fill: "var(--admin-card)", stroke: "var(--admin-blue)" }}
                      strokeWidth={2}
                    />
                    <circle
                      cx={hx}
                      cy={yD(hoveredDaily)}
                      r={4}
                      style={{ fill: "var(--admin-card)", stroke: "var(--admin-good)" }}
                      strokeWidth={2}
                    />
                  </>
                )}
              </svg>
              {hovered && (
                <div
                  style={
                    {
                      position: "absolute",
                      top: 8,
                      [placeRight ? "left" : "right"]: `${placeRight ? tooltipLeftPct + 1 : 100 - tooltipLeftPct + 1}%`,
                      background: "var(--admin-ink)",
                      color: "var(--admin-card)",
                      padding: "8px 10px",
                      borderRadius: 8,
                      fontSize: 11,
                      pointerEvents: "none",
                      minWidth: 140,
                      boxShadow: "0 4px 12px rgba(0,0,0,.18)",
                      lineHeight: 1.5,
                    } as React.CSSProperties
                  }
                >
                  <div style={{ opacity: 0.65, marginBottom: 4 }}>{hovered.statDate}</div>
                  <div style={{ display: "flex", justifyContent: "space-between", gap: 12 }}>
                    <span style={{ display: "inline-flex", alignItems: "center", gap: 4 }}>
                      <span style={{ width: 6, height: 6, borderRadius: "50%", background: "var(--admin-blue)" }} />
                      누적
                    </span>
                    <strong style={{ fontVariantNumeric: "tabular-nums" }}>{nfmt(hovered.totalUsers)}명</strong>
                  </div>
                  <div style={{ display: "flex", justifyContent: "space-between", gap: 12, marginTop: 2 }}>
                    <span style={{ display: "inline-flex", alignItems: "center", gap: 4 }}>
                      <span style={{ width: 6, height: 6, borderRadius: "50%", background: "var(--admin-good)" }} />
                      일별 신규
                    </span>
                    <strong style={{ fontVariantNumeric: "tabular-nums" }}>+{nfmt(hoveredDaily)}</strong>
                  </div>
                </div>
              )}
            </>
          );
        })()
      )}
    </div>
  );
};

const LegendDot: React.FC<{ color: string; label: string }> = ({ color, label }) => (
  <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
    <span style={{ width: 8, height: 8, borderRadius: "50%", background: color }} /> {label}
  </span>
);

/* ───────────────────────── 국가 분포 ───────────────────────── */

const CountriesCard: React.FC<{ countries: { code: string; count: number }[]; loading: boolean }> = ({
  countries,
  loading,
}) => {
  const knownMax = countries.find((c) => c.code && c.code.toUpperCase() !== "UNKNOWN")?.count ?? 1;
  return (
    <div style={{ ...cardFill, padding: 20 }}>
      <CardHeader title="국가별 유저 분포" sub={`전체 ${countries.length || 0}개 · 스크롤하여 확인`} />
      {/* 고정 높이(카드 남은 영역) + 내부 스크롤 */}
      <div
        style={{
          flex: 1,
          minHeight: 0,
          height: "100%",
          overflowY: "auto",
          paddingRight: 6,
          display: "flex",
          flexDirection: "column",
          gap: 10,
        }}
      >
        {countries.length === 0 ? (
          <div
            style={{
              flex: 1,
              display: "grid",
              placeItems: "center",
              color: "var(--admin-ink-3)",
              fontSize: 13,
            }}
          >
            {loading ? "불러오는 중…" : "국가별 데이터가 없습니다."}
          </div>
        ) : (
          countries.map((c) => {
            const isUnknown = !c.code || c.code.toUpperCase() === "UNKNOWN";
            const pct = isUnknown ? 0 : c.count / knownMax;
            return (
              <div
                key={c.code || "UNKNOWN"}
                style={{
                  display: "grid",
                  gridTemplateColumns: "100px 1fr 56px",
                  alignItems: "center",
                  gap: 10,
                  flexShrink: 0,
                }}
              >
                <span
                  style={{
                    fontSize: 12,
                    color: isUnknown ? "var(--admin-ink-3)" : "var(--admin-ink-2)",
                    fontWeight: 500,
                    overflow: "hidden",
                    textOverflow: "ellipsis",
                    whiteSpace: "nowrap",
                  }}
                >
                  {isUnknown ? "UNKNOWN" : countryNameKo(c.code)}{" "}
                  <span style={{ color: "var(--admin-ink-3)" }}>({c.code || "—"})</span>
                </span>
                <div
                  style={{
                    height: 8,
                    background: "var(--admin-bg)",
                    borderRadius: 99,
                    position: "relative",
                    overflow: "hidden",
                  }}
                >
                  <div
                    style={{
                      position: "absolute",
                      inset: 0,
                      width: `${Math.min(100, pct * 100)}%`,
                      background: isUnknown ? "var(--admin-border)" : "var(--admin-blue)",
                      opacity: isUnknown ? 1 : pct >= 0.95 ? 1 : 0.35,
                      borderRadius: 99,
                    }}
                  />
                </div>
                <span
                  style={{
                    fontSize: 12,
                    fontWeight: 600,
                    textAlign: "right",
                    fontVariantNumeric: "tabular-nums",
                    color: isUnknown ? "var(--admin-ink-3)" : "var(--admin-ink)",
                  }}
                >
                  {nfmt(c.count)}
                </span>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};

/* ───────────────────────── 그리드 (데스크탑) ───────────────────────── */

/** 폭 측정이 끝난 뒤에만 그리드를 그린다 (SSR·최초 렌더 폭 튐 방지). 마운트 시점에 ref 가 붙도록 별도 컴포넌트. */
const DashboardGrid: React.FC<{
  layout: LayoutItem[];
  editable: boolean;
  onLayoutChange: (l: Layout) => void;
  children: React.ReactNode;
}> = ({ layout, editable, onLayoutChange, children }) => {
  // 폭만 잰다 (드래그 중 그리드 높이가 바뀌어도 다시 그리지 않게)
  const ref = useRef<HTMLDivElement | null>(null);
  const [width, setWidth] = useState(0);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const update = () => {
      const w = Math.round(el.getBoundingClientRect().width);
      setWidth((prev) => (prev === w ? prev : w));
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return (
    <div ref={ref} className={`zg-dash${editable ? " is-editing" : ""}`} style={{ width: "100%", minWidth: 0 }}>
      {width > 0 && (
      <GridLayout
        width={width}
        layout={layout}
        cols={GRID_COLS}
        rowHeight={ROW_H}
        margin={[GAP, GAP]}
        containerPadding={[0, 0]}
        compactType="vertical"
        isDraggable={editable}
        isResizable={editable}
        resizeHandles={["se"]}
        draggableCancel=".react-resizable-handle, button, a, input, select, textarea"
        useCSSTransforms
        onLayoutChange={onLayoutChange}
      >
        {children}
      </GridLayout>
      )}
    </div>
  );
};

/* ───────────────────────── 페이지 ───────────────────────── */

const DashboardPage: React.FC = () => {
  const router = useRouter();
  const ready = useAdminAuthGuard();
  const isMobile = useIsMobile();
  const unansweredCount = useUnansweredInquiryCount(ready);
  const trainerPending = usePendingTrainerCount(ready);
  const lecturePending = usePendingLectureCount(ready);

  const [overview, setOverview] = useState<PlatformStats | null>(null);
  const [series, setSeries] = useState<PlatformStats[]>([]);
  const [baseLoading, setBaseLoading] = useState(true);
  const [rangeDays, setRangeDays] = useState<number>(DEFAULT_RANGE_DAYS);
  const [rangeOpen, setRangeOpen] = useState(false);
  const rangeRef = useRef<HTMLDivElement | null>(null);

  const [today, setToday] = useState<TodayStats | null>(null);
  const [daily, setDaily] = useState<DailyRevenue[] | null>(null);
  const [monthly, setMonthly] = useState<MonthlyRevenue[] | null>(null);
  const [extraLoading, setExtraLoading] = useState(true);

  // 레이아웃: 마운트 후 localStorage 에서 읽는다 (SSR 과 무관하게 클라이언트에서만)
  const [layout, setLayout] = useState<LayoutItem[]>(DEFAULT_LAYOUT);
  const [editing, setEditing] = useState(false);

  useEffect(() => {
    setLayout(loadLayout());
  }, []);

  useEffect(() => {
    if (isMobile) setEditing(false);
  }, [isMobile]);

  useEffect(() => {
    if (!ready) return;
    const to = new Date();
    const from = new Date();
    from.setDate(to.getDate() - (rangeDays - 1));
    setBaseLoading(true);
    Promise.all([fetchStatsOverview(), fetchStatsTimeseries(toIsoDate(from), toIsoDate(to))]).then(([ov, ts]) => {
      setOverview(ov);
      setSeries(ts);
      setBaseLoading(false);
    });
  }, [ready, rangeDays]);

  // 오늘 지표·매출 — 백엔드 미배포/실패 시 null → 카드에 "—"
  useEffect(() => {
    if (!ready) return;
    let cancelled = false;
    Promise.all([fetchTodayStats(), fetchDailyRevenue(), fetchMonthlyRevenue(12)]).then(([t, d, m]) => {
      if (cancelled) return;
      setToday(t);
      setDaily(d);
      setMonthly(m);
      setExtraLoading(false);
    });
    return () => {
      cancelled = true;
    };
  }, [ready]);

  useEffect(() => {
    if (!rangeOpen) return;
    const onDown = (e: MouseEvent) => {
      if (rangeRef.current && !rangeRef.current.contains(e.target as Node)) setRangeOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, [rangeOpen]);

  const weekDelta = useMemo(() => {
    if (series.length < 8) return undefined;
    return series[series.length - 1].totalUsers - series[series.length - 8].totalUsers;
  }, [series]);

  const countries = useMemo(() => {
    const breakdown = overview?.countryBreakdown ?? {};
    const all = Object.entries(breakdown).map(([code, count]) => ({ code, count }));
    const isUnknown = (c: string) => !c || c.trim().toUpperCase() === "UNKNOWN";
    const known = all.filter((c) => !isUnknown(c.code)).sort((a, b) => b.count - a.count);
    const unknown = all.filter((c) => isUnknown(c.code));
    return [...known, ...unknown];
  }, [overview]);

  const onLayoutChange = useCallback(
    (next: Layout) => {
      if (!editing) return;
      setLayout(next.map((n) => ({ ...(DEFAULT_LAYOUT.find((d) => d.i === n.i) ?? {}), ...n })));
      saveLayout(next);
    },
    [editing],
  );

  const resetLayout = () => {
    clearLayout();
    setLayout(DEFAULT_LAYOUT.map((l) => ({ ...l })));
  };

  const go = useCallback((path: string) => router.push(path), [router]);

  if (!ready) return null;

  const renderCard = (id: CardId): React.ReactNode => {
    switch (id) {
      case "kpi-users":
        return (
          <KpiCard
            label="전체 유저 수"
            value={overview?.totalUsers ?? null}
            delta={weekDelta}
            trendLabel="지난 7일 대비"
            tone="blue"
          />
        );
      case "kpi-signup":
        return (
          <KpiCard
            label="오늘 가입"
            value={today?.newUsers ?? null}
            trendLabel="실시간 (KST 0시부터)"
            tone="good"
          />
        );
      case "kpi-auditions":
        return (
          <KpiCard
            label="진행중 오디션"
            value={overview?.totalAuditions ?? null}
            trendLabel="실시간 (KST 오늘 기준)"
            tone="warn"
          />
        );
      case "kpi-applications":
        return (
          <KpiCard
            label="누적 지원자"
            value={overview?.totalApplications ?? null}
            trendLabel="누적"
            tone="blue"
          />
        );
      case "today":
        return <MetricsCard today={today} todayLoading={extraLoading} />;
      case "revenue":
        return <RevenueCard daily={daily} monthly={monthly} loading={extraLoading} />;
      case "aws":
        return <AwsCostCard onGo={() => router.push("/finance")} />;
      case "pending":
        return (
          <PendingCard
            onGo={go}
            items={[
              {
                label: "고객 목소리함",
                desc: unansweredCount > 0 ? `미응답 ${unansweredCount}건 · 응답 대기` : "미응답 문의 없음",
                icon: "mail",
                tint: "var(--admin-blue-tint)",
                count: unansweredCount,
                path: "/customerInquiry",
              },
              {
                label: "트레이너 신청",
                desc: trainerPending > 0 ? `승인 대기 ${trainerPending}건` : "승인 대기 없음",
                icon: "people",
                tint: "var(--admin-good-tint)",
                count: trainerPending,
                path: "/trainer",
              },
              {
                label: "클래스 신청",
                desc: lecturePending > 0 ? `승인 대기 ${lecturePending}건` : "승인 대기 없음",
                icon: "video",
                tint: "var(--admin-warn-tint)",
                count: lecturePending,
                path: "/class",
              },
            ]}
          />
        );
      case "growth":
        return (
          <div style={{ ...cardFill, padding: 20 }}>
            <CardHeader
              title="날짜별 유저 수"
              sub={`최근 ${rangeDays}일 · 누적 + 일일 신규`}
              right={
                <div style={{ display: "flex", alignItems: "center", gap: 14, fontSize: 12, flexWrap: "wrap" }}>
                  <LegendDot color="var(--admin-blue)" label="누적 유저" />
                  <LegendDot color="var(--admin-good)" label="일별 신규" />
                </div>
              }
            />
            <div style={{ flex: 1, minHeight: 0 }}>
              <GrowthChart series={series} />
            </div>
          </div>
        );
      case "countries":
        return <CountriesCard countries={countries} loading={baseLoading} />;
      case "purchase-countries":
        return <PurchaseCountryCard fill />;
    }
  };

  const gridEditable = editing && !isMobile;

  return (
    <AdminShell>
      <style>{`
        /* AWS 비용 카드를 2칸 높이로 줄이면 금액·막대만 보이게 */
        @container (max-height: 140px) { .zg-aws-sub { display: none; } }
        /* 편집 모드 드래그·리사이즈 (monitor-smp 대시보드와 같은 감각) */
        .zg-dash .react-grid-item {
          transition-duration: 180ms;
          transition-timing-function: cubic-bezier(.2, .8, .2, 1);
        }
        .zg-dash .react-grid-item.react-grid-placeholder {
          background: var(--admin-blue);
          opacity: .14;
          border-radius: 14px;
          transition-duration: 120ms;
        }
        .zg-dash.is-editing .react-grid-item > div:first-child {
          outline: 1.5px dashed var(--admin-blue);
          outline-offset: -1.5px;
        }
        .zg-dash.is-editing .react-grid-item { cursor: grab; }
        .zg-dash.is-editing .react-grid-item:active { cursor: grabbing; }
        .zg-dash.is-editing .react-grid-item :is(button, a, input, select, textarea) { cursor: pointer; }
        .zg-dash .react-grid-item.react-draggable-dragging {
          z-index: 30;
          transition: none;
          will-change: transform;
          cursor: grabbing !important;
        }
        .zg-dash .react-grid-item.react-draggable-dragging > div:first-child {
          outline-style: solid;
          border-radius: 14px;
          box-shadow: 0 24px 48px -16px rgba(0, 0, 0, .28);
        }
        .zg-dash .react-grid-item.resizing { z-index: 30; opacity: .92; transition: none; }
        .zg-dash .react-grid-item > .react-resizable-handle { opacity: 0; transition: opacity .15s; }
        .zg-dash.is-editing .react-grid-item:hover > .react-resizable-handle { opacity: .55; }
        .zg-dash .react-grid-item > .react-resizable-handle:hover { opacity: 1; }
        .zg-dash.is-editing .react-grid-item * { user-select: none; }
      `}</style>
      <PageShell
        title="관리자 대시보드"
        action={
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap", justifyContent: "flex-end" }}>
            {!isMobile && (
              <>
                <button
                  style={{ ...btnSecondary, cursor: "pointer" }}
                  onClick={resetLayout}
                  title="카드 배치·크기를 기본값으로 되돌립니다"
                >
                  기본 배치로
                </button>
                <button
                  style={editing ? { ...btnPrimary, cursor: "pointer" } : { ...btnSecondary, cursor: "pointer" }}
                  onClick={() => setEditing((v) => !v)}
                  aria-pressed={editing}
                  title={editing ? "편집 완료 — 배치를 잠급니다" : "카드를 드래그·크기 조절합니다"}
                >
                  <AdminIcon name="edit" size={14} />
                  {editing ? "편집 완료" : "편집"}
                </button>
              </>
            )}
            <div ref={rangeRef} style={{ position: "relative" }}>
              <button
                style={{ ...btnSecondary, cursor: "pointer" }}
                onClick={() => setRangeOpen((o) => !o)}
                aria-haspopup="listbox"
                aria-expanded={rangeOpen}
              >
                최근 {rangeDays}일
                <AdminIcon
                  name="chevron_down"
                  size={14}
                  style={{ transform: rangeOpen ? "rotate(180deg)" : "none", transition: "transform .15s" }}
                />
              </button>
              {rangeOpen && (
                <div
                  role="listbox"
                  style={{
                    ...adminCardStyle,
                    position: "absolute",
                    top: "calc(100% + 6px)",
                    right: 0,
                    minWidth: 150,
                    padding: 6,
                    boxShadow: "0 8px 24px rgba(0,0,0,.10)",
                    zIndex: 20,
                  }}
                >
                  {RANGE_OPTIONS.map((opt) => {
                    const active = opt.days === rangeDays;
                    return (
                      <button
                        key={opt.days}
                        role="option"
                        aria-selected={active}
                        onClick={() => {
                          setRangeDays(opt.days);
                          setRangeOpen(false);
                        }}
                        style={{
                          width: "100%",
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "space-between",
                          gap: 8,
                          height: 36,
                          padding: "0 10px",
                          borderRadius: 8,
                          fontSize: 13,
                          fontWeight: active ? 700 : 500,
                          color: active ? "var(--admin-blue)" : "var(--admin-ink)",
                          background: active ? "var(--admin-blue-tint)" : "transparent",
                          cursor: "pointer",
                          textAlign: "left",
                        }}
                        onMouseEnter={(e) => {
                          if (!active) e.currentTarget.style.background = "var(--admin-bg)";
                        }}
                        onMouseLeave={(e) => {
                          if (!active) e.currentTarget.style.background = "transparent";
                        }}
                      >
                        {opt.label}
                        {active && <AdminIcon name="gradient_check" size={14} />}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        }
      >
        {editing && !isMobile && (
          <p style={{ fontSize: 12, color: "var(--admin-ink-2)", margin: "0 0 10px" }}>
            카드를 끌어 옮기고, 오른쪽 아래 모서리로 크기를 바꿀 수 있어요. 배치는 이 브라우저에 저장됩니다.
          </p>
        )}

        {isMobile ? (
          /* 모바일(820px 이하): 그리드 편집 끄고 1열로 쌓기 — 높이는 기본 배치의 칸 높이 그대로 */
          <div style={{ display: "flex", flexDirection: "column", gap: GAP }}>
            {CARD_ORDER.map((id) => {
              const def = DEFAULT_LAYOUT.find((l) => l.i === id)!;
              const h = id === "today" ? 11 : def.h;
              return (
                <div key={id} style={{ height: rowsToPx(h), minWidth: 0 }}>
                  {renderCard(id)}
                </div>
              );
            })}
          </div>
        ) : (
          <DashboardGrid layout={layout} editable={gridEditable} onLayoutChange={onLayoutChange}>
            {CARD_ORDER.map((id) => (
              <div key={id} style={{ minWidth: 0 }}>
                {renderCard(id)}
              </div>
            ))}
          </DashboardGrid>
        )}
      </PageShell>
    </AdminShell>
  );
};

export default DashboardPage;
