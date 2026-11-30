"use client";

import React, { useCallback, useEffect, useState } from "react";
import { adminCardStyle, btnPrimary, inputStyle } from "@/components/admin/PageShell";
import { fetchProducts, TicketProduct, updateProductPrice } from "@/apis/product";

const ROW_H = 56;
const PLACEHOLDER_ROWS = 6;
const COLS = "minmax(140px, 1.4fr) minmax(140px, 1.6fr) 96px 150px 76px";

type RowStatus = { kind: "saving" } | { kind: "saved" } | { kind: "error"; message: string } | null;

function toDraft(v: number | null): string {
  return v == null ? "" : String(v);
}

/** "" → null, 숫자 아니거나 음수면 undefined(저장 불가) */
function parseDraft(s: string): number | null | undefined {
  const t = s.trim();
  if (t === "") return null;
  const n = Number(t);
  if (!Number.isFinite(n) || n < 0) return undefined;
  return Math.round(n * 100) / 100;
}

const cellText: React.CSSProperties = {
  fontSize: 13,
  minWidth: 0,
  overflow: "hidden",
  textOverflow: "ellipsis",
  whiteSpace: "nowrap",
};

/**
 * 티켓 상품 USD 가격 관리 — 대시보드 추정 매출(스토어 가격 × 결제 건수) 계산에 쓰인다.
 * 행 높이 고정, 로딩/빈/실패 상태도 같은 높이를 차지한다.
 */
const ProductPriceSection: React.FC = () => {
  const [products, setProducts] = useState<TicketProduct[] | null>(null);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [drafts, setDrafts] = useState<Record<number, string>>({});
  const [status, setStatus] = useState<Record<number, RowStatus>>({});

  const load = useCallback(async () => {
    setLoading(true);
    const res = await fetchProducts();
    setLoading(false);
    if (!res) {
      setFailed(true);
      return;
    }
    setFailed(false);
    setProducts(res);
    setDrafts(Object.fromEntries(res.map((p) => [p.id, toDraft(p.priceUsd)])));
    setStatus({});
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const save = async (p: TicketProduct) => {
    const parsed = parseDraft(drafts[p.id] ?? "");
    if (parsed === undefined) {
      setStatus((s) => ({ ...s, [p.id]: { kind: "error", message: "0 이상 숫자만 입력할 수 있어요." } }));
      return;
    }
    setStatus((s) => ({ ...s, [p.id]: { kind: "saving" } }));
    try {
      const updated = await updateProductPrice(p.id, parsed);
      setProducts((list) => (list ?? []).map((x) => (x.id === updated.id ? updated : x)));
      setDrafts((d) => ({ ...d, [p.id]: toDraft(updated.priceUsd) }));
      setStatus((s) => ({ ...s, [p.id]: { kind: "saved" } }));
    } catch (e) {
      setStatus((s) => ({
        ...s,
        [p.id]: { kind: "error", message: e instanceof Error ? e.message : "저장하지 못했어요." },
      }));
    }
  };

  const rows = products ?? [];
  const bodyRows = Math.max(PLACEHOLDER_ROWS, rows.length);

  return (
    <section style={{ ...adminCardStyle, padding: 20, marginTop: 24 }}>
      <div style={{ marginBottom: 14 }}>
        <h3 style={{ fontSize: 15, fontWeight: 700, margin: 0 }}>상품 가격 (USD)</h3>
        <p style={{ fontSize: 12, color: "var(--admin-ink-3)", margin: "4px 0 0", lineHeight: 1.5 }}>
          대시보드 추정 매출 계산에 쓰여요. 스토어 가격을 바꾸면 여기도 맞춰 주세요.
        </p>
      </div>

      <div className="zg-table-scroll">
        <div className="zg-table-inner" style={{ minWidth: 660 }}>
          <div
            style={{
              display: "grid",
              gridTemplateColumns: COLS,
              gap: 12,
              alignItems: "center",
              height: 36,
              padding: "0 4px",
              fontSize: 11.5,
              fontWeight: 600,
              color: "var(--admin-ink-3)",
              borderBottom: "1px solid var(--admin-border)",
            }}
          >
            <span>상품명</span>
            <span>스토어 ID</span>
            <span>지급 티켓</span>
            <span>가격 (USD)</span>
            <span />
          </div>

          <div style={{ height: bodyRows * ROW_H, position: "relative" }}>
            {(loading && !products) || failed || rows.length === 0 ? (
              <div
                style={{
                  position: "absolute",
                  inset: 0,
                  display: "grid",
                  placeItems: "center",
                  fontSize: 13,
                  color: "var(--admin-ink-3)",
                }}
              >
                {loading ? (
                  "불러오는 중…"
                ) : failed ? (
                  <span>
                    상품 목록을 불러오지 못했어요.{" "}
                    <button
                      onClick={load}
                      style={{ color: "var(--admin-blue)", fontWeight: 600, fontSize: 13 }}
                    >
                      다시 시도
                    </button>
                  </span>
                ) : (
                  "등록된 상품이 없어요."
                )}
              </div>
            ) : (
              rows.map((p) => {
                const draft = drafts[p.id] ?? "";
                const st = status[p.id] ?? null;
                const dirty = draft.trim() !== toDraft(p.priceUsd);
                const saving = st?.kind === "saving";
                const hint =
                  st?.kind === "error"
                    ? st.message
                    : st?.kind === "saved" && !dirty
                    ? "저장됨"
                    : p.priceUsd == null && !dirty
                    ? "가격 미설정 — 매출에서 빠져요"
                    : "";
                const hintColor =
                  st?.kind === "error"
                    ? "var(--admin-red-ink)"
                    : st?.kind === "saved" && !dirty
                    ? "var(--admin-good)"
                    : "var(--admin-warn)";
                return (
                  <div
                    key={p.id}
                    style={{
                      display: "grid",
                      gridTemplateColumns: COLS,
                      gap: 12,
                      alignItems: "center",
                      height: ROW_H,
                      padding: "0 4px",
                      borderBottom: "1px solid var(--admin-border)",
                    }}
                  >
                    <span style={{ ...cellText, fontWeight: 600 }} title={p.name}>
                      {p.name}
                    </span>
                    <span style={{ ...cellText, color: "var(--admin-ink-2)", fontSize: 12 }} title={p.storeId}>
                      {p.storeId}
                    </span>
                    <span style={{ ...cellText, fontVariantNumeric: "tabular-nums" }}>
                      {p.ticketType === "SILVER" ? "실버" : "브론즈"} {p.amount.toLocaleString()}장
                    </span>
                    <div style={{ display: "flex", flexDirection: "column", gap: 2, minWidth: 0 }}>
                      <input
                        type="number"
                        inputMode="decimal"
                        min={0}
                        step="0.01"
                        placeholder="미설정"
                        value={draft}
                        disabled={saving}
                        onChange={(e) => {
                          const v = e.target.value;
                          setDrafts((d) => ({ ...d, [p.id]: v }));
                          if (st && st.kind !== "saving") setStatus((s) => ({ ...s, [p.id]: null }));
                        }}
                        onKeyDown={(e) => {
                          if (e.key === "Enter" && dirty && !saving) save(p);
                        }}
                        aria-label={`${p.name} 가격 (USD)`}
                        style={{ ...inputStyle, height: 32, fontSize: 16, padding: "0 10px" }}
                      />
                      <span
                        title={hint}
                        style={{ ...cellText, fontSize: 10.5, height: 13, lineHeight: "13px", color: hintColor }}
                      >
                        {hint}
                      </span>
                    </div>
                    <button
                      onClick={() => save(p)}
                      disabled={!dirty || saving}
                      style={{
                        ...btnPrimary,
                        height: 32,
                        padding: "0 12px",
                        fontSize: 12.5,
                        opacity: !dirty || saving ? 0.4 : 1,
                        cursor: !dirty || saving ? "default" : "pointer",
                      }}
                    >
                      {saving ? "저장 중" : "저장"}
                    </button>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>
    </section>
  );
};

export default ProductPriceSection;
