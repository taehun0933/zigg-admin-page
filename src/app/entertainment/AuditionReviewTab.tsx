"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { approvePartnerAudition, getPartnerAuditionsForReview, rejectPartnerAudition } from "@/apis/partnerAdmin";
import { ApprovalStatus, PartnerAudition } from "@/types/partner";
import StatusBadge from "@/components/partner/StatusBadge";
import IntroPreview from "@/components/intro/IntroPreview";
import { fromIntroBlocks } from "@/components/intro/introBlocks";
import ReasonModal from "@/components/pass/ReasonModal";
import { fmtDateTime, nfmt, periodText } from "@/components/partner/format";
import { STATUS_OPTIONS, SegTabs, StateBox, smallBtn } from "./shared";

// 목록·상세 패널 높이 고정 (선택을 바꿔도 화면 크기 그대로, 안쪽 스크롤)
const PANEL_H = 720;

export default function AuditionReviewTab() {
  const [status, setStatus] = useState<ApprovalStatus>("PENDING");
  const [list, setList] = useState<PartnerAudition[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [rejectOpen, setRejectOpen] = useState(false);

  const load = useCallback(async (s: ApprovalStatus) => {
    setError(null);
    try {
      const data = await getPartnerAuditionsForReview(s);
      setList(data);
      setSelectedId((cur) => (cur != null && data.some((a) => a.id === cur) ? cur : data[0]?.id ?? null));
    } catch (e) {
      setList([]);
      setError((e as { message?: string })?.message ?? "목록을 불러오지 못했어요.");
    }
  }, []);

  useEffect(() => {
    setList(null);
    load(status);
  }, [status, load]);

  const selected = list?.find((a) => a.id === selectedId) ?? null;
  const blocks = useMemo(() => fromIntroBlocks(selected?.introBlocks), [selected]);

  const afterDecision = (updated: PartnerAudition) => {
    const next = (list ?? [])
      .filter((x) => x.id !== updated.id || updated.approvalStatus === status)
      .map((x) => (x.id === updated.id ? updated : x));
    setList(next);
    if (!next.some((x) => x.id === selectedId)) setSelectedId(next[0]?.id ?? null);
  };

  const approve = async () => {
    if (!selected) return;
    if (!window.confirm(`'${selected.title}' 오디션을 승인할까요?\n앱에 바로 공개되고 엔터사에 메일이 발송돼요.`)) return;
    setBusy(true);
    try {
      afterDecision(await approvePartnerAudition(selected.id));
    } catch (e) {
      alert((e as { message?: string })?.message ?? "승인에 실패했어요.");
    } finally {
      setBusy(false);
    }
  };

  const reject = async (reason: string) => {
    if (!selected) return;
    setBusy(true);
    try {
      afterDecision(await rejectPartnerAudition(selected.id, reason));
      setRejectOpen(false);
    } catch (e) {
      alert((e as { message?: string })?.message ?? "반려에 실패했어요.");
    } finally {
      setBusy(false);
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
        <StateBox height={PANEL_H}>불러오는 중…</StateBox>
      ) : error ? (
        <StateBox height={PANEL_H} tone="error">{error}</StateBox>
      ) : list.length === 0 ? (
        <StateBox height={PANEL_H}>{status === "PENDING" ? "심사 대기 중인 엔터사 오디션이 없어요." : "해당 상태의 오디션이 없어요."}</StateBox>
      ) : (
        <div className="zg-split" style={{ display: "grid", gridTemplateColumns: "320px minmax(0, 1fr)", gap: 14 }}>
          {/* 목록 */}
          <div style={{ height: PANEL_H, overflowY: "auto", background: "#fff", border: "1px solid var(--admin-border)", borderRadius: 14, padding: 6 }}>
            {list.map((a) => (
              <ReviewRow key={a.id} audition={a} active={a.id === selectedId} onSelect={setSelectedId} />
            ))}
          </div>

          {/* 상세 */}
          <div style={{ height: PANEL_H, background: "#fff", border: "1px solid var(--admin-border)", borderRadius: 14, display: "flex", flexDirection: "column", minWidth: 0 }}>
            {!selected ? (
              <div style={{ flex: 1, display: "grid", placeItems: "center", color: "var(--admin-ink-3)", fontSize: 13.5 }}>왼쪽에서 오디션을 고르세요.</div>
            ) : (
              <>
                <div style={{ padding: "14px 18px", borderBottom: "1px solid var(--admin-border)", display: "flex", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
                  <div style={{ minWidth: 0, flex: "1 1 240px" }}>
                    <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
                      <StatusBadge status={selected.approvalStatus} passFinalized={!!selected.passFinalizedAt} size="sm" />
                      <span style={{ fontSize: 12, color: "var(--admin-ink-3)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                        {selected.partnerCompanyName ?? selected.company}
                      </span>
                    </div>
                    <div style={{ fontSize: 17, fontWeight: 700, marginTop: 4, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }} title={selected.title}>
                      {selected.title}
                    </div>
                  </div>
                  <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                    {selected.approvalStatus !== "REJECTED" && (
                      <button type="button" style={smallBtn("reject")} disabled={busy} onClick={() => setRejectOpen(true)}>
                        반려
                      </button>
                    )}
                    {selected.approvalStatus !== "APPROVED" && (
                      <button type="button" style={{ ...smallBtn("approve"), opacity: busy ? 0.6 : 1 }} disabled={busy} onClick={approve}>
                        {busy ? "처리 중…" : "승인하고 앱에 공개"}
                      </button>
                    )}
                  </div>
                </div>
                <div style={{ flex: 1, minHeight: 0, overflowY: "auto", padding: 18 }}>
                  <div className="zg-split" style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr) 340px", gap: 20, alignItems: "start" }}>
                    <div style={{ display: "flex", flexDirection: "column", gap: 12, minWidth: 0 }}>
                      <div
                        title={selected.rejectReason ?? ""}
                        style={{
                          height: 36,
                          display: "flex",
                          alignItems: "center",
                          padding: "0 12px",
                          borderRadius: 10,
                          fontSize: 12.5,
                          fontWeight: 600,
                          whiteSpace: "nowrap",
                          overflow: "hidden",
                          textOverflow: "ellipsis",
                          background: selected.approvalStatus === "REJECTED" ? "var(--admin-red-tint)" : "#f6f6f9",
                          color: selected.approvalStatus === "REJECTED" ? "var(--admin-red-ink)" : "var(--admin-ink-3)",
                        }}
                      >
                        {selected.approvalStatus === "REJECTED"
                          ? `반려 사유: ${selected.rejectReason || "사유 없음"}`
                          : selected.approvalStatus === "APPROVED"
                          ? "앱에 공개 중인 오디션이에요."
                          : "소개 페이지에 부적절한 내용이 없는지 확인해 주세요."}
                      </div>
                      {[
                        ["엔터사", selected.partnerCompanyName ?? "-"],
                        ["주최 표기", selected.company],
                        ["모집 기간", periodText(selected)],
                        ["지원 자격", selected.qualification || "-"],
                        ["테마 색", selected.themeColor || "-"],
                        ["소개 블록", `${selected.introBlocks?.length ?? 0}개`],
                        ["지원자", `${nfmt(selected.applicationCount)}명`],
                        ["합격", selected.passFinalizedAt ? `${nfmt(selected.passedCount)}명 · ${fmtDateTime(selected.passFinalizedAt)}` : "마무리 전"],
                        ["등록일", fmtDateTime(selected.createdAt)],
                      ].map(([k, v]) => (
                        <div key={k} style={{ display: "flex", gap: 12, fontSize: 13, paddingBottom: 10, borderBottom: "1px solid var(--admin-border)" }}>
                          <span style={{ width: 76, flexShrink: 0, color: "var(--admin-ink-3)", fontWeight: 600 }}>{k}</span>
                          <span style={{ minWidth: 0, wordBreak: "keep-all", display: "inline-flex", alignItems: "center", gap: 6 }}>
                            {k === "테마 색" && selected.themeColor && (
                              <span style={{ width: 12, height: 12, borderRadius: 4, background: selected.themeColor }} />
                            )}
                            {v}
                          </span>
                        </div>
                      ))}
                    </div>
                    <IntroPreview
                      header={{
                        title: selected.title,
                        company: selected.company,
                        thumbnailUrl: selected.thumbnail?.imageKey,
                        period: periodText(selected),
                        qualification: selected.qualification,
                      }}
                      blocks={blocks}
                      themeColor={selected.themeColor}
                      height={620}
                    />
                  </div>
                </div>
              </>
            )}
          </div>
        </div>
      )}

      <ReasonModal
        open={rejectOpen}
        title="오디션 반려"
        subject={selected ? `${selected.partnerCompanyName ?? selected.company} · ${selected.title}` : ""}
        busy={busy}
        onSubmit={reject}
        onClose={() => setRejectOpen(false)}
      />
    </div>
  );
}

const ReviewRow = React.memo(function ReviewRow({
  audition: a,
  active,
  onSelect,
}: {
  audition: PartnerAudition;
  active: boolean;
  onSelect: (id: number) => void;
}) {
  return (
    <button
      type="button"
      onClick={() => onSelect(a.id)}
      style={{
        width: "100%",
        height: 76,
        display: "flex",
        alignItems: "center",
        gap: 10,
        padding: "0 10px",
        borderRadius: 10,
        textAlign: "left",
        background: active ? "var(--admin-blue-tint)" : "transparent",
      }}
    >
      <div style={{ width: 52, height: 52, borderRadius: 10, overflow: "hidden", background: "#f0f0f4", flexShrink: 0 }}>
        {a.thumbnail?.imageKey && (
          <img src={a.thumbnail.imageKey} alt="" loading="lazy" style={{ width: "100%", height: "100%", objectFit: "cover" }} />
        )}
      </div>
      <div style={{ minWidth: 0, flex: 1 }}>
        <div style={{ fontSize: 11.5, color: "var(--admin-ink-3)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
          {a.partnerCompanyName ?? a.company}
        </div>
        <div style={{ fontSize: 13.5, fontWeight: 700, color: active ? "var(--admin-blue)" : "var(--admin-ink)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }} title={a.title}>
          {a.title}
        </div>
        <div style={{ fontSize: 11.5, color: "var(--admin-ink-3)" }}>{fmtDateTime(a.createdAt)}</div>
      </div>
    </button>
  );
});
