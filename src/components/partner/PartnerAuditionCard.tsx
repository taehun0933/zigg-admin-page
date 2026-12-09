"use client";

import React from "react";
import { PartnerAudition } from "@/types/partner";
import StatusBadge from "./StatusBadge";
import { nfmt, periodText } from "./format";
import { DEFAULT_THEME, hexA, isHexColor } from "@/components/intro/introBlocks";

const CARD_H = 330;

/** 오디션 카드 — 높이 고정(반려 사유 줄은 없어도 자리 유지) */
const PartnerAuditionCard = React.memo(function PartnerAuditionCard({
  audition: a,
  onOpen,
  showCompany = false,
}: {
  audition: PartnerAudition;
  onOpen: (id: number) => void;
  showCompany?: boolean;
}) {
  const theme = a.themeColor && isHexColor(a.themeColor) ? a.themeColor : DEFAULT_THEME;
  const thumb = a.thumbnail?.imageKey;
  const footNote =
    a.approvalStatus === "REJECTED"
      ? `반려 사유: ${a.rejectReason || "사유 없음"}`
      : a.approvalStatus === "PENDING"
      ? "ZIGG 운영팀이 검토하고 있어요"
      : a.passFinalizedAt
      ? `합격 ${nfmt(a.passedCount)}명 확정`
      : `합격 후보 ${nfmt(a.passCandidateCount)}명`;
  return (
    <button
      type="button"
      onClick={() => onOpen(a.id)}
      style={{
        height: CARD_H,
        textAlign: "left",
        background: "#fff",
        border: "1px solid var(--admin-border)",
        borderRadius: 18,
        overflow: "hidden",
        display: "flex",
        flexDirection: "column",
        transition: "box-shadow .15s, transform .15s",
        minWidth: 0,
      }}
      onMouseEnter={(e) => {
        e.currentTarget.style.boxShadow = "0 18px 36px -24px rgba(30,10,80,.4)";
        e.currentTarget.style.transform = "translateY(-2px)";
      }}
      onMouseLeave={(e) => {
        e.currentTarget.style.boxShadow = "none";
        e.currentTarget.style.transform = "none";
      }}
    >
      <div style={{ position: "relative", width: "100%", aspectRatio: "16 / 10", background: hexA(theme, 0.15), flexShrink: 0 }}>
        {thumb && (
          <img src={thumb} alt="" loading="lazy" style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }} />
        )}
        <span style={{ position: "absolute", left: 0, right: 0, bottom: 0, height: 4, background: theme }} />
        <span style={{ position: "absolute", top: 10, left: 10 }}>
          <StatusBadge status={a.approvalStatus} passFinalized={!!a.passFinalizedAt} size="sm" />
        </span>
      </div>
      <div style={{ padding: "14px 16px", display: "flex", flexDirection: "column", gap: 5, flex: 1, minHeight: 0, width: "100%" }}>
        {showCompany && (
          <div style={{ fontSize: 11.5, fontWeight: 700, color: theme, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }} title={a.partnerCompanyName ?? a.company}>
            {a.partnerCompanyName ?? a.company}
          </div>
        )}
        <div
          title={a.title}
          style={{ fontSize: 15.5, fontWeight: 800, letterSpacing: -0.3, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}
        >
          {a.title}
        </div>
        <div style={{ fontSize: 12, color: "var(--admin-ink-3)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
          {periodText(a)}
        </div>
        <div style={{ flex: 1 }} />
        <div style={{ display: "flex", alignItems: "center", gap: 10, fontSize: 12.5, color: "var(--admin-ink-2)", fontWeight: 600 }}>
          <span>
            지원자 <b style={{ color: "var(--admin-ink)", fontVariantNumeric: "tabular-nums" }}>{nfmt(a.applicationCount)}</b>
          </span>
        </div>
        <div
          title={footNote}
          style={{
            height: 18,
            fontSize: 12,
            fontWeight: 600,
            color: a.approvalStatus === "REJECTED" ? "var(--admin-red-ink)" : a.passFinalizedAt ? "#6b3ec9" : "var(--admin-ink-3)",
            whiteSpace: "nowrap",
            overflow: "hidden",
            textOverflow: "ellipsis",
          }}
        >
          {footNote}
        </div>
      </div>
    </button>
  );
});

export default PartnerAuditionCard;

export function PartnerAuditionCardSkeleton() {
  return (
    <div style={{ height: CARD_H, background: "#fff", border: "1px solid var(--admin-border)", borderRadius: 18, overflow: "hidden" }}>
      <div style={{ aspectRatio: "16 / 10", background: "#f0f0f4" }} />
      <div style={{ padding: 16, display: "flex", flexDirection: "column", gap: 8 }}>
        <div style={{ height: 16, width: "70%", borderRadius: 6, background: "#f0f0f4" }} />
        <div style={{ height: 12, width: "45%", borderRadius: 6, background: "#f3f3f6" }} />
      </div>
    </div>
  );
}
