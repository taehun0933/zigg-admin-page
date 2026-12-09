"use client";

import React, { useEffect, useMemo, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { useAdminAuthGuard } from "@/components/admin/useAdminAuthGuard";
import PartnerShell, { partnerStyles as ps } from "@/components/partner/PartnerShell";
import AdminIcon from "@/components/admin/AdminIcon";
import StatusBadge from "@/components/partner/StatusBadge";
import IntroPreview from "@/components/intro/IntroPreview";
import { fromIntroBlocks } from "@/components/intro/introBlocks";
import { fmtDateTime, nfmt, periodText } from "@/components/partner/format";
import { getPartnerAudition } from "@/apis/partner";
import { PartnerAudition } from "@/types/partner";

export default function PartnerAuditionDetailPage() {
  const ready = useAdminAuthGuard("ENTERTAINMENT");
  if (!ready) return null;
  return (
    <PartnerShell>
      <AuditionDetail />
    </PartnerShell>
  );
}

function AuditionDetail() {
  const router = useRouter();
  const { id } = useParams<{ id: string }>();
  const [a, setA] = useState<PartnerAudition | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    getPartnerAudition(Number(id))
      .then(setA)
      .catch((e) => setError(e?.message ?? "오디션을 불러오지 못했어요."));
  }, [id]);

  const blocks = useMemo(() => fromIntroBlocks(a?.introBlocks), [a]);

  if (error || !a) {
    return (
      <div className={ps.page}>
        <div style={{ height: 320, display: "grid", placeItems: "center", color: error ? "var(--admin-red-ink)" : "var(--admin-ink-3)", fontSize: 14 }}>
          {error ?? "불러오는 중…"}
        </div>
      </div>
    );
  }

  const editable = a.approvalStatus !== "APPROVED";
  const statusLine =
    a.approvalStatus === "PENDING"
      ? { tone: "#b06a00", bg: "rgba(255,159,10,.16)", text: "ZIGG 운영팀이 검토하고 있어요. 승인되면 앱에 공개되고 메일로 알려드려요." }
      : a.approvalStatus === "REJECTED"
      ? { tone: "#ff8a82", bg: "rgba(255,69,58,.16)", text: `반려 사유: ${a.rejectReason || "사유 없음"} · 수정해서 다시 제출할 수 있어요.` }
      : a.passFinalizedAt
      ? { tone: "#c9b3ff", bg: "rgba(138,56,245,.2)", text: `${fmtDateTime(a.passFinalizedAt)} 합격 확정 · 합격자 ${nfmt(a.passedCount)}명` }
      : { tone: "#7fe0a8", bg: "rgba(45,189,111,.16)", text: "앱에 공개 중이에요. 지원자를 확인하고 합격 후보를 골라보세요." };

  return (
    <>
      <section className={ps.hero}>
        <div className={ps.heroInner} style={{ paddingBottom: 34 }}>
          <button
            type="button"
            onClick={() => router.push("/partner")}
            style={{ display: "inline-flex", alignItems: "center", gap: 4, fontSize: 13, fontWeight: 600, color: "rgba(255,255,255,.65)", background: "transparent", marginBottom: 16 }}
          >
            <AdminIcon name="chevronLeft_white" size={14} opacity={0.7} /> 대시보드
          </button>
          <div style={{ display: "flex", gap: 20, alignItems: "center", flexWrap: "wrap" }}>
            <div style={{ width: 96, height: 96, borderRadius: 20, overflow: "hidden", background: "rgba(255,255,255,.08)", flexShrink: 0, border: "1px solid rgba(255,255,255,.14)" }}>
              {a.thumbnail?.imageKey && (
                <img src={a.thumbnail.imageKey} alt="" style={{ width: "100%", height: "100%", objectFit: "cover" }} />
              )}
            </div>
            <div style={{ flex: "1 1 260px", minWidth: 0 }}>
              <StatusBadge status={a.approvalStatus} passFinalized={!!a.passFinalizedAt} />
              <h1 style={{ fontSize: 26, fontWeight: 850, letterSpacing: -0.8, margin: "8px 0 4px", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }} title={a.title}>
                {a.title}
              </h1>
              <div style={{ fontSize: 13.5, color: "rgba(255,255,255,.7)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                {a.company} · {periodText(a)}
              </div>
            </div>
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
              {editable ? (
                <button
                  type="button"
                  onClick={() => router.push(`/partner/auditions/${a.id}/edit`)}
                  style={{ height: 46, padding: "0 20px", borderRadius: 13, fontWeight: 800, fontSize: 14, color: "#fff", background: "linear-gradient(100deg, #8a38f5, #5b5cf6 55%, #2f8cf0)" }}
                >
                  {a.approvalStatus === "REJECTED" ? "수정해서 다시 제출" : "수정하기"}
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => router.push(`/partner/auditions/${a.id}/applicants`)}
                  style={{ height: 46, padding: "0 20px", borderRadius: 13, fontWeight: 800, fontSize: 14, color: "#1a1030", background: "#fff" }}
                >
                  지원자 보기 · {nfmt(a.applicationCount)}명
                </button>
              )}
            </div>
          </div>
          <div
            title={statusLine.text}
            style={{
              marginTop: 20,
              height: 42,
              display: "flex",
              alignItems: "center",
              padding: "0 14px",
              borderRadius: 12,
              background: statusLine.bg,
              color: statusLine.tone,
              fontSize: 13,
              fontWeight: 600,
              whiteSpace: "nowrap",
              overflow: "hidden",
              textOverflow: "ellipsis",
            }}
          >
            {statusLine.text}
          </div>
        </div>
      </section>

      <div className={ps.page}>
        <div className="zg-split" style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr) 360px", gap: 24, alignItems: "start" }}>
          <div style={{ display: "flex", flexDirection: "column", gap: 16, minWidth: 0 }}>
            <div className="zg-grid-3" style={{ display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))", gap: 12 }}>
              {[
                { label: "지원자", v: a.applicationCount, c: "#2f8cf0" },
                { label: "합격 후보", v: a.passCandidateCount, c: "#ff9f0a" },
                { label: "최종 합격", v: a.passedCount, c: "#8a38f5" },
              ].map((s) => (
                <div key={s.label} style={{ background: "#fff", border: "1px solid var(--admin-border)", borderRadius: 16, padding: "16px 18px", height: 96 }}>
                  <div style={{ fontSize: 12.5, fontWeight: 600, color: "var(--admin-ink-2)", display: "flex", alignItems: "center", gap: 6 }}>
                    <span style={{ width: 7, height: 7, borderRadius: 3, background: s.c }} />
                    {s.label}
                  </div>
                  <div style={{ fontSize: 28, fontWeight: 800, marginTop: 8, fontVariantNumeric: "tabular-nums" }}>
                    {nfmt(s.v)}
                    <span style={{ fontSize: 13, color: "var(--admin-ink-3)", marginLeft: 3 }}>명</span>
                  </div>
                </div>
              ))}
            </div>

            <div style={{ background: "#fff", border: "1px solid var(--admin-border)", borderRadius: 16, padding: "6px 18px" }}>
              {[
                ["주최", a.company],
                ["모집 기간", periodText(a)],
                ["지원 자격", a.qualification || "-"],
                ["등록일", fmtDateTime(a.createdAt)],
                ["소개 블록", `${a.introBlocks?.length ?? 0}개`],
              ].map(([k, v], i) => (
                <div key={k} style={{ display: "flex", gap: 16, padding: "13px 0", borderTop: i ? "1px solid var(--admin-border)" : "none", fontSize: 13.5 }}>
                  <span style={{ width: 80, flexShrink: 0, color: "var(--admin-ink-3)", fontWeight: 600 }}>{k}</span>
                  <span style={{ minWidth: 0, wordBreak: "keep-all" }}>{v}</span>
                </div>
              ))}
            </div>

            {a.approvalStatus === "APPROVED" && (
              <button
                type="button"
                onClick={() => router.push(`/partner/auditions/${a.id}/applicants`)}
                style={{
                  textAlign: "left",
                  padding: "18px 20px",
                  borderRadius: 16,
                  background: "linear-gradient(120deg, #1a1030, #2a1a5e 60%, #1d3f86)",
                  color: "#fff",
                  display: "flex",
                  alignItems: "center",
                  gap: 14,
                }}
              >
                <span style={{ flex: 1, minWidth: 0 }}>
                  <span style={{ display: "block", fontSize: 15, fontWeight: 800 }}>
                    {a.passFinalizedAt ? "합격자 연락처 확인하기" : "지원자 보고 합격 후보 고르기"}
                  </span>
                  <span style={{ display: "block", fontSize: 12.5, color: "rgba(255,255,255,.7)", marginTop: 3 }}>
                    {a.passFinalizedAt ? "확정된 합격자의 연락처가 공개돼 있어요." : "후보를 다 고르면 '오디션 마무리'로 합격을 확정해요."}
                  </span>
                </span>
                <AdminIcon name="chevronRight_gray" size={18} style={{ filter: "brightness(0) invert(1)" }} />
              </button>
            )}
          </div>

          <div style={{ position: "sticky", top: 84 }}>
            <IntroPreview
              header={{
                title: a.title,
                company: a.company,
                thumbnailUrl: a.thumbnail?.imageKey,
                period: periodText(a),
                qualification: a.qualification,
              }}
              blocks={blocks}
              themeColor={a.themeColor}
              height={660}
            />
          </div>
        </div>
      </div>
    </>
  );
}
