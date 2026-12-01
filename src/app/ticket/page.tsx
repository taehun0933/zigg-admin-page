"use client";

import { countryNameKo } from "@/utils/countryName";
import React, { useCallback, useEffect, useRef, useState } from "react";
import AdminShell from "@/components/admin/AdminShell";
import PageShell, { adminCardStyle, btnPrimary, btnSecondary, inputStyle } from "@/components/admin/PageShell";
import { useAdminAuthGuard } from "@/components/admin/useAdminAuthGuard";
import UserAvatar from "@/components/admin/UserAvatar";
import ProductPriceSection from "@/components/admin/ProductPriceSection";
import {
  searchUsersByNickname,
  grantTickets,
  getUserTicketSummary,
  getTicketPurchases,
  UserSearchResult,
  UserTicketSummary,
  TicketLogType,
  TicketPurchase,
  PaymentPlatform,
  TicketType,
} from "@/apis/ticket";

const REASON_OPTIONS = [
  "결제 오류 보상",
  "이벤트 보상",
  "오디션 재지원",
  "기타",
];

const PAGE_SIZE = 20;
const TICKET_LABELS: Record<TicketType, string> = { BRONZE: "브론즈 티켓", SILVER: "실버 티켓" };
const TICKET_TYPES: TicketType[] = ["BRONZE", "SILVER"];

// 결제내역 기본 필터. 무료 지급(가입 축하 티켓 등)이 대부분이라 실결제만 보는 게 기본.
const DEFAULT_PAID_ONLY = true;
const PAID_FILTERS: { id: boolean; label: string }[] = [
  { id: true, label: "실결제만" },
  { id: false, label: "전체" },
];

// 결제내역 테이블 컬럼 (헤더 · 데스크탑 행 공용)
const PAY_GRID = "minmax(150px, 1.5fr) minmax(130px, 1fr) 100px 90px 80px 65px 125px";

const LOG_META: Record<TicketLogType, { label: string; sign: "+" | "-"; color: string }> = {
  PURCHASE: { label: "구매", sign: "+", color: "var(--admin-blue)" },
  ADMIN_ADJUSTMENT: { label: "관리자 지급", sign: "+", color: "#1f8a52" },
  AUDITION_CANCEL: { label: "오디션 취소 환급", sign: "+", color: "#1f8a52" },
  CHALLENGE_REWARD: { label: "챌린지 보상", sign: "+", color: "#1f8a52" },
  REFUND: { label: "환불", sign: "-", color: "#cc3333" },
  BOOST_USE: { label: "부스팅 사용", sign: "-", color: "var(--admin-ink-2)" },
  USE: { label: "사용", sign: "-", color: "var(--admin-ink-2)" },
};

// 백엔드에 로그 타입이 추가돼도 화면이 죽지 않도록 폴백
const logMeta = (type: TicketLogType) =>
  LOG_META[type] ?? { label: type, sign: "+" as const, color: "var(--admin-ink-2)" };

/**
 * 결제 구분 칩.
 * 실결제면 플랫폼(iOS/Android)을, 플랫폼을 모르는 옛 결제는 "실결제", 무료 지급은 "무료지급".
 * (플랫폼은 payment_id 를 기록하기 시작한 시점 이후 결제부터 채워진다)
 */
const PAY_CHIP: Record<string, { label: string; bg: string; fg: string }> = {
  IOS: { label: "iOS", bg: "#eef0f3", fg: "#3a3a42" },
  ANDROID: { label: "Android", bg: "#eaf5ec", fg: "#1f8a52" },
  PAID: { label: "실결제", bg: "var(--admin-blue-tint)", fg: "#0a63cc" },
  FREE: { label: "무료지급", bg: "#f4f4f6", fg: "var(--admin-ink-3)" },
};

const payChipOf = (paid: boolean, platform: PaymentPlatform | null) =>
  paid ? PAY_CHIP[platform ?? "PAID"] ?? PAY_CHIP.PAID : PAY_CHIP.FREE;

/** 결제내역 국가 칸 — "미국 US", 미입력은 "-" (한 줄 고정, 길면 말줄임) */
const CountryCell: React.FC<{ code?: string | null }> = ({ code }) => {
  const c = code?.trim().toUpperCase();
  const label = c ? countryNameKo(c) : "-";
  return (
    <span
      title={c ? `${label} (${c})` : "국적 미입력"}
      style={{ minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", color: c ? "var(--admin-ink)" : "var(--admin-ink-3)" }}
    >
      {label}
      {c && <span style={{ color: "var(--admin-ink-3)", marginLeft: 4 }}>{c}</span>}
    </span>
  );
};

const PayChip: React.FC<{ paid: boolean; platform: PaymentPlatform | null }> = ({ paid, platform }) => {
  const chip = payChipOf(paid, platform);
  return (
    <span
      style={{
        display: "inline-block",
        padding: "3px 8px",
        borderRadius: 6,
        fontSize: 11,
        fontWeight: 600,
        lineHeight: 1.3,
        whiteSpace: "nowrap",
        background: chip.bg,
        color: chip.fg,
      }}
    >
      {chip.label}
    </span>
  );
};

const TicketTypeChip: React.FC<{ type: TicketType }> = ({ type }) => (
  <span style={{ display: "inline-block", width: "fit-content", padding: "3px 8px", borderRadius: 6,
    fontSize: 11, fontWeight: 600, whiteSpace: "nowrap", background: "var(--admin-bg)", color: "var(--admin-ink-2)" }}>
    {TICKET_LABELS[type] ?? "종류 미확인"}
  </span>
);

const fmtDate = (iso: string) => iso.replace("T", " ").slice(0, 16);

const TicketPage: React.FC = () => {
  const ready = useAdminAuthGuard();

  // ── UI ───────────────────────────────────────────────
  const [tab, setTab] = useState<"grant" | "pay" | "price">("grant");

  // ── 지급 ─────────────────────────────────────────────
  const [searchNickname, setSearchNickname] = useState("");
  const [searchResults, setSearchResults] = useState<UserSearchResult[]>([]);
  const [selectedUser, setSelectedUser] = useState<UserSearchResult | null>(null);
  const [ticketType, setTicketType] = useState<TicketType>("SILVER");
  const [amount, setAmount] = useState<number>(1);
  const [reason, setReason] = useState(REASON_OPTIONS[0]);
  const [memo, setMemo] = useState("");
  const [searching, setSearching] = useState(false);
  const [granting, setGranting] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  // ── 선택 유저 티켓 요약 ───────────────────────────────
  const [summary, setSummary] = useState<UserTicketSummary | null>(null);
  const [summaryContractError, setSummaryContractError] = useState(false);
  const [purchaseContractError, setPurchaseContractError] = useState(false);
  const [summaryLoading, setSummaryLoading] = useState(false);

  // ── 결제내역 목록 ─────────────────────────────────────
  const [purchaseQuery, setPurchaseQuery] = useState("");
  const [purchaseTicketType, setPurchaseTicketType] = useState<TicketType | "">("");
  const [appliedPurchaseQuery, setAppliedPurchaseQuery] = useState("");
  const [summaryVersion, setSummaryVersion] = useState(0);
  const summaryRequest = useRef(0);
  const purchaseRequest = useRef(0);
  const [paidOnly, setPaidOnly] = useState(DEFAULT_PAID_ONLY);
  const [purchases, setPurchases] = useState<TicketPurchase[]>([]);
  const [page, setPage] = useState(0);
  const [totalPages, setTotalPages] = useState(0);
  const [totalElements, setTotalElements] = useState(0);
  const [loadingPurchases, setLoadingPurchases] = useState(false);
  const purchaseView = useRef({ page, query: appliedPurchaseQuery, paidOnly, ticketType: purchaseTicketType });
  purchaseView.current = { page, query: appliedPurchaseQuery, paidOnly, ticketType: purchaseTicketType };

  useEffect(() => {
    const request = ++summaryRequest.current;
    setSummary(null);
    setSummaryContractError(false);
    if (!selectedUser) {
      setSummaryLoading(false);
      return;
    }
    setSummaryLoading(true);
    getUserTicketSummary(selectedUser.userId, ticketType).then((result) => {
      if (request === summaryRequest.current) {
        setSummary(result?.ticketType === ticketType ? result : null);
        setSummaryContractError(!!result && result.ticketType !== ticketType);
        setSummaryLoading(false);
      }
    });
    return () => { summaryRequest.current++; };
  }, [selectedUser, ticketType, summaryVersion]);

  const loadPurchases = useCallback(async (nextPage: number, query: string, onlyPaid: boolean, type: TicketType | "") => {
    const request = ++purchaseRequest.current;
    setLoadingPurchases(true);
    setPage(nextPage);
    setAppliedPurchaseQuery(query);
    try {
      const res = await getTicketPurchases(nextPage, query, PAGE_SIZE, onlyPaid, type || undefined);
      if (request !== purchaseRequest.current) return;
      const incompatible = !!type && res.content.some((item) => item.ticketType !== type);
      setPurchaseContractError(incompatible);
      setPurchases(incompatible ? [] : res.content);
      setPage(res.number);
      setTotalPages(incompatible ? 0 : res.totalPages);
      setTotalElements(incompatible ? 0 : res.totalElements);
    } finally {
      if (request === purchaseRequest.current) setLoadingPurchases(false);
    }
  }, []);

  useEffect(() => {
    loadPurchases(0, "", DEFAULT_PAID_ONLY, "");
    return () => { purchaseRequest.current++; };
  }, [loadPurchases]);

  const handleSearch = async () => {
    const q = searchNickname.trim();
    if (!q) return;
    setSearching(true);
    setSelectedUser(null);
    setError("");
    setSuccess("");
    try {
      const results = await searchUsersByNickname(q);
      setSearchResults(results);
      if (results.length === 0) setError("해당 닉네임의 유저를 찾을 수 없습니다.");
    } catch {
      setError("유저 검색에 실패했습니다.");
    } finally {
      setSearching(false);
    }
  };

  const handleGrant = async () => {
    if (!selectedUser) return;
    if (!Number.isSafeInteger(amount) || amount <= 0) {
      setError("지급 수량은 1 이상의 정수로 입력해 주세요.");
      return;
    }
    setGranting(true);
    setError("");
    setSuccess("");
    try {
      const finalReason = memo.trim() ? `${reason} — ${memo.trim()}` : reason;
      const res = await grantTickets(selectedUser.userNickname, amount, finalReason, ticketType);
      setSuccess(`${TICKET_LABELS[ticketType]} ${amount}장 지급 완료 · ${res.message}`);
      setAmount(1);
      setMemo("");
      // 지급 후 요약·결제내역 갱신
      setSummaryVersion((version) => version + 1);
      const currentView = purchaseView.current;
      loadPurchases(currentView.page, currentView.query, currentView.paidOnly, currentView.ticketType);
    } catch {
      setError("티켓 지급에 실패했습니다.");
    } finally {
      setGranting(false);
    }
  };

  if (!ready) return null;

  return (
    <AdminShell>
      <PageShell
        eyebrow="티켓 관리"
        title="티켓 지급 · 결제내역 · 상품 가격"
        subtitle="유저에게 티켓을 직접 지급하고, 결제(구매) 내역과 상품 가격을 관리합니다."
      >
        {/* 서브탭 */}
        <div
          style={{
            display: "flex",
            gap: 18,
            margin: "0 0 16px",
            borderBottom: "1px solid var(--admin-border)",
          }}
        >
          {[
            { key: "grant" as const, label: "티켓 지급" },
            { key: "pay" as const, label: "결제내역", count: purchaseContractError ? undefined : totalElements },
            { key: "price" as const, label: "상품 가격" },
          ].map((t) => {
            const on = tab === t.key;
            return (
              <button
                key={t.key}
                onClick={() => setTab(t.key)}
                style={{
                  position: "relative",
                  fontSize: 13.5,
                  fontWeight: 600,
                  color: on ? "var(--admin-ink)" : "var(--admin-ink-3)",
                  padding: "11px 2px",
                }}
              >
                {t.label}
                {t.count != null && (
                  <span style={{ fontSize: 11, fontWeight: 600, color: "var(--admin-ink-3)", marginLeft: 5 }}>
                    {t.count.toLocaleString()}
                  </span>
                )}
                {on && (
                  <span
                    style={{
                      position: "absolute", left: 0, right: 0, bottom: -1,
                      height: 2, background: "var(--admin-blue)", borderRadius: 2,
                    }}
                  />
                )}
              </button>
            );
          })}
        </div>

        {tab === "grant" && (
        <div className="zg-split" style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr) minmax(0, 1fr)", gap: 14 }}>
          {/* 지급 */}
          <div style={{ ...adminCardStyle, padding: 22 }}>
            <div style={{ fontSize: 15, fontWeight: 700, marginBottom: 14 }}>티켓 지급</div>

            <Field label="대상 유저 닉네임">
              <div style={{ display: "flex", gap: 8 }}>
                <input
                  value={searchNickname}
                  onChange={(e) => setSearchNickname(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && !granting && handleSearch()}
                  placeholder="@닉네임"
                  style={inputStyle}
                />
                <button
                  onClick={handleSearch}
                  disabled={searching || granting}
                  style={{ ...btnSecondary, height: 40, whiteSpace: "nowrap" }}
                >
                  {searching ? "검색…" : "검색"}
                </button>
              </div>
              {searchResults.length > 0 && (
                <div
                  style={{
                    marginTop: 8,
                    border: "1px solid var(--admin-border)",
                    borderRadius: 10,
                    overflow: "hidden",
                  }}
                >
                  {searchResults.map((u, i) => (
                    <button
                      key={u.userId}
                      disabled={granting}
                      onClick={() => {
                        setSelectedUser(u);
                        setSearchResults([]);
                        setError("");
                      }}
                      style={{
                        width: "100%",
                        display: "flex",
                        alignItems: "center",
                        gap: 10,
                        padding: "10px 12px",
                        background: "#fff",
                        borderTop: i ? "1px solid var(--admin-border)" : "none",
                        textAlign: "left",
                      }}
                    >
                      <UserAvatar url={u.profileImageUrl} size={32} />
                      <div>
                        <div style={{ fontSize: 13, fontWeight: 600 }}>{u.userNickname}</div>
                        {u.userName && (
                          <div style={{ fontSize: 11, color: "var(--admin-ink-3)" }}>{u.userName}</div>
                        )}
                      </div>
                    </button>
                  ))}
                </div>
              )}
              {selectedUser && (
                <div
                  style={{
                    marginTop: 10,
                    padding: "10px 12px",
                    background: "var(--admin-blue-tint)",
                    borderRadius: 10,
                    display: "flex",
                    alignItems: "center",
                    gap: 10,
                  }}
                >
                  <UserAvatar url={selectedUser.profileImageUrl} size={36} />
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontWeight: 600, fontSize: 13 }}>{selectedUser.userNickname}</div>
                    <div style={{ fontSize: 11, color: "var(--admin-ink-3)" }}>ID #{selectedUser.userId}</div>
                  </div>
                  <button disabled={granting} onClick={() => setSelectedUser(null)} style={{ fontSize: 12, color: "var(--admin-ink-2)" }}>
                    × 해제
                  </button>
                </div>
              )}
            </Field>

            <Field label="지급할 티켓 종류">
              <select aria-label="지급할 티켓 종류" value={ticketType} disabled={granting}
                onChange={(e) => { setTicketType(e.target.value as TicketType); setError(""); setSuccess(""); }}
                style={inputStyle}>
                {TICKET_TYPES.map((type) => <option key={type} value={type}>{TICKET_LABELS[type]}</option>)}
              </select>
            </Field>

            <Field label="지급 매수">
              <input
                type="number"
                min={1}
                step={1}
                value={amount}
                onChange={(e) => setAmount(Number(e.target.value))}
                style={inputStyle}
              />
            </Field>

            <Field label="지급 사유">
              <select
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                style={{ ...inputStyle, paddingRight: 32 }}
              >
                {REASON_OPTIONS.map((r) => (
                  <option key={r}>{r}</option>
                ))}
              </select>
            </Field>

            <Field label="메모 (선택)">
              <textarea
                value={memo}
                onChange={(e) => setMemo(e.target.value)}
                rows={3}
                placeholder="추가 메모"
                style={{ ...inputStyle, height: "auto", padding: 12, lineHeight: 1.5, resize: "vertical" }}
              />
            </Field>

            {error && <Banner tone="error">{error}</Banner>}
            {success && <Banner tone="good">{success}</Banner>}

            <div style={{ display: "flex", justifyContent: "flex-end", marginTop: 14 }}>
              <button
                onClick={handleGrant}
                disabled={!selectedUser || granting}
                style={{
                  ...btnPrimary,
                  background: !selectedUser || granting ? "#c4c4cc" : "var(--admin-blue)",
                  cursor: !selectedUser || granting ? "not-allowed" : "pointer",
                }}
              >
                {granting ? "지급 중…" : `${TICKET_LABELS[ticketType]} 지급`}
              </button>
            </div>
          </div>

          {/* 선택 유저 티켓 현황 */}
          <div style={{ ...adminCardStyle, padding: 0, display: "flex", flexDirection: "column" }}>
            <div style={{ padding: "18px 22px", borderBottom: "1px solid var(--admin-border)" }}>
              <div style={{ fontSize: 15, fontWeight: 700 }}>{TICKET_LABELS[ticketType]} 현황</div>
              <div style={{ fontSize: 12, color: "var(--admin-ink-3)", marginTop: 4 }}>
                {selectedUser ? `${selectedUser.userNickname} 님의 ${TICKET_LABELS[ticketType]} 보유·구매·사용 내역` : "지급할 유저를 선택하면 표시됩니다."}
              </div>
            </div>

            {!selectedUser ? (
              <Empty>선택된 유저가 없습니다.</Empty>
            ) : summaryLoading ? (
              <Empty>불러오는 중…</Empty>
            ) : !summary ? (
              <Empty>{summaryContractError ? "서버 업데이트 후 티켓 종류별 현황을 확인할 수 있습니다." : "현황을 불러오지 못했습니다."}</Empty>
            ) : (
              <>
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 1, background: "var(--admin-border)" }}>
                  <Stat label="현재 보유" value={summary.remainAmount} accent="var(--admin-blue)" />
                  <Stat label="누적 구매" value={summary.purchasedTotal} />
                  <Stat label="누적 사용" value={summary.usedTotal} />
                </div>
                <div style={{ flex: 1, overflowY: "auto", maxHeight: 360 }}>
                  {summary.logs.length === 0 ? (
                    <Empty>티켓 내역이 없습니다.</Empty>
                  ) : (
                    summary.logs.map((l, i) => {
                      const meta = logMeta(l.type);
                      return (
                        <div
                          key={l.logId}
                          style={{
                            display: "grid",
                            gridTemplateColumns: "1fr auto",
                            gap: 8,
                            padding: "11px 22px",
                            borderTop: i ? "1px solid var(--admin-border)" : "none",
                            alignItems: "center",
                          }}
                        >
                          <div style={{ minWidth: 0 }}>
                            <div style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 12.5, fontWeight: 600 }}>
                              <span>
                                {meta.label}
                                <span style={{ color: "var(--admin-ink-3)", fontWeight: 400 }}> · {l.productName}</span>
                              </span>
                              {l.type === "PURCHASE" && <PayChip paid={l.paid} platform={l.platform} />}
                            </div>
                            <div style={{ fontSize: 11, color: "var(--admin-ink-3)", marginTop: 2 }}>{fmtDate(l.createdAt)}</div>
                          </div>
                          <span style={{ fontWeight: 700, color: meta.color, fontVariantNumeric: "tabular-nums" }}>
                            {meta.sign}{l.amount}
                          </span>
                        </div>
                      );
                    })
                  )}
                </div>
              </>
            )}
          </div>
        </div>
        )}


        {tab === "pay" && (
          /* 결제내역 */
        <div style={{ ...adminCardStyle, padding: 0, marginTop: 0 }}>
          <div
            className="zg-pay-toolbar"
            style={{
              padding: "18px 22px",
              borderBottom: "1px solid var(--admin-border)",
              display: "flex",
              alignItems: "center",
              gap: 12,
              flexWrap: "wrap",
            }}
          >
            <div style={{ flex: 1, minWidth: 180 }}>
              <div style={{ fontSize: 15, fontWeight: 700 }}>티켓 결제내역</div>
              <div style={{ fontSize: 12, color: "var(--admin-ink-3)", marginTop: 4 }}>
                {purchaseTicketType ? TICKET_LABELS[purchaseTicketType] : "전체 티켓"} · {paidOnly ? "실결제(인앱 구매)만" : "무료 지급 포함 전체"}{!purchaseContractError && ` · 총 ${totalElements.toLocaleString()}건`}
              </div>
            </div>
            <select aria-label="결제내역 티켓 종류" value={purchaseTicketType}
              onChange={(e) => {
                const type = e.target.value as TicketType | "";
                setPurchaseTicketType(type);
                loadPurchases(0, appliedPurchaseQuery, paidOnly, type);
              }} style={{ ...inputStyle, width: "auto", minWidth: 140 }}>
              <option value="">전체 티켓</option>
              {TICKET_TYPES.map((type) => <option key={type} value={type}>{TICKET_LABELS[type]}</option>)}
            </select>
            {/* 실결제만 / 전체 (비용 관리의 전체·수익·지출 토글과 같은 규격) */}
            <div
              style={{
                display: "inline-flex",
                gap: 4,
                padding: 3,
                background: "#f3f3f6",
                borderRadius: 9,
              }}
            >
              {PAID_FILTERS.map((f) => {
                const active = paidOnly === f.id;
                return (
                  <button
                    key={String(f.id)}
                    onClick={() => {
                      if (active) return;
                      setPaidOnly(f.id);
                      loadPurchases(0, appliedPurchaseQuery, f.id, purchaseTicketType);
                    }}
                    disabled={loadingPurchases}
                    style={{
                      height: 32,
                      padding: "0 16px",
                      borderRadius: 6,
                      fontSize: 13,
                      fontWeight: 600,
                      whiteSpace: "nowrap",
                      background: active ? "#fff" : "transparent",
                      color: active ? "var(--admin-ink)" : "var(--admin-ink-2)",
                      boxShadow: active ? "0 1px 2px rgba(0,0,0,.06)" : "none",
                    }}
                  >
                    {f.label}
                  </button>
                );
              })}
            </div>
            <div style={{ display: "flex", gap: 8 }}>
              <input
                value={purchaseQuery}
                onChange={(e) => setPurchaseQuery(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && loadPurchases(0, purchaseQuery, paidOnly, purchaseTicketType)}
                placeholder="닉네임 검색"
                style={{ ...inputStyle, width: 200 }}
              />
              <button
                onClick={() => loadPurchases(0, purchaseQuery, paidOnly, purchaseTicketType)}
                disabled={loadingPurchases}
                style={{ ...btnSecondary, height: 40, whiteSpace: "nowrap" }}
              >
                {loadingPurchases ? "검색…" : "검색"}
              </button>
            </div>
          </div>

          <div style={{ overflowX: "auto" }}>
          {/* header */}
          <div
            className="zg-pay-head"
            style={{
              display: "grid",
              gridTemplateColumns: PAY_GRID,
              minWidth: 850,
              gap: 10,
              padding: "10px 22px",
              fontSize: 11,
              fontWeight: 600,
              color: "var(--admin-ink-3)",
              borderBottom: "1px solid var(--admin-border)",
            }}
          >
            <span>유저</span>
            <span>상품</span>
            <span>국가</span>
            <span>티켓 종류</span>
            <span>결제 구분</span>
            <span style={{ textAlign: "right" }}>구매 매수</span>
            <span style={{ textAlign: "right" }}>결제일시</span>
          </div>

          {loadingPurchases ? (
            <Empty>불러오는 중…</Empty>
          ) : purchases.length === 0 ? (
            <Empty>{purchaseContractError ? "서버 업데이트 후 티켓 종류별 결제내역을 확인할 수 있습니다." : "결제내역이 없습니다."}</Empty>
          ) : (
            purchases.map((p, i) => (
              <React.Fragment key={p.logId}>
                {/* 데스크탑: grid 행 */}
                <div
                  className="zg-pay-row"
                  style={{
                    display: "grid",
                    gridTemplateColumns: PAY_GRID,
                    minWidth: 850,
                    gap: 10,
                    padding: "12px 22px",
                    borderTop: i ? "1px solid var(--admin-border)" : "none",
                    fontSize: 12.5,
                    alignItems: "center",
                  }}
                >
                  <div style={{ display: "flex", alignItems: "center", gap: 10, minWidth: 0 }}>
                    <UserAvatar url={p.profileImageUrl} size={28} />
                    <div style={{ minWidth: 0 }}>
                      <div style={{ fontWeight: 600, overflowWrap: "anywhere" }}>{p.nickname ?? "-"}</div>
                      {p.userName && <div style={{ fontSize: 11, color: "var(--admin-ink-3)" }}>{p.userName}</div>}
                    </div>
                  </div>
                  <span style={{ color: "var(--admin-ink-2)", overflowWrap: "anywhere" }}>{p.productName}</span>
                  <CountryCell code={p.country} />
                  <TicketTypeChip type={p.ticketType} />
                  <span>
                    <PayChip paid={p.paid} platform={p.platform} />
                  </span>
                  <span style={{ textAlign: "right", fontWeight: 700, color: "var(--admin-blue)", fontVariantNumeric: "tabular-nums" }}>
                    {p.amount}
                  </span>
                  <span style={{ textAlign: "right", color: "var(--admin-ink-3)", fontVariantNumeric: "tabular-nums" }}>
                    {fmtDate(p.createdAt)}
                  </span>
                </div>

                {/* 모바일: 카드형 행 */}
                <div
                  className="zg-pay-card"
                  style={{
                    gridTemplateColumns: "auto 1fr auto",
                    gap: 12,
                    padding: "13px 16px",
                    borderTop: i ? "1px solid var(--admin-border)" : "none",
                    alignItems: "center",
                  }}
                >
                  <UserAvatar url={p.profileImageUrl} size={34} />
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontSize: 13, fontWeight: 600 }}>{p.nickname ?? "-"}</div>
                    {p.userName && <div style={{ fontSize: 11, color: "var(--admin-ink-3)", marginTop: 1 }}>{p.userName}</div>}
                    <div style={{ display: "flex", alignItems: "center", gap: 6, marginTop: 3 }}>
                      <TicketTypeChip type={p.ticketType} />
                      <PayChip paid={p.paid} platform={p.platform} />
                      <span style={{ fontSize: 11, color: "var(--admin-ink-2)", flexShrink: 0 }}>{p.country ? p.country.toUpperCase() : "-"}</span>
                      <span style={{ fontSize: 11, color: "var(--admin-ink-3)", minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                        {p.productName}
                      </span>
                    </div>
                  </div>
                  <div style={{ textAlign: "right" }}>
                    <span style={{ fontWeight: 700, color: "var(--admin-blue)", fontVariantNumeric: "tabular-nums" }}>{p.amount}</span>
                    <span style={{ display: "block", fontSize: 10.5, color: "var(--admin-ink-3)", marginTop: 3, fontVariantNumeric: "tabular-nums" }}>
                      {fmtDate(p.createdAt).slice(5)}
                    </span>
                  </div>
                </div>
              </React.Fragment>
            ))
          )}

          </div>
          {/* pagination */}
          {totalPages > 1 && (
            <Pagination
              page={page}
              totalPages={totalPages}
              loading={loadingPurchases}
              onGo={(p) => loadPurchases(p, appliedPurchaseQuery, paidOnly, purchaseTicketType)}
            />
          )}
        </div>
        )}

        {/* 상품 가격 (USD) — 대시보드 추정 매출 계산용 */}
        {tab === "price" && <ProductPriceSection />}
      </PageShell>
    </AdminShell>
  );
};

const Pagination: React.FC<{
  page: number;
  totalPages: number;
  loading: boolean;
  onGo: (page: number) => void;
}> = ({ page, totalPages, loading, onGo }) => (
  <div
    style={{
      display: "flex",
      justifyContent: "center",
      alignItems: "center",
      gap: 12,
      padding: "14px 22px",
      borderTop: "1px solid var(--admin-border)",
    }}
  >
    <button
      onClick={() => onGo(page - 1)}
      disabled={page <= 0 || loading}
      style={{ ...btnSecondary, height: 34, opacity: page <= 0 ? 0.4 : 1 }}
    >
      이전
    </button>
    <span style={{ fontSize: 12.5, color: "var(--admin-ink-2)", fontVariantNumeric: "tabular-nums" }}>
      {page + 1} / {totalPages}
    </span>
    <button
      onClick={() => onGo(page + 1)}
      disabled={page >= totalPages - 1 || loading}
      style={{ ...btnSecondary, height: 34, opacity: page >= totalPages - 1 ? 0.4 : 1 }}
    >
      다음
    </button>
  </div>
);

const Field: React.FC<{ label: string; children: React.ReactNode }> = ({ label, children }) => (
  <div style={{ marginBottom: 16 }}>
    <div style={{ fontSize: 12, fontWeight: 600, color: "var(--admin-ink-2)", marginBottom: 8 }}>{label}</div>
    {children}
  </div>
);

const Stat: React.FC<{ label: string; value: number; accent?: string }> = ({ label, value, accent }) => (
  <div style={{ background: "#fff", padding: "16px 18px", textAlign: "center" }}>
    <div style={{ fontSize: 22, fontWeight: 800, color: accent ?? "var(--admin-ink)", fontVariantNumeric: "tabular-nums" }}>
      {value}
    </div>
    <div style={{ fontSize: 11, color: "var(--admin-ink-3)", marginTop: 2 }}>{label}</div>
  </div>
);

const Empty: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <div style={{ padding: 40, textAlign: "center", color: "var(--admin-ink-3)", fontSize: 13 }}>{children}</div>
);

const Banner: React.FC<{ tone: "error" | "good"; children: React.ReactNode }> = ({ tone, children }) => (
  <div
    style={{
      marginTop: 8,
      padding: "10px 12px",
      borderRadius: 8,
      background: tone === "error" ? "#ffeaea" : "var(--admin-good-tint)",
      color: tone === "error" ? "#cc3333" : "#1f8a52",
      fontSize: 12,
    }}
  >
    {children}
  </div>
);

export default TicketPage;
