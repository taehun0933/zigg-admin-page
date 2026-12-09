"use client";

import React, { useCallback, useEffect, useState } from "react";
import { approvePartnerApplication, getPartnerApplications, rejectPartnerApplication } from "@/apis/partnerAdmin";
import { ApprovalStatus, PartnerApplication } from "@/types/partner";
import { CompanyLogo } from "@/components/partner/PartnerShell";
import StatusBadge from "@/components/partner/StatusBadge";
import ReasonModal from "@/components/pass/ReasonModal";
import { fmtDateTime } from "@/components/partner/format";
import { STATUS_OPTIONS, SegTabs, StateBox, smallBtn } from "./shared";

const CARD_H = 296;

export default function ApplicationsTab() {
  const [status, setStatus] = useState<ApprovalStatus>("PENDING");
  const [list, setList] = useState<PartnerApplication[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [rejectTarget, setRejectTarget] = useState<PartnerApplication | null>(null);

  const load = useCallback(async (s: ApprovalStatus) => {
    setError(null);
    try {
      setList(await getPartnerApplications(s));
    } catch (e) {
      setList([]);
      setError((e as { message?: string })?.message ?? "목록을 불러오지 못했어요.");
    }
  }, []);

  useEffect(() => {
    setList(null);
    load(status);
  }, [status, load]);

  const approve = async (a: PartnerApplication) => {
    if (!window.confirm(`'${a.companyName}' 엔터사 가입을 승인할까요?\n승인 메일이 발송되고 바로 로그인할 수 있어요.`)) return;
    setBusyId(a.id);
    try {
      const updated = await approvePartnerApplication(a.id);
      // 현재 상태 탭에서 빠진다
      setList((prev) => (prev ?? []).filter((x) => x.id !== updated.id || updated.status === status));
    } catch (e) {
      alert((e as { message?: string })?.message ?? "승인에 실패했어요.");
    } finally {
      setBusyId(null);
    }
  };

  const reject = async (reason: string) => {
    if (!rejectTarget) return;
    setBusyId(rejectTarget.id);
    try {
      const updated = await rejectPartnerApplication(rejectTarget.id, reason);
      setList((prev) => (prev ?? []).filter((x) => x.id !== updated.id || updated.status === status));
      setRejectTarget(null);
    } catch (e) {
      alert((e as { message?: string })?.message ?? "반려에 실패했어요.");
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div>
      <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 16, flexWrap: "wrap" }}>
        <SegTabs options={STATUS_OPTIONS} value={status} onChange={setStatus} />
        <div style={{ flex: 1 }} />
        <span style={{ fontSize: 12.5, color: "var(--admin-ink-2)" }}>
          <b style={{ color: "var(--admin-ink)" }}>{list?.length ?? 0}</b>건
        </span>
      </div>

      {list === null ? (
        <StateBox height={CARD_H}>불러오는 중…</StateBox>
      ) : error ? (
        <StateBox height={CARD_H} tone="error">{error}</StateBox>
      ) : list.length === 0 ? (
        <StateBox height={CARD_H}>해당 상태의 가입 신청이 없어요.</StateBox>
      ) : (
        <div className="zg-grid-3" style={{ display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))", gap: 14 }}>
          {list.map((a) => (
            <ApplicationCard
              key={a.id}
              app={a}
              busy={busyId === a.id}
              onApprove={approve}
              onReject={setRejectTarget}
            />
          ))}
        </div>
      )}

      <ReasonModal
        open={!!rejectTarget}
        title={rejectTarget?.status === "APPROVED" ? "승인 취소(반려)" : "가입 신청 반려"}
        subject={rejectTarget ? `${rejectTarget.companyName} · ${rejectTarget.email ?? ""}` : ""}
        busy={busyId != null}
        onSubmit={reject}
        onClose={() => setRejectTarget(null)}
      />
    </div>
  );
}

const ApplicationCard = React.memo(function ApplicationCard({
  app: a,
  busy,
  onApprove,
  onReject,
}: {
  app: PartnerApplication;
  busy: boolean;
  onApprove: (a: PartnerApplication) => void;
  onReject: (a: PartnerApplication) => void;
}) {
  const rows: [string, string][] = [
    ["담당자", `${a.managerName} · ${a.managerPhone}`],
    ["이메일", a.email ?? "-"],
    ["사업자번호", a.businessNumber || "-"],
    ["신청일", fmtDateTime(a.createdAt)],
  ];
  return (
    <div style={{ height: CARD_H, background: "#fff", border: "1px solid var(--admin-border)", borderRadius: 14, padding: 16, display: "flex", flexDirection: "column", gap: 10, minWidth: 0 }}>
      <div style={{ display: "flex", alignItems: "center", gap: 12, minWidth: 0 }}>
        <CompanyLogo url={a.logoUrl} name={a.companyName} size={44} />
        <div style={{ minWidth: 0, flex: 1 }}>
          <div style={{ fontSize: 15, fontWeight: 700, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }} title={a.companyName}>
            {a.companyName}
          </div>
          <div style={{ marginTop: 3 }}>
            <StatusBadge status={a.status} size="sm" />
          </div>
        </div>
      </div>
      <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
        {rows.map(([k, v]) => (
          <div key={k} style={{ display: "flex", gap: 8, fontSize: 12.5 }}>
            <span style={{ width: 64, flexShrink: 0, color: "var(--admin-ink-3)" }}>{k}</span>
            <span style={{ minWidth: 0, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }} title={v}>
              {v}
            </span>
          </div>
        ))}
      </div>
      {/* 소개 2줄 고정 */}
      <div
        title={a.introduction ?? ""}
        style={{
          height: 38,
          fontSize: 12.5,
          lineHeight: "19px",
          color: a.introduction ? "var(--admin-ink-2)" : "var(--admin-ink-3)",
          overflow: "hidden",
          display: "-webkit-box",
          WebkitLineClamp: 2,
          WebkitBoxOrient: "vertical",
        }}
      >
        {a.introduction || "회사 소개 없음"}
      </div>
      {/* 반려 사유 자리 — 없어도 유지 */}
      <div
        title={a.rejectReason ?? ""}
        style={{ height: 18, fontSize: 12, fontWeight: 600, color: "var(--admin-red-ink)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}
      >
        {a.status === "REJECTED" ? `반려 사유: ${a.rejectReason || "사유 없음"}` : ""}
      </div>
      <div style={{ flex: 1 }} />
      <div style={{ display: "flex", gap: 8, justifyContent: "flex-end", flexWrap: "wrap" }}>
        {a.status !== "REJECTED" && (
          <button type="button" style={smallBtn("reject")} disabled={busy} onClick={() => onReject(a)}>
            {a.status === "APPROVED" ? "승인 취소" : "반려"}
          </button>
        )}
        {a.status !== "APPROVED" && (
          <button type="button" style={{ ...smallBtn("approve"), opacity: busy ? 0.6 : 1 }} disabled={busy} onClick={() => onApprove(a)}>
            {busy ? "처리 중…" : "승인"}
          </button>
        )}
      </div>
    </div>
  );
});
