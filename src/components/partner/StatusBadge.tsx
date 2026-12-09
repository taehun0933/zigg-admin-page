import React from "react";
import { ApprovalStatus } from "@/types/partner";

const META: Record<ApprovalStatus, { label: string; color: string; bg: string }> = {
  PENDING: { label: "심사 대기", color: "#b06a00", bg: "var(--admin-warn-tint)" },
  APPROVED: { label: "승인됨", color: "#1f8a52", bg: "var(--admin-good-tint)" },
  REJECTED: { label: "반려됨", color: "var(--admin-red-ink)", bg: "var(--admin-red-tint)" },
};

/** 승인 상태 배지 (passFinalized 면 "합격 확정" 으로 표시) */
export default function StatusBadge({
  status,
  passFinalized = false,
  size = "md",
}: {
  status: ApprovalStatus;
  passFinalized?: boolean;
  size?: "sm" | "md";
}) {
  const m = passFinalized
    ? { label: "합격 확정", color: "#6b3ec9", bg: "#f0ecff" }
    : META[status] ?? META.PENDING;
  return (
    <span
      style={{
        display: "inline-flex",
        alignItems: "center",
        gap: 5,
        height: size === "sm" ? 20 : 24,
        padding: size === "sm" ? "0 8px" : "0 10px",
        borderRadius: 999,
        background: m.bg,
        color: m.color,
        fontSize: size === "sm" ? 10.5 : 12,
        fontWeight: 700,
        whiteSpace: "nowrap",
        flexShrink: 0,
      }}
    >
      <span style={{ width: 6, height: 6, borderRadius: "50%", background: "currentColor" }} />
      {m.label}
    </span>
  );
}
