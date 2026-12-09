"use client";

import React, { useEffect, useState } from "react";
import AdminShell from "@/components/admin/AdminShell";
import PageShell from "@/components/admin/PageShell";
import { useAdminAuthGuard } from "@/components/admin/useAdminAuthGuard";
import ApplicationsTab from "./ApplicationsTab";
import AuditionReviewTab from "./AuditionReviewTab";
import PartnersTab from "./PartnersTab";
import PassesTab from "./PassesTab";

type Tab = "applications" | "auditions" | "partners" | "passes";
const TABS: { id: Tab; label: string }[] = [
  { id: "applications", label: "가입 신청" },
  { id: "auditions", label: "오디션 심사" },
  { id: "partners", label: "엔터사 목록" },
  { id: "passes", label: "합격자 모니터링" },
];

// ZIGG 관리자 — 엔터사 가입 승인·오디션 심사·모니터링
export default function EntertainmentAdminPage() {
  const ready = useAdminAuthGuard();
  const [tab, setTab] = useState<Tab>("applications");

  // ?tab= 으로 탭 유지 (새로고침·링크 공유)
  useEffect(() => {
    const t = new URLSearchParams(window.location.search).get("tab") as Tab | null;
    if (t && TABS.some((x) => x.id === t)) setTab(t);
  }, []);
  const changeTab = (t: Tab) => {
    setTab(t);
    const url = new URL(window.location.href);
    url.searchParams.set("tab", t);
    window.history.replaceState(null, "", url.toString());
  };

  if (!ready) return null;

  return (
    <AdminShell>
      <PageShell
        eyebrow="엔터사 관리"
        title="엔터사 파트너"
        subtitle="partner.achoom-zigg.com 에서 가입한 엔터사의 가입·오디션을 심사하고 합격 결과를 확인해요."
      >
        <div
          style={{
            display: "flex",
            gap: 4,
            borderBottom: "1px solid var(--admin-border)",
            marginBottom: 20,
            overflowX: "auto",
          }}
        >
          {TABS.map((t) => {
            const active = t.id === tab;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => changeTab(t.id)}
                style={{
                  height: 42,
                  padding: "0 16px",
                  fontSize: 14,
                  fontWeight: active ? 700 : 600,
                  color: active ? "var(--admin-ink)" : "var(--admin-ink-2)",
                  borderBottom: `2px solid ${active ? "var(--admin-blue)" : "transparent"}`,
                  marginBottom: -1,
                  whiteSpace: "nowrap",
                  background: "transparent",
                  flexShrink: 0,
                }}
              >
                {t.label}
              </button>
            );
          })}
        </div>
        {tab === "applications" && <ApplicationsTab />}
        {tab === "auditions" && <AuditionReviewTab />}
        {tab === "partners" && <PartnersTab />}
        {tab === "passes" && <PassesTab />}
      </PageShell>
    </AdminShell>
  );
}
