"use client";

import React, { useEffect, useState } from "react";
import { getPartnerPasses, getPartners } from "@/apis/partnerAdmin";
import { PartnerPass, PartnerSummary } from "@/types/partner";
import { fmtDateTime } from "@/components/partner/format";
import { StateBox } from "./shared";

const COLS = "130px minmax(120px, 1fr) 80px minmax(140px, 1.2fr) minmax(160px, 1.4fr) minmax(130px, 1fr)";

/** 확정 합격자 모니터링 — 누가 누구를, 언제 합격시켰는지 + 연락처 */
export default function PassesTab() {
  const [partners, setPartners] = useState<PartnerSummary[]>([]);
  const [partnerId, setPartnerId] = useState<string>("");
  const [list, setList] = useState<PartnerPass[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    getPartners().then(setPartners).catch(() => setPartners([]));
  }, []);

  useEffect(() => {
    setList(null);
    setError(null);
    getPartnerPasses(partnerId ? Number(partnerId) : undefined)
      .then(setList)
      .catch((e) => {
        setList([]);
        setError(e?.message ?? "합격자 목록을 불러오지 못했어요.");
      });
  }, [partnerId]);

  return (
    <div>
      <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 16, flexWrap: "wrap" }}>
        <select
          value={partnerId}
          onChange={(e) => setPartnerId(e.target.value)}
          style={{ height: 38, borderRadius: 10, border: "1px solid var(--admin-border)", background: "#fff", padding: "0 12px", fontSize: 16, minWidth: 200, maxWidth: "100%" }}
        >
          <option value="">전체 (ZIGG 오디션 포함)</option>
          {partners.map((p) => (
            <option key={p.userId} value={String(p.userId)}>
              {p.companyName}
            </option>
          ))}
        </select>
        <div style={{ flex: 1 }} />
        <span style={{ fontSize: 12.5, color: "var(--admin-ink-2)" }}>
          확정 합격 <b style={{ color: "var(--admin-ink)" }}>{list?.length ?? 0}</b>명
        </span>
      </div>

      {list === null ? (
        <StateBox>불러오는 중…</StateBox>
      ) : error ? (
        <StateBox tone="error">{error}</StateBox>
      ) : list.length === 0 ? (
        <StateBox>아직 확정된 합격자가 없어요.</StateBox>
      ) : (
        <div className="zg-table-scroll" style={{ background: "#fff", border: "1px solid var(--admin-border)", borderRadius: 14 }}>
          <div className="zg-table-inner" style={{ minWidth: 900 }}>
            <div style={{ display: "grid", gridTemplateColumns: COLS, gap: 12, padding: "12px 16px", fontSize: 12, fontWeight: 600, color: "var(--admin-ink-3)", borderBottom: "1px solid var(--admin-border)" }}>
              <span>합격 확정</span>
              <span>지원자</span>
              <span>포지션</span>
              <span>연락처</span>
              <span>오디션</span>
              <span>주최</span>
            </div>
            {list.map((p) => {
              const contact = [p.contactInfo, p.instagramId && `@${p.instagramId}`].filter(Boolean).join(" · ") || "-";
              return (
                <div key={p.applicationId} style={{ display: "grid", gridTemplateColumns: COLS, gap: 12, alignItems: "center", height: 54, padding: "0 16px", borderBottom: "1px solid var(--admin-border)", fontSize: 13 }}>
                  <span style={{ color: "var(--admin-ink-2)", fontVariantNumeric: "tabular-nums" }}>{fmtDateTime(p.passedAt)}</span>
                  <Cell strong text={p.applicantName || `#${p.applicantUserId}`} />
                  <Cell text={p.desiredPosition || "-"} />
                  <Cell text={contact} />
                  <Cell text={p.auditionTitle} />
                  <span style={{ minWidth: 0, display: "flex" }}>
                    <span
                      title={p.partnerCompanyName ?? "ZIGG"}
                      style={{
                        maxWidth: "100%",
                        fontSize: 11.5,
                        fontWeight: 700,
                        padding: "3px 9px",
                        borderRadius: 999,
                        whiteSpace: "nowrap",
                        overflow: "hidden",
                        textOverflow: "ellipsis",
                        background: p.partnerUserId ? "#f0ecff" : "var(--admin-blue-tint)",
                        color: p.partnerUserId ? "#6b3ec9" : "var(--admin-blue)",
                      }}
                    >
                      {p.partnerCompanyName ?? "ZIGG 오디션"}
                    </span>
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

function Cell({ text, strong }: { text: string; strong?: boolean }) {
  return (
    <span title={text} style={{ minWidth: 0, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", fontWeight: strong ? 700 : 500 }}>
      {text}
    </span>
  );
}
