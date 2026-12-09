"use client";

import React, { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { useAdminAuthGuard } from "@/components/admin/useAdminAuthGuard";
import PartnerShell, { CompanyLogo, partnerStyles as ps, usePartnerMe } from "@/components/partner/PartnerShell";
import PartnerAuditionCard, { PartnerAuditionCardSkeleton } from "@/components/partner/PartnerAuditionCard";
import { getPartnerAuditions } from "@/apis/partner";
import { PartnerAudition } from "@/types/partner";
import { nfmt } from "@/components/partner/format";

export default function PartnerHomePage() {
  const ready = useAdminAuthGuard("ENTERTAINMENT");
  if (!ready) return null;
  return (
    <PartnerShell>
      <PartnerHome />
    </PartnerShell>
  );
}

function PartnerHome() {
  const router = useRouter();
  const me = usePartnerMe();
  const [list, setList] = useState<PartnerAudition[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    getPartnerAuditions()
      .then(setList)
      .catch((e) => {
        setList([]);
        setError(e?.message ?? "오디션 목록을 불러오지 못했어요.");
      });
  }, []);

  const stats = useMemo(() => {
    const l = list ?? [];
    return [
      { label: "오디션", value: l.length, unit: "개", tone: "#8a38f5" },
      { label: "심사 대기", value: l.filter((a) => a.approvalStatus === "PENDING").length, unit: "개", tone: "#ff9f0a" },
      { label: "총 지원자", value: l.reduce((s, a) => s + (a.applicationCount ?? 0), 0), unit: "명", tone: "#2f8cf0" },
      { label: "합격자", value: l.reduce((s, a) => s + (a.passedCount ?? 0), 0), unit: "명", tone: "#2dbd6f" },
    ];
  }, [list]);

  return (
    <>
      <section className={ps.hero}>
        <div className={ps.heroInner}>
          <div style={{ display: "flex", alignItems: "center", gap: 18, flexWrap: "wrap" }}>
            <div style={{ padding: 3, borderRadius: 22, background: "linear-gradient(140deg, rgba(255,255,255,.5), rgba(255,255,255,.08))" }}>
              <CompanyLogo url={me?.logoUrl ?? null} name={me?.companyName ?? ""} size={68} radius={19} />
            </div>
            <div style={{ minWidth: 0, flex: "1 1 240px" }}>
              <div style={{ fontSize: 12, fontWeight: 700, letterSpacing: "0.14em", color: "rgba(255,255,255,.6)" }}>PARTNER DASHBOARD</div>
              <h1
                style={{ fontSize: 30, fontWeight: 850, letterSpacing: -1, margin: "6px 0 4px", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", minHeight: 38 }}
                title={me?.companyName}
              >
                {me?.companyName ?? " "}
              </h1>
              <div style={{ fontSize: 13.5, color: "rgba(255,255,255,.7)", minHeight: 20 }}>
                {me ? `담당 ${me.managerName} · ${me.email ?? ""}` : ""}
              </div>
            </div>
            <button
              type="button"
              onClick={() => router.push("/partner/auditions/new")}
              style={{
                height: 48,
                padding: "0 22px",
                borderRadius: 14,
                fontSize: 14.5,
                fontWeight: 800,
                color: "#fff",
                background: "linear-gradient(100deg, #8a38f5, #5b5cf6 55%, #2f8cf0)",
                boxShadow: "0 14px 34px -14px rgba(138,56,245,.9)",
                flexShrink: 0,
              }}
            >
              + 새 오디션 만들기
            </button>
          </div>
        </div>
      </section>

      <div className={ps.overlap}>
        <div className="zg-grid-4" style={{ display: "grid", gridTemplateColumns: "repeat(4, minmax(0, 1fr))", gap: 14 }}>
          {stats.map((s) => (
            <div
              key={s.label}
              style={{
                background: "#fff",
                border: "1px solid var(--admin-border)",
                borderRadius: 18,
                padding: "18px 20px",
                boxShadow: "0 18px 40px -28px rgba(30,10,80,.35)",
                height: 108,
                display: "flex",
                flexDirection: "column",
                justifyContent: "space-between",
              }}
            >
              <div style={{ display: "flex", alignItems: "center", gap: 7, fontSize: 13, fontWeight: 600, color: "var(--admin-ink-2)" }}>
                <span style={{ width: 8, height: 8, borderRadius: 3, background: s.tone }} />
                {s.label}
              </div>
              <div style={{ fontSize: 30, fontWeight: 800, letterSpacing: -1, fontVariantNumeric: "tabular-nums" }}>
                {list === null ? <span style={{ color: "var(--admin-ink-3)" }}>–</span> : nfmt(s.value)}
                <span style={{ fontSize: 14, fontWeight: 700, color: "var(--admin-ink-3)", marginLeft: 3 }}>{s.unit}</span>
              </div>
            </div>
          ))}
        </div>

        <div style={{ display: "flex", alignItems: "flex-end", justifyContent: "space-between", margin: "34px 0 14px", gap: 12 }}>
          <div>
            <h2 style={{ fontSize: 20, fontWeight: 800, letterSpacing: -0.5, margin: 0 }}>내 오디션</h2>
            <p style={{ fontSize: 13, color: "var(--admin-ink-2)", margin: "4px 0 0" }}>
              등록한 오디션은 ZIGG 운영팀 승인 후 앱에 공개돼요.
            </p>
          </div>
        </div>

        {error && (
          <div style={{ marginBottom: 14, padding: "10px 14px", borderRadius: 10, background: "var(--admin-red-tint)", color: "var(--admin-red-ink)", fontSize: 13, fontWeight: 600 }}>
            {error}
          </div>
        )}

        {list === null ? (
          <div className="zg-grid-4" style={{ display: "grid", gridTemplateColumns: "repeat(4, minmax(0, 1fr))", gap: 16 }}>
            {[0, 1, 2, 3].map((i) => (
              <PartnerAuditionCardSkeleton key={i} />
            ))}
          </div>
        ) : list.length === 0 ? (
          <div
            style={{
              borderRadius: 20,
              border: "1.5px dashed #d6d0ea",
              background: "linear-gradient(150deg, #f6f0ff, #fff 60%)",
              padding: "56px 20px",
              textAlign: "center",
            }}
          >
            <div style={{ fontSize: 17, fontWeight: 800 }}>첫 오디션을 열어볼까요?</div>
            <div style={{ fontSize: 13.5, color: "var(--admin-ink-2)", margin: "6px 0 18px" }}>
              템플릿을 고르면 소개 페이지가 금방 완성돼요.
            </div>
            <button
              type="button"
              onClick={() => router.push("/partner/auditions/new")}
              style={{ height: 44, padding: "0 20px", borderRadius: 12, background: "#1a1a1f", color: "#fff", fontWeight: 700, fontSize: 14 }}
            >
              오디션 만들기
            </button>
          </div>
        ) : (
          <div className="zg-grid-4" style={{ display: "grid", gridTemplateColumns: "repeat(4, minmax(0, 1fr))", gap: 16 }}>
            {list.map((a) => (
              <PartnerAuditionCard key={a.id} audition={a} onOpen={(id) => router.push(`/partner/auditions/${id}`)} />
            ))}
          </div>
        )}
      </div>
    </>
  );
}
