"use client";

import React from "react";
import { useRouter } from "next/navigation";
import { useAdminAuthGuard } from "@/components/admin/useAdminAuthGuard";
import PartnerShell, { partnerStyles as ps, usePartnerMe } from "@/components/partner/PartnerShell";
import PartnerAuditionForm from "@/components/partner/PartnerAuditionForm";

export default function PartnerAuditionNewPage() {
  const ready = useAdminAuthGuard("ENTERTAINMENT");
  if (!ready) return null;
  return (
    <PartnerShell>
      <NewAudition />
    </PartnerShell>
  );
}

function NewAudition() {
  const router = useRouter();
  const me = usePartnerMe();
  return (
    <div className={ps.page}>
      <PageHead kicker="NEW AUDITION" title="새 오디션 만들기" sub="기본 정보를 채우고 소개 페이지를 꾸민 뒤 심사를 요청하세요." />
      <PartnerAuditionForm
        companyName={me?.companyName ?? ""}
        onSaved={(a) => router.replace(`/partner/auditions/${a.id}`)}
        onCancel={() => router.push("/partner")}
      />
    </div>
  );
}

function PageHead({ kicker, title, sub }: { kicker: string; title: string; sub?: string }) {
  return (
    <div style={{ marginBottom: 22 }}>
      <div style={{ fontSize: 12, fontWeight: 800, letterSpacing: "0.14em", color: "#8a38f5" }}>{kicker}</div>
      <h1 style={{ fontSize: 26, fontWeight: 850, letterSpacing: -0.8, margin: "6px 0 4px" }}>{title}</h1>
      {sub && <p style={{ fontSize: 13.5, color: "var(--admin-ink-2)", margin: 0 }}>{sub}</p>}
    </div>
  );
}
