"use client";

import React from "react";
import { ApprovalStatus } from "@/types/partner";

export const STATUS_OPTIONS: { id: ApprovalStatus; label: string }[] = [
  { id: "PENDING", label: "대기" },
  { id: "APPROVED", label: "승인" },
  { id: "REJECTED", label: "반려" },
];

/** 관리자 화면 세그먼트 탭 (트레이너 관리 화면과 같은 톤) */
export function SegTabs<T extends string>({
  options,
  value,
  onChange,
}: {
  options: { id: T; label: string; count?: number }[];
  value: T;
  onChange: (v: T) => void;
}) {
  return (
    <div style={{ display: "inline-flex", gap: 4, padding: 3, background: "#f3f3f6", borderRadius: 9, maxWidth: "100%", overflowX: "auto" }}>
      {options.map((o) => {
        const active = o.id === value;
        return (
          <button
            key={o.id}
            type="button"
            onClick={() => onChange(o.id)}
            style={{
              height: 32,
              padding: "0 14px",
              borderRadius: 6,
              fontSize: 13,
              fontWeight: 600,
              whiteSpace: "nowrap",
              flexShrink: 0,
              display: "inline-flex",
              alignItems: "center",
              gap: 6,
              background: active ? "#fff" : "transparent",
              color: active ? "var(--admin-ink)" : "var(--admin-ink-2)",
              boxShadow: active ? "0 1px 2px rgba(0,0,0,.06)" : "none",
            }}
          >
            {o.label}
            {o.count != null && (
              <span style={{ fontSize: 11, fontWeight: 700, padding: "1px 7px", borderRadius: 999, background: "#e7e8ee", color: "var(--admin-ink-2)", fontVariantNumeric: "tabular-nums" }}>
                {o.count}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}

/** 로딩·빈 상태 — 내용 영역과 같은 높이를 차지 */
export function StateBox({ height = 360, children, tone }: { height?: number | string; children: React.ReactNode; tone?: "error" }) {
  return (
    <div
      style={{
        height,
        display: "grid",
        placeItems: "center",
        textAlign: "center",
        padding: 16,
        background: "#fff",
        border: "1px solid var(--admin-border)",
        borderRadius: 14,
        color: tone === "error" ? "var(--admin-red-ink)" : "var(--admin-ink-3)",
        fontSize: 13.5,
      }}
    >
      {children}
    </div>
  );
}

export const smallBtn = (kind: "approve" | "reject" | "ghost"): React.CSSProperties => ({
  height: 34,
  padding: "0 14px",
  borderRadius: 9,
  fontSize: 12.5,
  fontWeight: 700,
  whiteSpace: "nowrap",
  flexShrink: 0,
  ...(kind === "approve"
    ? { background: "var(--admin-blue)", color: "#fff" }
    : kind === "reject"
    ? { background: "#fff", color: "var(--admin-red-ink)", border: "1px solid #ffd0cc" }
    : { background: "#fff", color: "var(--admin-ink)", border: "1px solid var(--admin-border)" }),
});
