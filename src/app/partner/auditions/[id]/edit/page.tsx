"use client";

import React, { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { useAdminAuthGuard } from "@/components/admin/useAdminAuthGuard";
import PartnerShell, { partnerStyles as ps, usePartnerMe } from "@/components/partner/PartnerShell";
import PartnerAuditionForm from "@/components/partner/PartnerAuditionForm";
import { getPartnerAudition } from "@/apis/partner";
import { PartnerAudition } from "@/types/partner";

export default function PartnerAuditionEditPage() {
  const ready = useAdminAuthGuard("ENTERTAINMENT");
  if (!ready) return null;
  return (
    <PartnerShell>
      <EditAudition />
    </PartnerShell>
  );
}

function EditAudition() {
  const router = useRouter();
  const me = usePartnerMe();
  const { id } = useParams<{ id: string }>();
  const [audition, setAudition] = useState<PartnerAudition | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    getPartnerAudition(Number(id))
      .then((a) => {
        // 승인된 오디션은 읽기 전용 → 상세로
        if (a.approvalStatus === "APPROVED") router.replace(`/partner/auditions/${a.id}`);
        else setAudition(a);
      })
      .catch((e) => setError(e?.message ?? "오디션을 불러오지 못했어요."));
  }, [id, router]);

  return (
    <div className={ps.page}>
      <div style={{ marginBottom: 22 }}>
        <div style={{ fontSize: 12, fontWeight: 800, letterSpacing: "0.14em", color: "#8a38f5" }}>EDIT AUDITION</div>
        <h1 style={{ fontSize: 26, fontWeight: 850, letterSpacing: -0.8, margin: "6px 0 4px" }}>오디션 수정</h1>
        <p style={{ fontSize: 13.5, color: "var(--admin-ink-2)", margin: 0 }}>수정해서 제출하면 다시 심사 대기 상태가 돼요.</p>
      </div>
      {error ? (
        <div style={{ height: 240, display: "grid", placeItems: "center", color: "var(--admin-red-ink)", fontSize: 14 }}>{error}</div>
      ) : !audition ? (
        <div style={{ height: 240, display: "grid", placeItems: "center", color: "var(--admin-ink-3)", fontSize: 14 }}>불러오는 중…</div>
      ) : (
        <PartnerAuditionForm
          initial={audition}
          companyName={me?.companyName ?? ""}
          onSaved={(a) => router.replace(`/partner/auditions/${a.id}`)}
          onCancel={() => router.push(`/partner/auditions/${audition.id}`)}
        />
      )}
    </div>
  );
}
