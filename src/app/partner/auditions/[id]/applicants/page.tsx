"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { useAdminAuthGuard } from "@/components/admin/useAdminAuthGuard";
import AdminIcon from "@/components/admin/AdminIcon";
import PartnerShell, { partnerStyles as ps } from "@/components/partner/PartnerShell";
import StatusBadge from "@/components/partner/StatusBadge";
import PassApplicantCard from "@/components/partner/PassApplicantCard";
import PassApplicantModal from "@/components/partner/PassApplicantModal";
import PassFinalizeModal from "@/components/pass/PassFinalizeModal";
import { fmtDateTime, nfmt, periodText } from "@/components/partner/format";
import { finalizePartnerPass, getPartnerApplicants, getPartnerAudition, setPartnerPassCandidate } from "@/apis/partner";
import { PartnerAudition, PassApplicant, PassFilter } from "@/types/partner";

const PAGE_SIZE = 12;
const TABS: { id: PassFilter; label: string }[] = [
  { id: "all", label: "전체" },
  { id: "candidate", label: "합격 후보" },
  { id: "passed", label: "합격" },
];
const POSITIONS = [
  { id: "", label: "전체 포지션" },
  { id: "Vocal", label: "보컬" },
  { id: "Dance", label: "댄스" },
  { id: "Rap", label: "랩" },
];

export default function PartnerApplicantsPage() {
  const ready = useAdminAuthGuard("ENTERTAINMENT");
  if (!ready) return null;
  return (
    <PartnerShell>
      <Applicants />
    </PartnerShell>
  );
}

function Applicants() {
  const router = useRouter();
  const { id } = useParams<{ id: string }>();
  const auditionId = Number(id);

  const [audition, setAudition] = useState<PartnerAudition | null>(null);
  const [auditionError, setAuditionError] = useState<string | null>(null);
  const [candidateCount, setCandidateCount] = useState(0);

  const [filter, setFilter] = useState<PassFilter>("all");
  const [position, setPosition] = useState("");
  const [query, setQuery] = useState("");
  const [debounced, setDebounced] = useState("");

  const [items, setItems] = useState<PassApplicant[]>([]);
  const [page, setPage] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(false);
  const [busyIds, setBusyIds] = useState<Set<number>>(new Set());
  const [selectedId, setSelectedId] = useState<number | null>(null);

  const [finalizeOpen, setFinalizeOpen] = useState(false);
  const [finalizing, setFinalizing] = useState(false);
  const [justFinalized, setJustFinalized] = useState(false);

  const reqRef = useRef(0);
  const fetchingRef = useRef(false);
  const sentinelRef = useRef<HTMLDivElement | null>(null);

  const finalized = !!audition?.passFinalizedAt;

  const loadAudition = useCallback(() => {
    return getPartnerAudition(auditionId)
      .then((a) => {
        setAudition(a);
        setCandidateCount(a.passCandidateCount ?? 0);
      })
      .catch((e) => setAuditionError(e?.message ?? "오디션을 불러오지 못했어요."));
  }, [auditionId]);

  useEffect(() => {
    loadAudition();
  }, [loadAudition]);

  useEffect(() => {
    const t = setTimeout(() => setDebounced(query.trim()), 300);
    return () => clearTimeout(t);
  }, [query]);

  const fetchPage = useCallback(
    async (p: number, replace: boolean) => {
      if (fetchingRef.current && !replace) return;
      fetchingRef.current = true;
      const req = ++reqRef.current;
      setLoading(true);
      try {
        const data = await getPartnerApplicants({
          auditionId,
          page: p,
          size: PAGE_SIZE,
          name: debounced || undefined,
          desiredPosition: position || undefined,
          filter,
        });
        if (req !== reqRef.current) return;
        setTotalPages(data.totalPages);
        setTotal(data.totalElements);
        setPage(p);
        setItems((prev) => {
          if (replace) return data.content;
          // 뒤에 붙이기만 (중복 제거) — 기존 카드는 그대로
          const seen = new Set(prev.map((x) => x.id));
          return [...prev, ...data.content.filter((x) => !seen.has(x.id))];
        });
      } catch (e) {
        console.error("지원자 조회 실패", e);
      } finally {
        if (req === reqRef.current) {
          setLoading(false);
          fetchingRef.current = false;
        }
      }
    },
    [auditionId, debounced, position, filter]
  );

  // 승인된 오디션만 지원자 조회
  const canList = audition?.approvalStatus === "APPROVED";
  useEffect(() => {
    if (!canList) return;
    setItems([]);
    setPage(0);
    setTotalPages(1);
    fetchPage(0, true);
  }, [canList, fetchPage]);

  // 하단 센티넬이 보이면 다음 페이지 (스크롤 핸들러 setState 없음)
  const hasMore = page + 1 < totalPages;
  useEffect(() => {
    const el = sentinelRef.current;
    if (!el || !hasMore) return;
    const io = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting && !fetchingRef.current) fetchPage(page + 1, false);
      },
      { rootMargin: "600px 0px" }
    );
    io.observe(el);
    return () => io.disconnect();
  }, [hasMore, page, fetchPage]);

  const toggleCandidate = useCallback(
    async (a: PassApplicant) => {
      setBusyIds((s) => new Set(s).add(a.id));
      try {
        const updated = await setPartnerPassCandidate(auditionId, a.id, !a.passCandidate);
        const next = updated?.id ? updated : { ...a, passCandidate: !a.passCandidate };
        // 목록에서 빼지 않고 상태만 바꾼다 (카드가 사라지며 화면이 튀지 않게)
        setItems((prev) => prev.map((x) => (x.id === a.id ? { ...x, ...next } : x)));
        if (next.passCandidate !== a.passCandidate) setCandidateCount((c) => Math.max(0, c + (next.passCandidate ? 1 : -1)));
      } catch (e) {
        alert((e as { message?: string })?.message ?? "변경에 실패했어요.");
      } finally {
        setBusyIds((s) => {
          const n = new Set(s);
          n.delete(a.id);
          return n;
        });
      }
    },
    [auditionId]
  );

  const openApplicant = useCallback((a: PassApplicant) => setSelectedId(a.id), []);
  const selectedIdx = selectedId == null ? -1 : items.findIndex((x) => x.id === selectedId);
  const selected = selectedIdx >= 0 ? items[selectedIdx] : null;
  const closeModal = useCallback(() => setSelectedId(null), []);
  const goPrev = selectedIdx > 0 ? () => setSelectedId(items[selectedIdx - 1].id) : undefined;
  const goNext = selectedIdx >= 0 && selectedIdx < items.length - 1 ? () => setSelectedId(items[selectedIdx + 1].id) : undefined;

  const doFinalize = async () => {
    setFinalizing(true);
    try {
      await finalizePartnerPass(auditionId);
      setFinalizeOpen(false);
      setJustFinalized(true);
      await loadAudition();
      // 연락처가 공개된 합격자부터 보여준다
      setFilter("passed");
    } catch (e) {
      alert((e as { message?: string })?.message ?? "오디션 마무리에 실패했어요. 다시 시도해 주세요.");
    } finally {
      setFinalizing(false);
    }
  };

  if (auditionError || !audition) {
    return (
      <div className={ps.page}>
        <div style={{ height: 320, display: "grid", placeItems: "center", color: auditionError ? "var(--admin-red-ink)" : "var(--admin-ink-3)", fontSize: 14 }}>
          {auditionError ?? "불러오는 중…"}
        </div>
      </div>
    );
  }

  return (
    <>
      <section className={ps.hero}>
        <div className={ps.heroInner} style={{ paddingBottom: 30 }}>
          <button
            type="button"
            onClick={() => router.push(`/partner/auditions/${audition.id}`)}
            style={{ display: "inline-flex", alignItems: "center", gap: 4, fontSize: 13, fontWeight: 600, color: "rgba(255,255,255,.65)", background: "transparent", marginBottom: 14 }}
          >
            <AdminIcon name="chevronLeft_white" size={14} opacity={0.7} /> 오디션 정보
          </button>
          <div style={{ display: "flex", alignItems: "flex-end", gap: 16, flexWrap: "wrap" }}>
            <div style={{ flex: "1 1 280px", minWidth: 0 }}>
              <StatusBadge status={audition.approvalStatus} passFinalized={finalized} />
              <h1 style={{ fontSize: 26, fontWeight: 850, letterSpacing: -0.8, margin: "8px 0 4px", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }} title={audition.title}>
                {audition.title}
              </h1>
              <div style={{ fontSize: 13.5, color: "rgba(255,255,255,.7)" }}>
                지원자 {nfmt(audition.applicationCount)}명 · {periodText(audition)}
              </div>
            </div>
            {canList && (
              <div style={{ display: "flex", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
                <div style={{ padding: "8px 14px", borderRadius: 12, background: "rgba(255,255,255,.08)", border: "1px solid rgba(255,255,255,.12)", fontSize: 12.5, color: "rgba(255,255,255,.75)" }}>
                  {finalized ? "최종 합격" : "합격 후보"}{" "}
                  <b style={{ color: "#fff", fontSize: 16, fontVariantNumeric: "tabular-nums" }}>
                    {nfmt(finalized ? audition.passedCount : candidateCount)}
                  </b>
                  명
                </div>
                {!finalized && (
                  <button
                    type="button"
                    onClick={() => setFinalizeOpen(true)}
                    style={{
                      height: 48,
                      padding: "0 22px",
                      borderRadius: 14,
                      fontSize: 14.5,
                      fontWeight: 800,
                      color: "#fff",
                      background: "linear-gradient(100deg, #8a38f5, #5b5cf6 55%, #2f8cf0)",
                      boxShadow: "0 14px 34px -14px rgba(138,56,245,.95)",
                      display: "inline-flex",
                      alignItems: "center",
                      gap: 8,
                    }}
                  >
                    <AdminIcon name="gradient_check" size={16} style={{ filter: "brightness(0) invert(1)" }} />
                    오디션 마무리
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      </section>

      <div className={ps.page}>
        {!canList ? (
          <div style={{ height: 280, display: "grid", placeItems: "center", textAlign: "center", color: "var(--admin-ink-2)", fontSize: 14, background: "#fff", border: "1px solid var(--admin-border)", borderRadius: 18 }}>
            승인된 오디션만 지원자를 볼 수 있어요.
          </div>
        ) : (
          <>
            {finalized && (
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 12,
                  padding: "14px 18px",
                  marginBottom: 16,
                  borderRadius: 16,
                  background: "linear-gradient(120deg, #f3eeff, #eaf4ff)",
                  border: "1px solid #ddd0ff",
                }}
              >
                <span style={{ width: 34, height: 34, borderRadius: 11, background: "#8a38f5", display: "grid", placeItems: "center", flexShrink: 0 }}>
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                    <path d="M5 12.5l4.5 4.5L19 7.5" />
                  </svg>
                </span>
                <div style={{ minWidth: 0 }}>
                  <div style={{ fontSize: 14.5, fontWeight: 800, color: "#4b2a99" }}>
                    합격이 확정되었어요 · 지원자에게 알림이 발송되고 ZIGG 운영팀에 전달되었어요
                  </div>
                  <div style={{ fontSize: 12.5, color: "var(--admin-ink-2)", marginTop: 2 }}>
                    {fmtDateTime(audition.passFinalizedAt)} 확정 · 합격자 {nfmt(audition.passedCount)}명의 연락처가 공개됐어요
                    {justFinalized ? " · 방금 마무리했어요" : ""}
                  </div>
                </div>
              </div>
            )}

            {/* 필터 바 */}
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: 10,
                flexWrap: "wrap",
                padding: "12px 14px",
                background: "#fff",
                border: "1px solid var(--admin-border)",
                borderRadius: 14,
                marginBottom: 16,
                position: "sticky",
                top: 72,
                zIndex: 5,
              }}
            >
              <Seg options={TABS.map((t) => ({ id: t.id, label: t.label }))} value={filter} onChange={(v) => setFilter(v as PassFilter)} />
              <Seg options={POSITIONS} value={position} onChange={setPosition} />
              <div style={{ display: "flex", alignItems: "center", gap: 8, flex: "1 1 180px", minWidth: 160, height: 36, padding: "0 12px", background: "#f3f3f6", borderRadius: 9 }}>
                <AdminIcon name="search" size={14} opacity={0.5} />
                <input
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="이름으로 검색"
                  style={{ flex: 1, minWidth: 0, border: 0, background: "transparent", outline: "none", fontSize: 16 }}
                />
              </div>
              <span style={{ fontSize: 12.5, color: "var(--admin-ink-2)", whiteSpace: "nowrap" }}>
                <b style={{ color: "var(--admin-ink)", fontVariantNumeric: "tabular-nums" }}>{nfmt(total)}</b>명
              </span>
            </div>

            {items.length === 0 ? (
              <div style={{ height: 360, display: "grid", placeItems: "center", color: "var(--admin-ink-3)", fontSize: 14, background: "#fff", border: "1px solid var(--admin-border)", borderRadius: 18 }}>
                {loading
                  ? "불러오는 중…"
                  : filter === "candidate"
                  ? "아직 합격 후보가 없어요. 카드의 '후보로 선택'을 눌러보세요."
                  : filter === "passed"
                  ? finalized
                    ? "합격자 없이 마무리된 오디션이에요."
                    : "오디션을 마무리하면 합격자가 여기에 보여요."
                  : "조건에 맞는 지원자가 없어요."}
              </div>
            ) : (
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(176px, 1fr))", gap: 14 }}>
                {items.map((a) => (
                  <PassApplicantCard
                    key={a.id}
                    applicant={a}
                    finalized={finalized}
                    busy={busyIds.has(a.id)}
                    onOpen={openApplicant}
                    onToggleCandidate={toggleCandidate}
                  />
                ))}
              </div>
            )}
            {/* 하단 상태줄 — 항상 같은 높이 */}
            <div ref={sentinelRef} style={{ height: 72, display: "grid", placeItems: "center", color: "var(--admin-ink-3)", fontSize: 13 }}>
              {items.length > 0 ? (loading ? "불러오는 중…" : hasMore ? "" : `마지막 지원자예요 · 총 ${nfmt(total)}명`) : ""}
            </div>
          </>
        )}
      </div>

      <PassApplicantModal
        applicant={selected}
        finalized={finalized}
        busy={selected ? busyIds.has(selected.id) : false}
        onClose={closeModal}
        onPrev={goPrev}
        onNext={goNext}
        onToggleCandidate={toggleCandidate}
      />

      <PassFinalizeModal
        open={finalizeOpen}
        auditionTitle={audition.title}
        candidateCount={candidateCount}
        busy={finalizing}
        onConfirm={doFinalize}
        onClose={() => setFinalizeOpen(false)}
        forPartner
      />
    </>
  );
}

function Seg({ options, value, onChange }: { options: { id: string; label: string }[]; value: string; onChange: (v: string) => void }) {
  return (
    <div style={{ display: "flex", gap: 3, padding: 3, background: "#f3f3f6", borderRadius: 10, flexShrink: 0, maxWidth: "100%", overflowX: "auto" }}>
      {options.map((o) => {
        const active = o.id === value;
        return (
          <button
            key={o.id || "all"}
            type="button"
            onClick={() => onChange(o.id)}
            style={{
              height: 30,
              padding: "0 12px",
              borderRadius: 7,
              fontSize: 12.5,
              fontWeight: 700,
              whiteSpace: "nowrap",
              background: active ? "#fff" : "transparent",
              color: active ? "var(--admin-ink)" : "var(--admin-ink-2)",
              boxShadow: active ? "0 1px 2px rgba(0,0,0,.08)" : "none",
            }}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}
