"use client";

import React, { useEffect, useRef, useState } from "react";
import { adminCardStyle } from "@/components/admin/PageShell";
import { getPurchaseCountries, PurchaseCountry, TicketType } from "@/apis/ticket";
import { countryNameKo } from "@/utils/countryName";

/** 목록 영역 높이 — 로딩·빈 상태·데이터 모두 같은 높이 (박스 크기 안 바뀌게) */
const LIST_HEIGHT = 216;

/**
 * 티켓 결제 유저 국가 분포 (실결제 기준).
 * 결제내역 표의 "실결제만/전체" 토글과 무관하게 항상 실결제만 센다 — 무료 지급은 국가 분포 의미가 없어서.
 */
/**
 * fill=true 면 부모(대시보드 그리드 칸) 높이를 꽉 채우고 목록이 남은 높이 안에서 스크롤한다.
 */
const PurchaseCountryCard: React.FC<{ ticketType?: TicketType; fill?: boolean }> = ({ ticketType, fill }) => {
  const [rows, setRows] = useState<PurchaseCountry[] | null>(null);
  const [loading, setLoading] = useState(true);
  const reqId = useRef(0);

  useEffect(() => {
    const id = ++reqId.current;
    setLoading(true);
    getPurchaseCountries(ticketType).then((res) => {
      if (id !== reqId.current) return;
      setRows(res);
      setLoading(false);
    });
  }, [ticketType]);

  const total = rows?.reduce((a, r) => a + r.purchases, 0) ?? 0;
  const known = rows?.filter((r) => r.country.toUpperCase() !== "UNKNOWN") ?? [];
  const max = known[0]?.purchases ?? 1;

  return (
    <div
      style={
        fill
          ? { ...adminCardStyle, padding: "18px 22px", height: "100%", width: "100%", display: "flex", flexDirection: "column", minHeight: 0, overflow: "hidden" }
          : { ...adminCardStyle, padding: "18px 22px", marginBottom: 18 }
      }
    >
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: 12, flexWrap: "wrap" }}>
        <div style={{ minWidth: 0 }}>
          <div style={{ fontSize: 15, fontWeight: 700 }}>결제 국가 분포</div>
          <div style={{ fontSize: 12, color: "var(--admin-ink-3)", marginTop: 4 }}>
            실결제(인앱 구매) 기준 · 결제한 유저의 국적
          </div>
        </div>
        <span style={{ fontSize: 12, color: "var(--admin-ink-3)", fontVariantNumeric: "tabular-nums", minHeight: 16 }}>
          {rows ? `국가 ${known.length}개 · 총 ${total.toLocaleString()}건` : ""}
        </span>
      </div>

      {/* 헤더 줄 */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "minmax(90px, 160px) 1fr 56px 56px 48px",
          gap: 10,
          marginTop: 14,
          paddingBottom: 8,
          borderBottom: "1px solid var(--admin-border)",
          fontSize: 11,
          fontWeight: 700,
          color: "var(--admin-ink-3)",
        }}
      >
        <span>국가</span>
        <span />
        <span style={{ textAlign: "right" }}>결제</span>
        <span style={{ textAlign: "right" }}>유저</span>
        <span style={{ textAlign: "right" }}>비율</span>
      </div>

      <div style={{ ...(fill ? { flex: 1, minHeight: 0 } : { height: LIST_HEIGHT }), overflowY: "auto", paddingTop: 8, display: "flex", flexDirection: "column", gap: 8 }}>
        {!rows || rows.length === 0 ? (
          <div style={{ flex: 1, display: "grid", placeItems: "center", fontSize: 13, color: "var(--admin-ink-3)" }}>
            {loading ? "불러오는 중…" : rows ? "결제 내역이 없어요." : "국가 분포를 불러오지 못했어요."}
          </div>
        ) : (
          rows.map((r) => {
            const unknown = r.country.toUpperCase() === "UNKNOWN";
            const pct = total > 0 ? (r.purchases / total) * 100 : 0;
            const label = unknown ? "알 수 없음" : countryNameKo(r.country);
            return (
              <div
                key={r.country}
                style={{
                  display: "grid",
                  gridTemplateColumns: "minmax(90px, 160px) 1fr 56px 56px 48px",
                  gap: 10,
                  alignItems: "center",
                  flexShrink: 0,
                  height: 22,
                  opacity: loading ? 0.5 : 1,
                }}
              >
                <span
                  title={`${label} (${r.country})`}
                  style={{
                    fontSize: 12.5,
                    color: unknown ? "var(--admin-ink-3)" : "var(--admin-ink)",
                    fontWeight: 500,
                    overflow: "hidden",
                    textOverflow: "ellipsis",
                    whiteSpace: "nowrap",
                  }}
                >
                  {label} <span style={{ color: "var(--admin-ink-3)" }}>{unknown ? "" : r.country}</span>
                </span>
                <div style={{ height: 8, background: "var(--admin-bg)", borderRadius: 99, overflow: "hidden" }}>
                  <div
                    style={{
                      width: `${unknown ? 0 : Math.min(100, (r.purchases / max) * 100)}%`,
                      height: "100%",
                      background: "var(--admin-blue)",
                      borderRadius: 99,
                    }}
                  />
                </div>
                <span style={num}>{r.purchases.toLocaleString()}</span>
                <span style={{ ...num, color: "var(--admin-ink-2)", fontWeight: 500 }}>{r.buyers.toLocaleString()}</span>
                <span style={{ ...num, color: "var(--admin-ink-3)", fontWeight: 500 }}>{pct.toFixed(pct < 10 ? 1 : 0)}%</span>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};

const num: React.CSSProperties = {
  fontSize: 12.5,
  fontWeight: 600,
  textAlign: "right",
  fontVariantNumeric: "tabular-nums",
  color: "var(--admin-ink)",
};

export default PurchaseCountryCard;
