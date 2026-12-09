"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import AdminShell from "@/components/admin/AdminShell";
import AdminIcon from "@/components/admin/AdminIcon";
import { useAdminAuthGuard } from "@/components/admin/useAdminAuthGuard";
import { useIsMobile } from "@/components/admin/useIsMobile";
import { adminCardStyle, btnPrimary, btnSecondary } from "@/components/admin/PageShell";
import ApplicantDetailModal from "@/components/ApplicantDetailModal";
import {
  AuditionFilterType,
  getAuditionDetail,
  getAuditionInfo,
  getAuditions,
  scrapApplicant,
  deleteScrapApplicant,
  likeApplicant,
  deleteLikeApplicant,
} from "@/apis/audition";
import { AuditionProfileType } from "@/types/audition";
import { finalizeAuditionFeedbacks } from "@/apis/feedback";
import { countryNameKo } from "@/utils/countryName";
import { cdnImage, cdnImgError } from "@/utils/cdnImage";
import { Audition } from "@/app/audition/page";
import HelpDot from "@/components/admin/HelpDot";
import PassFinalizeModal from "@/components/pass/PassFinalizeModal";
import { StarIcon } from "@/components/partner/PassApplicantCard";
import { finalizeAdminAuditionPass, setAdminPassCandidate } from "@/apis/partnerAdmin";

const nfmt = (n: number) => n.toLocaleString("ko-KR");
// Sticky 영역 합산(탑바 60 + 칩/필터 sticky 약 132). 스크롤 점프·인덱스 계산 시 사용.
const STICKY_OFFSET = 200;

interface FilterOpt {
  id: AuditionFilterType;
  label: string;
}
const FILTERS: FilterOpt[] = [
  { id: "all", label: "모두" },
  { id: "scrap", label: "북마크" },
  { id: "like", label: "합격자" },
  { id: "acceptFeedback", label: "피드백 수락" },
  { id: "passCandidate", label: "합격 후보" },
  { id: "passed", label: "최종 합격" },
];

const CHIP_COLORS = ["#007aff", "#2dbd6f", "#cc7a00", "#c0337a", "#6b3ec9", "#1a1a1f"];

// 포지션 필터 — 지원서(client-reactNative AuditionApplicationScreen)에서
// desiredPosition 은 Vocal/Dance/Rap 3개 고정 영문값만 전송된다. 서버에서 필터링.
type PosKey = "all" | "Vocal" | "Dance" | "Rap";
const POSITIONS: { id: PosKey; label: string }[] = [
  { id: "all", label: "전체 포지션" },
  { id: "Vocal", label: "보컬" },
  { id: "Dance", label: "댄스" },
  { id: "Rap", label: "랩" },
];

type RailTab = "scrap" | "like";

const AuditionDetailPage: React.FC = () => {
  const router = useRouter();
  const params = useParams<{ id: string }>();
  const id = Number(params?.id);
  const ready = useAdminAuthGuard();
  const isMobile = useIsMobile();

  // chip selector
  const [auditions, setAuditions] = useState<Audition[]>([]);

  // list state
  const [content, setContent] = useState<AuditionProfileType[]>([]);
  const [pageNum, setPageNum] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [totalElements, setTotalElements] = useState(0);
  const [loading, setLoading] = useState(false);
  const [filter, setFilter] = useState<AuditionFilterType>("all");
  const [posFilter, setPosFilter] = useState<PosKey>("all");
  const [query, setQuery] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");
  const [currentIdx, setCurrentIdx] = useState(1);

  // rail: DB-backed lists
  const [scrapList, setScrapList] = useState<AuditionProfileType[]>([]);
  const [likeList, setLikeList] = useState<AuditionProfileType[]>([]);
  const [railTab, setRailTab] = useState<RailTab>("scrap");

  const [selected, setSelected] = useState<AuditionProfileType | null>(null);

  // 피드백 마무리하기(일괄 공개) — 서버 값은 오디션 상세에서 조회, 성공 후엔 로컬로 즉시 반영
  const [finalizing, setFinalizing] = useState(false);
  const [localFinalizedAt, setLocalFinalizedAt] = useState<string | null>(null);
  // undefined = 아직 모름(버튼 비활성), null = 마무리 전, string = 마무리 시각
  const [serverFinalizedAt, setServerFinalizedAt] = useState<
    string | null | undefined
  >(undefined);

  // 합격 확정(오디션 마무리) — 되돌릴 수 없음. 후보 수는 토글할 때마다 로컬 반영
  const [passFinalizedAt, setPassFinalizedAt] = useState<string | null>(null);
  const [passCandidateCount, setPassCandidateCount] = useState(0);
  const [passedCount, setPassedCount] = useState(0);
  // 엔터사 오디션은 합격을 엔터사가 확정 → 관리자는 읽기 전용 (서버도 400)
  const [partnerCompany, setPartnerCompany] = useState<string | null>(null);
  const [passFinalizeOpen, setPassFinalizeOpen] = useState(false);
  const [passFinalizing, setPassFinalizing] = useState(false);

  // 북마크 클릭 시 스크롤할 대상(아직 로드 안 됐을 수 있어 effect로 처리)
  const [scrollTarget, setScrollTarget] = useState<number | null>(null);

  const cardRefs = useRef<Record<number, HTMLDivElement | null>>({});
  // 스크롤 핸들러가 최신 카드 개수를 읽기 위한 ref (effect 재등록 없이)
  const contentLenRef = useRef(0);
  contentLenRef.current = content.length;
  // 카드 ref 등록 — 안정 콜백이라 memo 된 카드가 리렌더될 때만 호출된다
  const registerCardRef = useCallback((idx: number, el: HTMLDivElement | null) => {
    if (el) cardRefs.current[idx] = el;
    else delete cardRefs.current[idx];
  }, []);
  const fetchingRef = useRef(false);
  const lastReqRef = useRef(0);
  const loadingTargetRef = useRef(false);

  // debounce search
  useEffect(() => {
    const t = setTimeout(() => setDebouncedQuery(query.trim()), 300);
    return () => clearTimeout(t);
  }, [query]);

  // load audition list once for chips
  useEffect(() => {
    if (!ready) return;
    getAuditions()
      .then((list) => setAuditions(list ?? []))
      .catch(() => setAuditions([]));
  }, [ready]);

  const auditionsWithColor = useMemo(
    () =>
      auditions.map((a, i) => ({ ...a, color: CHIP_COLORS[i % CHIP_COLORS.length] })),
    [auditions],
  );
  const currentAudition = auditionsWithColor.find((a) => a.id === id);

  // 오디션이 바뀌면 마무리 상태를 서버(오디션 상세)에서 다시 조회
  useEffect(() => {
    if (!ready || !id) return;
    setLocalFinalizedAt(null);
    setServerFinalizedAt(undefined);
    setPassFinalizedAt(null);
    setPassCandidateCount(0);
    setPassedCount(0);
    setPartnerCompany(null);
    let cancelled = false;
    getAuditionDetail(id)
      .then((detail) => {
        if (cancelled) return;
        setServerFinalizedAt(detail.feedbackFinalizedAt ?? null);
        setPassFinalizedAt(detail.passFinalizedAt ?? null);
        setPassCandidateCount(detail.passCandidateCount ?? 0);
        setPassedCount(detail.passedCount ?? 0);
        setPartnerCompany(detail.partnerUserId != null ? detail.partnerCompanyName || "엔터사" : null);
      })
      .catch(() => {
        // 상세 조회 실패 시 칩 목록 값으로라도 동작하게 null 처리하지 않고 아래 fallback 에 맡김
        if (!cancelled) setServerFinalizedAt(undefined);
      });
    return () => {
      cancelled = true;
    };
  }, [ready, id]);

  const feedbackFinalizedAt =
    localFinalizedAt ??
    (serverFinalizedAt !== undefined
      ? serverFinalizedAt
      : currentAudition?.feedbackFinalizedAt ?? null);
  // 상세도 칩 목록도 아직 없으면 상태 미확정 → 마무리 버튼 잠금
  const finalizeStateKnown =
    localFinalizedAt !== null ||
    serverFinalizedAt !== undefined ||
    currentAudition !== undefined;

  const handleFinalizeFeedbacks = async () => {
    if (finalizing) return;
    const ok = window.confirm(
      `'${currentAudition?.title ?? "이"}' 오디션 피드백을 마무리하겠습니다!\n기본 초안과 작성 완료된 고급 피드백이 공개되고 푸시 알림이 발송됩니다. 미제출 고급 초안은 비공개로 남습니다.\n마무리 이후 기본 피드백은 즉시 전송되고, 고급 피드백은 작성 완료 시 공개됩니다.`,
    );
    if (!ok) return;
    setFinalizing(true);
    try {
      const result = await finalizeAuditionFeedbacks(id);
      setLocalFinalizedAt(result.finalizedAt);
      window.alert(
        `피드백 마무리 완료\n피드백 ${result.publishedCount}건이 공개되고 지원자 ${result.notifiedUserCount}명에게 알림이 발송됐어요.${result.pendingAdvancedCount ? `\n미제출 고급 초안 ${result.pendingAdvancedCount}건은 비공개로 남아 있어요.` : ""}`,
      );
    } catch (e: any) {
      window.alert(e?.message ?? "피드백 마무리에 실패했어요. 다시 시도해 주세요.");
    } finally {
      setFinalizing(false);
    }
  };

  const fetchPage = useCallback(
    async (page: number, replace: boolean) => {
      if (fetchingRef.current) return;
      fetchingRef.current = true;
      const reqId = ++lastReqRef.current;
      setLoading(true);
      try {
        const data = await getAuditionInfo({
          auditionId: id,
          pageNum: page,
          filter,
          name: debouncedQuery || undefined,
          desiredPosition: posFilter === "all" ? undefined : posFilter,
        });
        if (reqId !== lastReqRef.current) return;
        setTotalPages(data.totalPages);
        setTotalElements(data.totalElements);
        setContent((prev) => (replace ? data.content : [...prev, ...data.content]));
        setPageNum(page);
      } catch (e) {
        console.error("오디션 지원자 조회 실패", e);
      } finally {
        if (reqId === lastReqRef.current) setLoading(false);
        fetchingRef.current = false;
      }
    },
    [id, filter, debouncedQuery, posFilter],
  );

  // reset + fetch on filter/query/id change
  useEffect(() => {
    if (!ready || !id) return;
    setContent([]);
    setPageNum(0);
    setTotalPages(1);
    setTotalElements(0);
    window.scrollTo({ top: 0, behavior: "auto" });
    fetchPage(0, true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, id, filter, debouncedQuery, posFilter]);

  // rail data fetch (DB)
  const fetchRailLists = useCallback(async () => {
    if (!id) return;
    try {
      const [s, l] = await Promise.all([
        getAuditionInfo({ auditionId: id, pageNum: 0, filter: "scrap" }),
        getAuditionInfo({ auditionId: id, pageNum: 0, filter: "like" }),
      ]);
      setScrapList(s.content ?? []);
      setLikeList(l.content ?? []);
    } catch (e) {
      console.error("rail fetch 실패", e);
    }
  }, [id]);

  useEffect(() => {
    if (ready && id) fetchRailLists();
  }, [ready, id, fetchRailLists]);

  // 결과가 짧아서 페이지가 스크롤되지 않을 때도 다음 페이지를 자동으로 받아온다.
  // (필터 결과가 한 페이지에 다 들어가서 onScroll이 안 잡히는 케이스 보정)
  useEffect(() => {
    if (!ready || !id) return;
    if (loading || fetchingRef.current) return;
    if (pageNum + 1 >= totalPages) return;
    const doc = document.documentElement;
    if (doc.scrollHeight <= doc.clientHeight + 200) {
      fetchPage(pageNum + 1, false);
    }
  }, [content, loading, pageNum, totalPages, ready, id, fetchPage]);

  // window scroll: tracking + infinite load
  useEffect(() => {
    let raf = 0;
    const onScroll = () => {
      if (raf) return;
      raf = requestAnimationFrame(() => {
        raf = 0;
        const doc = document.documentElement;
        const sTop = window.scrollY || doc.scrollTop;

        if (
          !fetchingRef.current &&
          pageNum + 1 < totalPages &&
          sTop + doc.clientHeight > doc.scrollHeight - 600
        ) {
          fetchPage(pageNum + 1, false);
        }

        // 현재 위치: 카드 top 은 idx 순으로 단조 증가 → 이진 탐색(매 프레임 전체 카드 측정 X).
        // 값이 바뀔 때만 setState 되므로 스크롤 중 불필요한 리렌더가 없다.
        const probe = STICKY_OFFSET + 20; // viewport 기준
        let lo = 1;
        let hi = contentLenRef.current;
        let cur = 1;
        while (lo <= hi) {
          const mid = (lo + hi) >> 1;
          const ref = cardRefs.current[mid];
          if (!ref) {
            hi = mid - 1;
            continue;
          }
          if (ref.getBoundingClientRect().top <= probe) {
            cur = mid;
            lo = mid + 1;
          } else {
            hi = mid - 1;
          }
        }
        setCurrentIdx(cur);
      });
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      if (raf) cancelAnimationFrame(raf);
    };
  }, [pageNum, totalPages, fetchPage]);

  const patchContent = (appId: number, patch: Partial<AuditionProfileType>) => {
    setContent((prev) => prev.map((p) => (p.id === appId ? { ...p, ...patch } : p)));
  };

  // 카드 콜백은 상태 setter 만 쓰므로 안정 참조로 둔다 → ApplicantCard memo 가 동작
  const setScrap = useCallback(async (a: AuditionProfileType, next: boolean) => {
    try {
      const status = next
        ? await scrapApplicant({ applicationId: a.id, auditionId: a.auditionId })
        : await deleteScrapApplicant({ applicationId: a.id, auditionId: a.auditionId });
      if (status === 200) {
        patchContent(a.id, { isScrap: next });
        setSelected((prev) => (prev && prev.id === a.id ? { ...prev, isScrap: next } : prev));
        setScrapList((prev) =>
          next ? (prev.some((x) => x.id === a.id) ? prev : [{ ...a, isScrap: true }, ...prev]) : prev.filter((x) => x.id !== a.id),
        );
      }
    } catch (e) {
      console.error(e);
    }
  }, []);
  const toggleScrap = useCallback(
    (a: AuditionProfileType) => setScrap(a, !a.isScrap),
    [setScrap],
  );

  const setLikeState = useCallback(async (a: AuditionProfileType, next: boolean) => {
    try {
      const status = next
        ? await likeApplicant({ applicationId: a.id, auditionId: a.auditionId })
        : await deleteLikeApplicant({ applicationId: a.id, auditionId: a.auditionId });
      if (status === 200) {
        patchContent(a.id, { isLiked: next });
        setSelected((prev) => (prev && prev.id === a.id ? { ...prev, isLiked: next } : prev));
        setLikeList((prev) =>
          next ? (prev.some((x) => x.id === a.id) ? prev : [{ ...a, isLiked: true }, ...prev]) : prev.filter((x) => x.id !== a.id),
        );
      }
    } catch (e) {
      console.error(e);
    }
  }, []);
  const toggleLike = useCallback(
    (a: AuditionProfileType) => setLikeState(a, !a.isLiked),
    [setLikeState],
  );

  // 합격 후보 토글 — 목록에서 빼지 않고 상태만 바꾼다(화면 튐 방지)
  const togglePassCandidate = useCallback(async (a: AuditionProfileType) => {
    const next = !a.passCandidate;
    try {
      const updated = await setAdminPassCandidate(a.auditionId, a.id, next);
      const value = updated?.passCandidate ?? next;
      patchContent(a.id, { passCandidate: value });
      setSelected((prev) => (prev && prev.id === a.id ? { ...prev, passCandidate: value } : prev));
      if (value !== !!a.passCandidate) setPassCandidateCount((c) => Math.max(0, c + (value ? 1 : -1)));
    } catch (e: any) {
      window.alert(e?.message ?? "합격 후보 변경에 실패했어요.");
    }
  }, []);

  const handleFinalizePass = async () => {
    setPassFinalizing(true);
    try {
      const r = await finalizeAdminAuditionPass(id);
      setPassFinalizedAt(r.finalizedAt);
      setPassedCount(r.passedCount);
      setPassFinalizeOpen(false);
      window.alert(`합격이 확정됐어요.\n합격자 ${r.passedCount}명 · 알림 ${r.notifiedUserCount}명 발송`);
      // 합격자 표시가 반영되도록 최종 합격 목록으로
      if (filter === "passed") fetchPage(0, true);
      else setFilter("passed");
    } catch (e: any) {
      window.alert(e?.message ?? "합격 확정에 실패했어요. 다시 시도해 주세요.");
    } finally {
      setPassFinalizing(false);
    }
  };

  const bookmarkCurrent = () => {
    const target = content[currentIdx - 1];
    if (!target) return;
    if (target.isScrap) {
      setRailTab("scrap");
      return;
    }
    setScrap(target, true);
    setRailTab("scrap");
  };

  const jumpToCard = (appId: number) => {
    const idx = content.findIndex((c) => c.id === appId);
    if (idx >= 0) {
      const ref = cardRefs.current[idx + 1];
      if (ref) {
        const top = ref.getBoundingClientRect().top + window.scrollY - STICKY_OFFSET;
        window.scrollTo({ top, behavior: "smooth" });
        return true;
      }
    }
    return false;
  };

  // 북마크 대상이 아직 로드 안 됐으면 나올 때까지 다음 페이지를 받아온 뒤 스크롤한다.
  const ensureLoadedAndScroll = useCallback(
    async (appId: number) => {
      if (jumpToCard(appId)) return;
      setScrollTarget(appId); // 아래 effect가 content에 등장하면 스크롤
      if (loadingTargetRef.current) return;
      loadingTargetRef.current = true;
      try {
        let page = pageNum;
        let pages = totalPages;
        let guard = 0;
        while (page + 1 < pages && guard < 100) {
          page += 1;
          guard += 1;
          const data = await getAuditionInfo({
            auditionId: id,
            pageNum: page,
            filter,
            name: debouncedQuery || undefined,
            desiredPosition: posFilter === "all" ? undefined : posFilter,
          });
          pages = data.totalPages;
          setTotalPages(data.totalPages);
          setTotalElements(data.totalElements);
          setContent((prev) => {
            const seen = new Set(prev.map((p) => p.id));
            return [...prev, ...data.content.filter((c) => !seen.has(c.id))];
          });
          setPageNum(page);
          if (data.content.some((c) => c.id === appId)) break;
        }
      } catch (e) {
        console.error("책갈피 위치 로드 실패", e);
      } finally {
        loadingTargetRef.current = false;
      }
    },
    [pageNum, totalPages, id, filter, debouncedQuery, posFilter],
  );

  // scrollTarget이 content에 등장하면 스크롤하고 타깃 해제
  useEffect(() => {
    if (scrollTarget == null) return;
    if (jumpToCard(scrollTarget)) setScrollTarget(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [content, scrollTarget]);

  const handleRailEntryClick = (a: AuditionProfileType) => {
    // 합격자 탭: 항상 상세 프로필 모달.
    // 북마크 탭: 책갈피처럼 해당 카드 위치로 이동(필요하면 로드 후 스크롤).
    if (railTab === "like") {
      setSelected(a);
      return;
    }
    ensureLoadedAndScroll(a.id);
  };

  if (!ready) return null;

  const railList = railTab === "scrap" ? scrapList : likeList;

  return (
    <AdminShell>
      <div
        style={{
          display: "grid",
          gridTemplateColumns: isMobile ? "1fr" : "1fr 280px",
          minHeight: "100%",
        }}
      >
        <div style={{ minWidth: 0 }}>
          {/* Page header */}
          <div
            style={{
              padding: isMobile ? "18px 14px 0" : "24px 32px 0",
              maxWidth: 1320,
              margin: "0 auto",
              width: "100%",
            }}
          >
            <div
              style={{
                display: "flex",
                alignItems: "flex-end",
                justifyContent: "space-between",
                gap: 16,
                marginBottom: 18,
              }}
            >
              <div style={{ minWidth: 0 }}>
                <div
                  style={{
                    fontSize: 12,
                    color: "var(--admin-ink-3)",
                    fontWeight: 600,
                    letterSpacing: 0.4,
                    textTransform: "uppercase",
                  }}
                >
                  오디션 관리
                </div>
                <h1 style={{ fontSize: 26, fontWeight: 700, margin: "8px 0 0", letterSpacing: -0.6 }}>
                  {currentAudition?.title ?? "오디션"}
                </h1>
                <p style={{ fontSize: 13, color: "var(--admin-ink-2)", margin: "6px 0 0" }}>
                  <strong style={{ color: "var(--admin-ink)" }}>{nfmt(totalElements)}명</strong> 지원
                  {currentAudition && (
                    <>
                      {" · "}
                      {currentAudition.company}
                      {" · "}
                      {currentAudition.isAlwaysOn
                        ? "상시"
                        : `${currentAudition.startDate} ~ ${currentAudition.endDate}`}
                    </>
                  )}
                </p>
              </div>
              <div style={{ display: "flex", gap: 8, flexShrink: 0, flexWrap: "wrap" }}>
                <button style={btnSecondary} onClick={() => router.push("/audition")}>
                  ← 목록
                </button>
                {/* 마무리하기(주 액션)와 구분되도록 틴트 버튼으로 한 단계 낮춤 — 크기는 동일 */}
                <button
                  style={{
                    ...btnSecondary,
                    background: "var(--admin-blue-tint)",
                    border: "1px solid transparent",
                    color: "var(--admin-blue)",
                  }}
                  onClick={() => router.push(`/audition/${id}/edit`)}
                >
                  <AdminIcon
                    name="edit"
                    size={14}
                    style={{
                      filter:
                        "brightness(0) saturate(100%) invert(38%) sepia(93%) saturate(2749%) hue-rotate(200deg) brightness(101%) contrast(105%)",
                    }}
                  />{" "}
                  오디션 수정
                </button>
                {feedbackFinalizedAt ? (
                  <button
                    style={{
                      ...btnSecondary,
                      color: "#1f8a52",
                      background: "var(--admin-good-tint)",
                      border: "1px solid transparent",
                    }}
                    title={`마무리 시각: ${feedbackFinalizedAt}`}
                    onClick={() =>
                      window.alert(
                        "이미 피드백이 마무리된 오디션입니다.\n기본 피드백은 저장 즉시, 고급 피드백은 작성 완료 시 지원자에게 전송됩니다.",
                      )
                    }
                  >
                    <AdminIcon name="gradient_check" size={14} /> 피드백 마무리 완료
                  </button>
                ) : (
                  <button
                    style={{
                      ...btnPrimary,
                      background:
                        finalizing || !finalizeStateKnown
                          ? "#c8d6f0"
                          : "var(--admin-blue)",
                      // 주 액션 강조 — 크기 변경 없이 글로우로만 시선 유도
                      boxShadow:
                        finalizing || !finalizeStateKnown
                          ? "none"
                          : "0 4px 14px rgba(0,122,255,.38)",
                      cursor:
                        finalizing || !finalizeStateKnown ? "wait" : "pointer",
                    }}
                    onClick={handleFinalizeFeedbacks}
                    disabled={finalizing || !finalizeStateKnown}
                  >
                    <AdminIcon name="speaker" size={14} />
                    {finalizing
                      ? "마무리 중…"
                      : !finalizeStateKnown
                        ? "확인 중…"
                        : "피드백 마무리하기"}
                  </button>
                )}
                {partnerCompany ? (
                  <span
                    style={{ ...btnSecondary, color: "#6b3ec9", background: "#f0ecff", border: "1px solid transparent", cursor: "default" }}
                    title={`${partnerCompany} 오디션 — 합격 후보 선택·확정은 엔터사 포털에서 해요`}
                  >
                    <AdminIcon name="flag" size={14} /> 엔터사 오디션 · 합격은 엔터사가 확정
                    {passFinalizedAt ? ` (확정 ${nfmt(passedCount)}명)` : ""}
                  </span>
                ) : passFinalizedAt ? (
                  <button
                    style={{ ...btnSecondary, color: "#6b3ec9", background: "#f0ecff", border: "1px solid transparent" }}
                    title={`합격 확정 시각: ${passFinalizedAt}`}
                    onClick={() => setFilter("passed")}
                  >
                    <AdminIcon name="award" size={14} /> 합격 확정 완료 · {nfmt(passedCount)}명
                  </button>
                ) : (
                  <button
                    style={{ ...btnSecondary, color: "#fff", background: "#6b3ec9", border: "1px solid transparent" }}
                    onClick={() => setPassFinalizeOpen(true)}
                    disabled={!finalizeStateKnown}
                    title="합격 후보를 최종 합격으로 확정하고 알림을 보냅니다 (되돌릴 수 없음)"
                  >
                    <StarIcon filled size={13} /> 합격 확정(오디션 마무리) · 후보 {nfmt(passCandidateCount)}
                  </button>
                )}
                <HelpDot placement="bottom">
                  <b style={{ color: "var(--admin-ink)" }}>피드백 마무리하기란?</b>
                  <br />· 지금까지 저장된 <b>기본 초안과 작성 완료된 고급 피드백을 일괄 공개</b>하고
                  푸시 알림을 보냅니다.
                  <br />· 마무리 시점 기준으로 <b>지원자 평균</b>(앱 능력치 비교선)이
                  온전하게 계산돼요.
                  <br />· 마무리 <b>이후</b> 기본 피드백은 저장 즉시, 고급은 작성 완료 시 지원자에게
                  전송됩니다.
                  <br />· 기본 항목 평가를 다시 보내면 추가가 아니라 <b>기존 평가가 수정</b>됩니다.
                </HelpDot>
              </div>
            </div>
          </div>

          {/* Sticky 영역 */}
          <div
            style={{
              position: "sticky",
              top: "var(--admin-topbar-h)",
              zIndex: 15,
              background: "var(--admin-bg)",
              paddingTop: 4,
            }}
          >
            <div
              style={{
                padding: isMobile ? "0 14px" : "0 32px",
                maxWidth: 1320,
                margin: "0 auto",
                width: "100%",
              }}
            >
              {auditionsWithColor.length > 1 && (
                <div
                  style={{
                    display: "flex",
                    gap: 8,
                    marginBottom: 12,
                    overflowX: "auto",
                    paddingBottom: 4,
                  }}
                >
                  {auditionsWithColor.map((a) => {
                    const active = a.id === id;
                    return (
                      <button
                        key={a.id}
                        onClick={() => router.push(`/audition/${a.id}`)}
                        style={{
                          height: 36,
                          padding: "0 14px",
                          borderRadius: 999,
                          background: active ? "#1a1a1f" : "#fff",
                          color: active ? "#fff" : "var(--admin-ink)",
                          border: active ? "none" : "1px solid var(--admin-border)",
                          fontWeight: 600,
                          fontSize: 13,
                          display: "flex",
                          alignItems: "center",
                          gap: 8,
                          whiteSpace: "nowrap",
                          flexShrink: 0,
                        }}
                      >
                        <span
                          style={{
                            width: 6,
                            height: 6,
                            borderRadius: "50%",
                            background: a.color,
                          }}
                        />
                        {a.title}
                        <span
                          style={{
                            fontSize: 11,
                            fontWeight: 700,
                            color: active ? "rgba(255,255,255,.7)" : "var(--admin-ink-3)",
                            fontVariantNumeric: "tabular-nums",
                          }}
                        >
                          {nfmt(a.applicationCount)}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}

              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  flexWrap: "wrap",
                  gap: 10,
                  rowGap: 8,
                  padding: "12px 14px",
                  background: "#fff",
                  border: "1px solid var(--admin-border)",
                  borderRadius: 12,
                  marginBottom: 16,
                }}
              >
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 8,
                    flex: "1 1 200px",
                    minWidth: 180,
                    height: 34,
                    padding: "0 12px",
                    background: "#f3f3f6",
                    borderRadius: 8,
                  }}
                >
                  <AdminIcon name="search" size={14} opacity={0.5} />
                  <input
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="이름 또는 닉네임으로 검색"
                    style={{
                      flex: 1,
                      border: 0,
                      background: "transparent",
                      outline: "none",
                      fontSize: 13,
                    }}
                  />
                </div>
                <div
                  style={{
                    display: "flex",
                    gap: 4,
                    padding: 3,
                    background: "#f3f3f6",
                    borderRadius: 9,
                    flexShrink: 0,
                  }}
                >
                  {FILTERS.map((o) => {
                    const active = filter === o.id;
                    return (
                      <button
                        key={o.id}
                        onClick={() => setFilter(o.id)}
                        style={{
                          height: 28,
                          padding: "0 12px",
                          borderRadius: 6,
                          fontSize: 12,
                          fontWeight: 600,
                          whiteSpace: "nowrap",
                          background: active ? "#fff" : "transparent",
                          color: active ? "var(--admin-ink)" : "var(--admin-ink-2)",
                          boxShadow: active ? "0 1px 2px rgba(0,0,0,.06)" : "none",
                        }}
                      >
                        {o.label}
                      </button>
                    );
                  })}
                </div>
                <div style={{ width: 1, height: 22, background: "var(--admin-border)" }} />
                {/* 포지션 필터 (보컬/댄스/랩) — 로드된 목록 기준 클라이언트 필터 */}
                <div
                  style={{
                    display: "flex",
                    gap: 4,
                    padding: 3,
                    background: "#f3f3f6",
                    borderRadius: 9,
                    flexShrink: 0,
                  }}
                >
                  {POSITIONS.map((o) => {
                    const active = posFilter === o.id;
                    return (
                      <button
                        key={o.id}
                        onClick={() => setPosFilter(o.id)}
                        style={{
                          height: 28,
                          padding: "0 12px",
                          borderRadius: 6,
                          fontSize: 12,
                          fontWeight: 600,
                          whiteSpace: "nowrap",
                          background: active ? "#fff" : "transparent",
                          color: active ? "var(--admin-ink)" : "var(--admin-ink-2)",
                          boxShadow: active ? "0 1px 2px rgba(0,0,0,.06)" : "none",
                        }}
                      >
                        {o.label}
                      </button>
                    );
                  })}
                </div>
                <div style={{ width: 1, height: 22, background: "var(--admin-border)" }} />
                <span style={{ fontSize: 12, color: "var(--admin-ink-2)", whiteSpace: "nowrap" }}>
                  <strong
                    style={{ color: "var(--admin-ink)", fontVariantNumeric: "tabular-nums" }}
                  >
                    {nfmt(totalElements)}
                  </strong>{" "}
                  명 표시
                </span>
              </div>
            </div>
          </div>

          {/* Applicant list */}
          <div
            style={{
              padding: isMobile ? "0 14px 60px" : "0 32px 80px",
              maxWidth: 1320,
              margin: "0 auto",
              width: "100%",
            }}
          >
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fill, minmax(160px, 1fr))",
                gap: 14,
                paddingTop: 12,
                paddingBottom: 16,
              }}
            >
              {content.map((a, i) => (
                <ApplicantCard
                  key={a.id}
                  applicant={a}
                  idx={i + 1}
                  registerRef={registerCardRef}
                  onOpen={setSelected}
                  onScrap={toggleScrap}
                  onLike={toggleLike}
                  onPassCandidate={togglePassCandidate}
                  passFinalized={!!passFinalizedAt}
                  passReadOnly={!!partnerCompany}
                />
              ))}
            </div>
            {/* 하단 상태줄 — 로딩/마지막/다음 페이지 대기 모두 같은 높이로 자리를 유지(튐 방지) */}
            {(loading || content.length > 0) && (
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  height: 96,
                  color: "var(--admin-ink-3)",
                  fontSize: 13,
                }}
              >
                {loading
                  ? "불러오는 중…"
                  : pageNum + 1 >= totalPages
                    ? posFilter === "all"
                      ? `마지막 지원자입니다 · 총 ${nfmt(totalElements)}명`
                      : `${POSITIONS.find((p) => p.id === posFilter)?.label} ${nfmt(totalElements)}명`
                    : ""}
              </div>
            )}
            {!loading && content.length === 0 && (
              <div style={{ padding: 80, textAlign: "center", color: "var(--admin-ink-3)" }}>
                조건에 맞는 지원자가 없어요.
              </div>
            )}
          </div>
        </div>

        {/* Rail (북마크 / 합격자) */}
        <BookmarkRail
          isMobile={isMobile}
          tab={railTab}
          onTabChange={setRailTab}
          scrapCount={scrapList.length}
          likeCount={likeList.length}
          list={railList}
          currentIdx={currentIdx}
          total={totalElements}
          onBookmarkCurrent={bookmarkCurrent}
          onPickEntry={handleRailEntryClick}
          onRemoveScrap={(a) => setScrap(a, false)}
          onRemoveLike={(a) => setLikeState(a, false)}
        />
      </div>

      <PassFinalizeModal
        open={passFinalizeOpen}
        auditionTitle={currentAudition?.title ?? "오디션"}
        candidateCount={passCandidateCount}
        busy={passFinalizing}
        onConfirm={handleFinalizePass}
        onClose={() => setPassFinalizeOpen(false)}
      />

      <ApplicantDetailModal
        applicant={selected}
        feedbackFinalized={!!feedbackFinalizedAt}
        idx={
          selected ? content.findIndex((c) => c.id === selected.id) + 1 || undefined : undefined
        }
        onClose={() => setSelected(null)}
        onFeedbackChange={(applicantId, hasFeedback) => {
          setContent((prev) =>
            prev.map((c) => (c.id === applicantId ? { ...c, hasFeedback } : c)),
          );
          setSelected((s) => (s && s.id === applicantId ? { ...s, hasFeedback } : s));
        }}
        onPrev={(() => {
          if (!selected) return undefined;
          const i = content.findIndex((c) => c.id === selected.id);
          return i > 0 ? () => setSelected(content[i - 1]) : undefined;
        })()}
        onNext={(() => {
          if (!selected) return undefined;
          const i = content.findIndex((c) => c.id === selected.id);
          return i >= 0 && i < content.length - 1
            ? () => setSelected(content[i + 1])
            : undefined;
        })()}
        onToggleScrap={selected ? () => toggleScrap(selected) : undefined}
        onToggleLike={selected ? () => toggleLike(selected) : undefined}
      />
    </AdminShell>
  );
};

interface ApplicantCardProps {
  applicant: AuditionProfileType;
  idx: number;
  registerRef: (idx: number, el: HTMLDivElement | null) => void;
  onOpen: (a: AuditionProfileType) => void;
  onScrap: (a: AuditionProfileType) => void;
  onLike: (a: AuditionProfileType) => void;
  onPassCandidate: (a: AuditionProfileType) => void;
  passFinalized: boolean;
  /** 엔터사 오디션 — 후보 토글 버튼 숨김(배지만 표시) */
  passReadOnly: boolean;
}

// memo: 스크롤 위치(#현재 위치) 변경·페이지 추가 로드 시 기존 카드 수백 개가 다시 그려지지 않게
const ApplicantCard = React.memo(function ApplicantCard({
  applicant,
  idx,
  registerRef,
  onOpen,
  onScrap,
  onLike,
  onPassCandidate,
  passFinalized,
  passReadOnly,
}: ApplicantCardProps) {
  const onClick = () => onOpen(applicant);
  const statsText = `${applicant.height}cm · ${applicant.weight}kg · ${applicant.ageOrYear}년생`;
  const metaText = `${countryNameKo(applicant.nation)} · ${applicant.gender}`;
  const photo = applicant.images?.[0]?.imageKey;
  // 합격(분홍) > 북마크(노랑) 우선순위로 카드 톤 결정
  const tint = applicant.isLiked
    ? { bg: "#ffeef2", border: "#f5c2cb", hoverBorder: "#eda6b3" }
    : applicant.isScrap
    ? { bg: "#faf7ee", border: "#ebd9a0", hoverBorder: "#d8c075" }
    : { bg: "#fff", border: "var(--admin-border)", hoverBorder: "#d0d0d8" };
  return (
    <div
      ref={(el) => registerRef(idx, el)}
      style={{ scrollMarginTop: STICKY_OFFSET }}
    >
    <div
      onClick={onClick}
      role="button"
      style={{
        ...adminCardStyle,
        padding: 12,
        display: "flex",
        flexDirection: "column",
        gap: 10,
        cursor: "pointer",
        background: tint.bg,
        borderColor: tint.border,
        transition: "border-color .15s, box-shadow .15s, background .15s",
      }}
      onMouseEnter={(e) => {
        e.currentTarget.style.borderColor = tint.hoverBorder;
        e.currentTarget.style.boxShadow = "0 4px 12px rgba(0,0,0,.04)";
      }}
      onMouseLeave={(e) => {
        e.currentTarget.style.borderColor = tint.border;
        e.currentTarget.style.boxShadow = "none";
      }}
    >
      <div style={{ position: "relative" }}>
        <div
          style={{
            width: "100%",
            aspectRatio: "1 / 1.05",
            borderRadius: 10,
            overflow: "hidden",
            background: photo
              ? "#f3f3f6"
              : "linear-gradient(140deg, #c2c8d6 0%, #3f4c6b 100%)",
          }}
        >
          {photo ? (
            <img
              src={cdnImage(photo, { width: 400 })}
              onError={cdnImgError(photo)}
              alt={applicant.name}
              loading="lazy"
              decoding="async"
              style={{ width: "100%", height: "100%", objectFit: "cover" }}
            />
          ) : (
            <div
              style={{
                width: "100%",
                height: "100%",
                display: "grid",
                placeItems: "center",
                color: "rgba(255,255,255,.55)",
                fontWeight: 800,
                fontSize: 32,
              }}
            >
              {(applicant.name || "?").slice(0, 1)}
            </div>
          )}
        </div>
        <span
          style={{
            position: "absolute",
            top: 8,
            right: 8,
            fontSize: 11,
            fontWeight: 700,
            padding: "3px 7px",
            borderRadius: 999,
            background: "rgba(0,0,0,.55)",
            color: "#fff",
            backdropFilter: "blur(8px)",
          }}
        >
          #{idx}
        </span>
        {/* hasFeedback 필드가 실제로 내려올 때만 표시 (구버전 백엔드에선 미표시) */}
        {(applicant.hasFeedback === true ||
          (applicant.hasFeedback === false && applicant.acceptFeedback)) && (
          <div
            style={{
              position: "absolute",
              bottom: 8,
              left: 8,
              display: "flex",
              flexDirection: "column",
              gap: 4,
              alignItems: "flex-start",
            }}
          >
            {applicant.hasFeedback ? (
              // 트레이너가 실제로 피드백을 남김 → 완료
              <span
                style={{
                  fontSize: 10,
                  fontWeight: 800,
                  padding: "3px 8px",
                  borderRadius: 999,
                  background: "#1f9d57",
                  color: "#fff",
                }}
              >
                ✓ 피드백 완료
              </span>
            ) : (
              // 피드백 받기로 동의했는데 아직 피드백이 없음 → 누락 주의
              <span
                style={{
                  fontSize: 10,
                  fontWeight: 700,
                  padding: "3px 8px",
                  borderRadius: 999,
                  background: "#fff4e5",
                  color: "#c77700",
                }}
              >
                피드백 대기
              </span>
            )}
          </div>
        )}
        {(applicant.passedAt || applicant.passCandidate) && (
          <span
            style={{
              position: "absolute",
              top: 8,
              left: 8,
              fontSize: 10,
              fontWeight: 800,
              padding: "3px 8px",
              borderRadius: 999,
              background: applicant.passedAt ? "#6b3ec9" : "#ffb020",
              color: applicant.passedAt ? "#fff" : "#1a1030",
            }}
          >
            {applicant.passedAt ? "최종 합격" : "합격 후보"}
          </span>
        )}
        <div style={{ position: "absolute", bottom: 8, right: 8, display: "flex", gap: 6 }}>
          {!passReadOnly && (
          <button
            onClick={(e) => {
              e.stopPropagation();
              if (!passFinalized) onPassCandidate(applicant);
            }}
            disabled={passFinalized}
            title={passFinalized ? "합격이 확정된 오디션이에요" : applicant.passCandidate ? "합격 후보 해제" : "합격 후보로 선택"}
            style={{
              width: 28,
              height: 28,
              borderRadius: 8,
              background: applicant.passCandidate || applicant.passedAt ? "#6b3ec9" : "rgba(255,255,255,.92)",
              color: applicant.passCandidate || applicant.passedAt ? "#fff" : "#6b3ec9",
              display: "grid",
              placeItems: "center",
              opacity: passFinalized && !applicant.passedAt ? 0.5 : 1,
              cursor: passFinalized ? "default" : "pointer",
            }}
          >
            <StarIcon filled={!!(applicant.passCandidate || applicant.passedAt)} size={14} />
          </button>
          )}
          <button
            onClick={(e) => {
              e.stopPropagation();
              onScrap(applicant);
            }}
            title="북마크"
            style={{
              width: 28,
              height: 28,
              borderRadius: 8,
              background: "rgba(255,255,255,.92)",
              display: "grid",
              placeItems: "center",
            }}
          >
            <AdminIcon
              name={applicant.isScrap ? "bookmark_activated" : "bookmark"}
              size={14}
            />
          </button>
          <button
            onClick={(e) => {
              e.stopPropagation();
              onLike(applicant);
            }}
            title={applicant.isLiked ? "합격 해제" : "합격 처리"}
            style={{
              width: 28,
              height: 28,
              borderRadius: 8,
              background: "rgba(255,255,255,.92)",
              display: "grid",
              placeItems: "center",
            }}
          >
            <AdminIcon name={applicant.isLiked ? "award" : "heart"} size={14} />
          </button>
        </div>
      </div>

      <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
        <div
          style={{
            fontSize: 14,
            fontWeight: 700,
            letterSpacing: -0.3,
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 6,
          }}
        >
          <span
            style={{
              overflow: "hidden",
              textOverflow: "ellipsis",
              whiteSpace: "nowrap",
              minWidth: 0,
            }}
          >
            {applicant.name}
          </span>
          {applicant.desiredPosition && (
            <span
              style={{
                fontSize: 10,
                fontWeight: 700,
                padding: "2px 7px",
                borderRadius: 999,
                background: "#ecf3ff",
                color: "#007aff",
                flexShrink: 0,
              }}
            >
              {applicant.desiredPosition}
            </span>
          )}
        </div>
        {/* 한 줄 고정(nowrap+ellipsis) — 카드 폭이 좁아도 줄바꿈으로 카드 높이가 달라지지 않게 */}
        <div
          title={metaText}
          style={{
            fontSize: 11,
            color: "var(--admin-ink-3)",
            whiteSpace: "nowrap",
            overflow: "hidden",
            textOverflow: "ellipsis",
          }}
        >
          {metaText}
        </div>
        <div
          title={statsText}
          style={{
            fontSize: 11,
            fontWeight: 600,
            color: "var(--admin-ink-2)",
            fontVariantNumeric: "tabular-nums",
            marginTop: 2,
            whiteSpace: "nowrap",
            overflow: "hidden",
            textOverflow: "ellipsis",
          }}
        >
          {statsText}
        </div>
        {/* Instagram 줄은 없어도 빈 자리를 유지 → 모든 카드 높이 동일(행마다 들쭉날쭉 방지) */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 4,
            height: 16,
            fontSize: 11,
            color: "var(--admin-blue)",
            fontWeight: 600,
          }}
          onClick={
            applicant.instagramId
              ? (e) => {
                  e.stopPropagation();
                  window.open(`https://www.instagram.com/${applicant.instagramId}`, "_blank");
                }
              : undefined
          }
        >
          {applicant.instagramId && (
            <>
              <AdminIcon name="instagram" size={12} /> Instagram
            </>
          )}
        </div>
      </div>
    </div>
    </div>
  );
});

interface BookmarkRailProps {
  isMobile: boolean;
  tab: RailTab;
  onTabChange: (t: RailTab) => void;
  scrapCount: number;
  likeCount: number;
  list: AuditionProfileType[];
  currentIdx: number;
  total: number;
  onBookmarkCurrent: () => void;
  onPickEntry: (a: AuditionProfileType) => void;
  onRemoveScrap: (a: AuditionProfileType) => void;
  onRemoveLike: (a: AuditionProfileType) => void;
}

const RAIL_TABS: { id: RailTab; label: string; icon: string }[] = [
  { id: "scrap", label: "북마크", icon: "bookmark_activated" },
  { id: "like", label: "합격자", icon: "award" },
];

const BookmarkRail: React.FC<BookmarkRailProps> = ({
  isMobile,
  tab,
  onTabChange,
  scrapCount,
  likeCount,
  list,
  currentIdx,
  total,
  onBookmarkCurrent,
  onPickEntry,
  onRemoveScrap,
  onRemoveLike,
}) => {
  const counts: Record<RailTab, number> = {
    scrap: scrapCount,
    like: likeCount,
  };

  return (
    <aside
      style={{
        background: "#fff",
        display: "flex",
        flexDirection: "column",
        ...(isMobile
          ? {
              borderTop: "8px solid var(--admin-bg)",
            }
          : {
              borderLeft: "1px solid var(--admin-border)",
              position: "sticky",
              top: "var(--admin-topbar-h)",
              height: "calc(100vh - var(--admin-topbar-h))",
              alignSelf: "start",
            }),
      }}
    >
      {/* 현재 위치 + 책갈피 끼우기 */}
      <div style={{ padding: "20px 18px 14px", borderBottom: "1px solid var(--admin-border)" }}>
        <div
          style={{
            fontSize: 11,
            fontWeight: 700,
            color: "var(--admin-ink-3)",
            letterSpacing: 0.4,
            textTransform: "uppercase",
          }}
        >
          현재 위치
        </div>
        <div
          style={{
            display: "flex",
            alignItems: "baseline",
            justifyContent: "space-between",
            marginTop: 6,
          }}
        >
          <span style={{ fontSize: 18, fontWeight: 700, fontVariantNumeric: "tabular-nums" }}>
            #{currentIdx}
          </span>
          <span style={{ fontSize: 11, color: "var(--admin-ink-3)" }}>
            / {nfmt(total)} · {total > 0 ? Math.round((currentIdx / total) * 100) : 0}%
          </span>
        </div>
        <div
          style={{
            height: 6,
            background: "#f1f1f5",
            borderRadius: 999,
            marginTop: 10,
            position: "relative",
            overflow: "hidden",
          }}
        >
          <div
            style={{
              position: "absolute",
              inset: 0,
              width: `${total > 0 ? Math.min(100, (currentIdx / total) * 100) : 0}%`,
              background: "var(--admin-blue)",
              borderRadius: 999,
              transition: "width .15s",
            }}
          />
        </div>
        <button
          onClick={onBookmarkCurrent}
          style={{
            marginTop: 12,
            width: "100%",
            height: 36,
            borderRadius: 8,
            background: "var(--admin-blue)",
            color: "#fff",
            fontWeight: 600,
            fontSize: 12,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            gap: 6,
          }}
        >
          <AdminIcon name="bookmark_activated" size={12} /> 여기에 책갈피 끼우기
        </button>
        <div style={{ fontSize: 11, color: "var(--admin-ink-3)", marginTop: 6, lineHeight: 1.45 }}>
          여기까지 봤다는 책갈피를 남깁니다. (북마크 탭에 저장)
        </div>
      </div>

      {/* 탭 */}
      <div
        style={{
          padding: "12px 14px 0",
          display: "flex",
          gap: 4,
        }}
      >
        {RAIL_TABS.map((t) => {
          const active = tab === t.id;
          return (
            <button
              key={t.id}
              onClick={() => onTabChange(t.id)}
              style={{
                flex: 1,
                height: 32,
                borderRadius: 8,
                fontSize: 12,
                fontWeight: 600,
                background: active ? "var(--admin-blue-tint)" : "transparent",
                color: active ? "var(--admin-blue)" : "var(--admin-ink-2)",
                display: "inline-flex",
                alignItems: "center",
                justifyContent: "center",
                gap: 4,
                transition: "background .15s, color .15s",
              }}
              onMouseEnter={(e) => {
                if (!active) e.currentTarget.style.background = "#f4f5f8";
              }}
              onMouseLeave={(e) => {
                if (!active) e.currentTarget.style.background = "transparent";
              }}
            >
              {t.label}
              <span
                style={{
                  fontSize: 10,
                  fontWeight: 700,
                  padding: "1px 6px",
                  borderRadius: 999,
                  background: active ? "#fff" : "#f1f1f5",
                  color: active ? "var(--admin-blue)" : "var(--admin-ink-3)",
                  fontVariantNumeric: "tabular-nums",
                }}
              >
                {counts[t.id]}
              </span>
            </button>
          );
        })}
      </div>

      {/* 리스트 */}
      <div
        style={{
          padding: "10px 12px 18px",
          flex: 1,
          overflowY: "auto",
        }}
      >
        {list.length === 0 ? (
          <div
            style={{
              padding: "24px 8px",
              textAlign: "center",
              fontSize: 12,
              color: "var(--admin-ink-3)",
              lineHeight: 1.5,
            }}
          >
            {tab === "scrap"
              ? "아직 표시한 책갈피가 없습니다.\n카드의 책갈피 아이콘 또는 위 버튼으로 \"여기까지 봤다\"는 표시를 남길 수 있어요."
              : "아직 합격 처리한 지원자가 없습니다."}
          </div>
        ) : (
          <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
            {list.map((a) => (
              <div
                key={a.id}
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 8,
                  padding: "8px 8px",
                  borderRadius: 8,
                  transition: "background .15s",
                  cursor: "pointer",
                }}
                onMouseEnter={(e) => (e.currentTarget.style.background = "#f7f8fa")}
                onMouseLeave={(e) => (e.currentTarget.style.background = "transparent")}
                onClick={() => onPickEntry(a)}
              >
                <div
                  style={{
                    width: 32,
                    height: 32,
                    borderRadius: 8,
                    overflow: "hidden",
                    background: "#e8e8ee",
                    flexShrink: 0,
                  }}
                >
                  {a.images?.[0]?.imageKey ? (
                    <img
                      src={cdnImage(a.images[0].imageKey, { width: 96 })}
                      onError={cdnImgError(a.images[0].imageKey)}
                      alt={a.name}
                      style={{ width: "100%", height: "100%", objectFit: "cover" }}
                    />
                  ) : (
                    <div
                      style={{
                        width: "100%",
                        height: "100%",
                        display: "grid",
                        placeItems: "center",
                        fontSize: 11,
                        fontWeight: 700,
                        color: "var(--admin-ink-2)",
                      }}
                    >
                      {(a.name || "?").slice(0, 1)}
                    </div>
                  )}
                </div>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div
                    style={{
                      fontSize: 12,
                      fontWeight: 600,
                      color: "var(--admin-ink)",
                      overflow: "hidden",
                      textOverflow: "ellipsis",
                      whiteSpace: "nowrap",
                    }}
                  >
                    {a.name || "(이름 없음)"}
                  </div>
                  <div
                    style={{
                      fontSize: 10,
                      color: "var(--admin-ink-3)",
                      overflow: "hidden",
                      textOverflow: "ellipsis",
                      whiteSpace: "nowrap",
                    }}
                  >
                    {[
                      a.desiredPosition,
                      countryNameKo(a.nation),
                      a.ageOrYear && `${a.ageOrYear}년생`,
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                  </div>
                </div>
                {(tab === "scrap" || tab === "like") && (
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      if (tab === "scrap") onRemoveScrap(a);
                      else onRemoveLike(a);
                    }}
                    title="해제"
                    style={{
                      width: 22,
                      height: 22,
                      borderRadius: 6,
                      color: "var(--admin-ink-3)",
                      fontSize: 14,
                      lineHeight: 1,
                      display: "grid",
                      placeItems: "center",
                      flexShrink: 0,
                    }}
                    onMouseEnter={(e) => (e.currentTarget.style.background = "#f1f1f5")}
                    onMouseLeave={(e) => (e.currentTarget.style.background = "transparent")}
                  >
                    ×
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </aside>
  );
};

export default AuditionDetailPage;
