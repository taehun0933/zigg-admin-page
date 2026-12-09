"use client";

import React, { useEffect, useState } from "react";
import { getPartners } from "@/apis/partnerAdmin";
import { PartnerSummary } from "@/types/partner";
import { CompanyLogo } from "@/components/partner/PartnerShell";
import StatusBadge from "@/components/partner/StatusBadge";
import { fmtDate, nfmt } from "@/components/partner/format";
import { StateBox } from "./shared";

const COLS = "minmax(200px, 2fr) 110px 90px 90px 90px 90px 110px";

export default function PartnersTab() {
  const [list, setList] = useState<PartnerSummary[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    getPartners()
      .then(setList)
      .catch((e) => {
        setList([]);
        setError(e?.message ?? "목록을 불러오지 못했어요.");
      });
  }, []);

  if (list === null) return <StateBox>불러오는 중…</StateBox>;
  if (error) return <StateBox tone="error">{error}</StateBox>;
  if (list.length === 0) return <StateBox>아직 가입한 엔터사가 없어요.</StateBox>;

  const totals = list.reduce(
    (s, p) => ({ a: s.a + p.auditionCount, ap: s.ap + p.applicantCount, ps: s.ps + p.passedCount }),
    { a: 0, ap: 0, ps: 0 }
  );

  return (
    <div>
      <div className="zg-grid-4" style={{ display: "grid", gridTemplateColumns: "repeat(4, minmax(0, 1fr))", gap: 12, marginBottom: 16 }}>
        {[
          ["승인된 엔터사", list.filter((p) => p.status === "APPROVED").length],
          ["엔터사 오디션", totals.a],
          ["총 지원자", totals.ap],
          ["확정 합격자", totals.ps],
        ].map(([k, v]) => (
          <div key={k as string} style={{ background: "#fff", border: "1px solid var(--admin-border)", borderRadius: 14, padding: "14px 16px", height: 84 }}>
            <div style={{ fontSize: 12.5, color: "var(--admin-ink-2)", fontWeight: 600 }}>{k}</div>
            <div style={{ fontSize: 24, fontWeight: 700, marginTop: 6, fontVariantNumeric: "tabular-nums" }}>{nfmt(v as number)}</div>
          </div>
        ))}
      </div>

      <div className="zg-table-scroll" style={{ background: "#fff", border: "1px solid var(--admin-border)", borderRadius: 14 }}>
        <div className="zg-table-inner" style={{ minWidth: 820 }}>
          <div style={{ display: "grid", gridTemplateColumns: COLS, gap: 12, padding: "12px 16px", fontSize: 12, fontWeight: 600, color: "var(--admin-ink-3)", borderBottom: "1px solid var(--admin-border)" }}>
            <span>엔터사</span>
            <span>상태</span>
            <span style={{ textAlign: "right" }}>오디션</span>
            <span style={{ textAlign: "right" }}>심사 대기</span>
            <span style={{ textAlign: "right" }}>지원자</span>
            <span style={{ textAlign: "right" }}>합격자</span>
            <span style={{ textAlign: "right" }}>가입일</span>
          </div>
          {list.map((p) => (
            <div key={p.userId} style={{ display: "grid", gridTemplateColumns: COLS, gap: 12, alignItems: "center", height: 64, padding: "0 16px", borderBottom: "1px solid var(--admin-border)", fontSize: 13 }}>
              <div style={{ display: "flex", alignItems: "center", gap: 10, minWidth: 0 }}>
                <CompanyLogo url={p.logoUrl} name={p.companyName} size={36} />
                <div style={{ minWidth: 0 }}>
                  <div style={{ fontWeight: 700, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }} title={p.companyName}>
                    {p.companyName}
                  </div>
                  <div style={{ fontSize: 11.5, color: "var(--admin-ink-3)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }} title={`${p.managerName} · ${p.email ?? ""}`}>
                    {p.managerName} · {p.email ?? "-"}
                  </div>
                </div>
              </div>
              <span>
                <StatusBadge status={p.status} size="sm" />
              </span>
              <Num v={p.auditionCount} />
              <Num v={p.pendingAuditionCount} warn />
              <Num v={p.applicantCount} />
              <Num v={p.passedCount} />
              <span style={{ textAlign: "right", color: "var(--admin-ink-2)", fontVariantNumeric: "tabular-nums" }}>{fmtDate(p.createdAt)}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function Num({ v, warn }: { v: number; warn?: boolean }) {
  return (
    <span style={{ textAlign: "right", fontWeight: 600, fontVariantNumeric: "tabular-nums", color: warn && v > 0 ? "#b06a00" : "var(--admin-ink)" }}>
      {nfmt(v)}
    </span>
  );
}
