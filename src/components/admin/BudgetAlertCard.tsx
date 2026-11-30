"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { adminCardStyle, btnPrimary, btnSecondary } from "@/components/admin/PageShell";
import {
  BudgetAlertSetting,
  getBudgetSetting,
  updateBudgetSetting,
} from "@/apis/cost";
import { formatUsd } from "@/utils/finance";

/** 백엔드 제한과 동일 (AdminBudgetService) */
const MIN_USD = 1;
const MAX_NOTIFICATIONS = 10;
const MAX_EMAILS = 10;
const EMAIL_RE = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

/** 카드 본문 높이 — 로딩·오류·미설정·정상 모두 같은 높이 (클릭/로드로 박스 크기 안 바뀌게) */
const BODY_HEIGHT = 150;

const ACTION_STATUS_LABEL: Record<string, string> = {
  STANDBY: "대기 중",
  PENDING: "실행 대기",
  EXECUTION_IN_PROGRESS: "적용 중",
  EXECUTION_SUCCESS: "차단 적용됨",
  EXECUTION_FAILURE: "적용 실패",
  REVERSE_IN_PROGRESS: "해제 중",
  REVERSE_SUCCESS: "해제됨",
  REVERSE_FAILURE: "해제 실패",
  RESET_IN_PROGRESS: "초기화 중",
  RESET_FAILURE: "초기화 실패",
};

/** 백엔드와 같은 규칙: step, 2·step, … 한도 미만 + 한도 (센트 단위로 계산해 소수 오차 방지) */
const calcThresholds = (limit: number, step: number): number[] => {
  const l = Math.round(limit * 100);
  const st = Math.round(step * 100);
  if (!(l > 0) || !(st > 0)) return [];
  const out: number[] = [];
  for (let v = st; v < l && out.length <= MAX_NOTIFICATIONS; v += st) out.push(v / 100);
  out.push(l / 100);
  return out;
};

/** $35 / $34.50 처럼 정수면 소수점 생략 */
const usd = (n: number) => (Number.isInteger(n) ? `$${n.toLocaleString("en-US")}` : formatUsd(n));

const parseEmails = (text: string): string[] =>
  Array.from(
    new Set(
      text
        .split(/[\s,;]+/)
        .map((e) => e.trim().toLowerCase())
        .filter(Boolean)
    )
  );

/** 비용 관리 화면의 "AWS 비용 알림" 카드 — AWS Budgets 한도·알림 간격·수신 메일 설정 */
const BudgetAlertCard: React.FC = () => {
  const [setting, setSetting] = useState<BudgetAlertSetting | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [editOpen, setEditOpen] = useState(false);
  const [toast, setToast] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setSetting(await getBudgetSetting());
    } catch (e: any) {
      setError(e?.message || "비용 알림 설정을 불러오지 못했어요.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const spend = setting?.actualSpendUsd ?? 0;
  const limit = setting?.limitUsd ?? 0;
  const pct = limit > 0 ? Math.min(100, (spend / limit) * 100) : 0;
  const barColor =
    pct >= 100 ? "var(--admin-red)" : pct >= 80 ? "var(--admin-warn)" : "var(--admin-blue)";
  const block = setting?.autoBlock;

  return (
    <div style={{ ...adminCardStyle, padding: "18px 22px", marginBottom: 18 }}>
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 12,
          flexWrap: "wrap",
          marginBottom: 14,
        }}
      >
        <div style={{ minWidth: 0 }}>
          <div style={{ fontSize: 15, fontWeight: 700, color: "var(--admin-ink)" }}>AWS 비용 알림</div>
          <div style={{ fontSize: 12, color: "var(--admin-ink-3)", marginTop: 4 }}>
            설정한 금액(USD)을 넘을 때마다 AWS 가 메일을 보냅니다 · 실제 사용액 기준, 매월 초기화
          </div>
        </div>
        <button
          style={{ ...btnSecondary, opacity: setting?.configured ? 1 : 0.5 }}
          disabled={!setting?.configured}
          onClick={() => setEditOpen(true)}
        >
          설정 변경
        </button>
      </div>

      <div style={{ height: BODY_HEIGHT, display: "flex", flexDirection: "column", gap: 12 }}>
        {loading && !setting ? (
          <div style={centerMsg}>불러오는 중…</div>
        ) : error ? (
          <div style={{ ...centerMsg, color: "var(--admin-red-ink)" }}>
            {error}
            <button style={{ ...btnSecondary, height: 32, marginLeft: 10 }} onClick={load}>
              다시 시도
            </button>
          </div>
        ) : !setting?.configured ? (
          <div style={centerMsg}>
            AWS 에 예산({setting?.budgetName})이 아직 없어요. AWS 콘솔에서 예산을 먼저 만들어 주세요.
          </div>
        ) : (
          <>
            {/* 이번 달 사용액 / 한도 */}
            <div>
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "baseline",
                  gap: 8,
                  marginBottom: 8,
                }}
              >
                <span style={{ fontSize: 13, color: "var(--admin-ink-2)", fontWeight: 600 }}>
                  이번 달 사용
                </span>
                <span style={{ fontSize: 13, color: "var(--admin-ink-2)", fontVariantNumeric: "tabular-nums" }}>
                  <b style={{ fontSize: 18, color: "var(--admin-ink)" }}>{formatUsd(spend)}</b>
                  {" / 한도 "}
                  {usd(limit)}
                </span>
              </div>
              <div style={{ height: 8, borderRadius: 4, background: "var(--admin-bg)", overflow: "hidden" }}>
                <div style={{ width: `${pct}%`, height: "100%", background: barColor, borderRadius: 4 }} />
              </div>
            </div>

            {/* 알림 금액 — 한 줄 고정, 넘치면 가로 스크롤 */}
            <div style={{ display: "flex", gap: 6, overflowX: "auto", height: 26, flexShrink: 0 }}>
              {setting.thresholdsUsd.map((t) => (
                <span
                  key={t}
                  style={{
                    ...chip,
                    background: spend >= t ? "var(--admin-blue-tint)" : "var(--admin-bg)",
                    color: spend >= t ? "var(--admin-blue)" : "var(--admin-ink-2)",
                  }}
                >
                  {usd(t)}
                </span>
              ))}
            </div>

            <InfoLine
              label="받는 메일"
              value={`${setting.emails.length}명 · ${setting.emails.join(", ")}`}
            />
            <InfoLine
              label="한도 도달 시"
              value={
                block
                  ? `IAM 사용자 ${block.users.join(", ") || "-"} 신규 리소스 생성 차단 · ${
                      ACTION_STATUS_LABEL[block.status] ?? block.status
                    }`
                  : "알림만 발송 (자동 차단 없음)"
              }
              warn={!!block && block.status !== "STANDBY"}
            />
          </>
        )}
      </div>

      {editOpen && setting && (
        <BudgetEditModal
          setting={setting}
          onClose={() => setEditOpen(false)}
          onSaved={(next) => {
            setSetting(next);
            setEditOpen(false);
            setToast("비용 알림 설정을 AWS 에 반영했어요.");
            window.setTimeout(() => setToast(""), 2200);
          }}
        />
      )}
      {toast && <div style={toastStyle}>{toast}</div>}
    </div>
  );
};

const InfoLine: React.FC<{ label: string; value: string; warn?: boolean }> = ({ label, value, warn }) => (
  <div style={{ display: "flex", gap: 10, fontSize: 12.5, minWidth: 0, height: 18, alignItems: "center" }}>
    <span style={{ color: "var(--admin-ink-3)", flexShrink: 0, width: 72 }}>{label}</span>
    <span
      title={value}
      style={{
        color: warn ? "var(--admin-red-ink)" : "var(--admin-ink-2)",
        fontWeight: warn ? 700 : 500,
        overflow: "hidden",
        textOverflow: "ellipsis",
        whiteSpace: "nowrap",
        minWidth: 0,
      }}
    >
      {value}
    </span>
  </div>
);

/* ───────────────────────── 설정 변경 모달 ───────────────────────── */

const BudgetEditModal: React.FC<{
  setting: BudgetAlertSetting;
  onClose: () => void;
  onSaved: (next: BudgetAlertSetting) => void;
}> = ({ setting, onClose, onSaved }) => {
  const [limitText, setLimitText] = useState(String(setting.limitUsd ?? 200));
  const [stepText, setStepText] = useState(String(setting.stepUsd ?? 35));
  const [emailText, setEmailText] = useState(setting.emails.join("\n"));
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const limitUsd = Math.round(Number(limitText) * 100) / 100;
  const stepUsd = Math.round(Number(stepText) * 100) / 100;
  const thresholds = useMemo(() => calcThresholds(limitUsd, stepUsd), [limitUsd, stepUsd]);
  const emails = useMemo(() => parseEmails(emailText), [emailText]);
  const badEmail = emails.find((e) => !EMAIL_RE.test(e));

  const problem =
    !(limitUsd >= MIN_USD)
      ? "한도는 $1 이상이어야 해요."
      : !(stepUsd >= MIN_USD)
      ? "알림 간격은 $1 이상이어야 해요."
      : stepUsd > limitUsd
      ? "알림 간격이 한도보다 클 수 없어요."
      : thresholds.length > MAX_NOTIFICATIONS
      ? `알림은 최대 ${MAX_NOTIFICATIONS}개예요. 간격을 늘려 주세요.`
      : emails.length === 0
      ? "받을 메일을 1개 이상 입력해 주세요."
      : emails.length > MAX_EMAILS
      ? `메일은 최대 ${MAX_EMAILS}개까지예요.`
      : badEmail
      ? `메일 형식이 올바르지 않아요: ${badEmail}`
      : null;

  const save = async () => {
    if (problem) return;
    setSaving(true);
    setErr(null);
    try {
      onSaved(await updateBudgetSetting({ limitUsd, stepUsd, emails }));
    } catch (e: any) {
      setErr(e?.message || "저장에 실패했어요.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div onClick={onClose} style={overlay}>
      <div
        className="zg-modal-card"
        onClick={(e) => e.stopPropagation()}
        style={{ ...adminCardStyle, width: "100%", maxWidth: 520, padding: 24, maxHeight: "90vh", overflowY: "auto" }}
      >
        <div style={{ fontSize: 17, fontWeight: 700, marginBottom: 4 }}>AWS 비용 알림 설정</div>
        <div style={{ fontSize: 12, color: "var(--admin-ink-3)", marginBottom: 18 }}>
          금액은 달러(USD) 기준이에요. 저장하면 바로 AWS 에 반영돼요.
        </div>

        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12, marginBottom: 14 }}>
          <Labeled label="월 한도 ($)">
            <input
              type="number"
              min={1}
              step="0.01"
              value={limitText}
              onChange={(e) => setLimitText(e.target.value)}
              style={input}
            />
          </Labeled>
          <Labeled label="알림 간격 ($)">
            <input
              type="number"
              min={1}
              step="0.01"
              value={stepText}
              onChange={(e) => setStepText(e.target.value)}
              style={input}
            />
          </Labeled>
        </div>

        <Labeled label={`메일이 가는 금액 (${thresholds.length}개)`}>
          <div style={{ display: "flex", gap: 6, overflowX: "auto", height: 26, marginBottom: 14 }}>
            {thresholds.slice(0, MAX_NOTIFICATIONS + 1).map((t) => (
              <span key={t} style={{ ...chip, background: "var(--admin-bg)", color: "var(--admin-ink-2)" }}>
                {usd(t)}
              </span>
            ))}
          </div>
        </Labeled>

        <Labeled label={`받는 메일 (${emails.length}/${MAX_EMAILS}) · 줄바꿈 또는 쉼표로 구분`}>
          <textarea
            value={emailText}
            onChange={(e) => setEmailText(e.target.value)}
            rows={6}
            style={{ ...input, height: 140, padding: "10px 14px", resize: "none", lineHeight: 1.5 }}
          />
        </Labeled>

        <div style={{ fontSize: 12, color: "var(--admin-ink-3)", margin: "10px 0 0", lineHeight: 1.5 }}>
          한도 도달 시 자동 차단이 설정돼 있으면 차단 기준도 새 한도로 바뀌고, 차단 안내 메일도 같은 주소로 가요.
        </div>

        {/* 오류 줄은 항상 자리 유지 */}
        <div
          title={err ?? problem ?? ""}
          style={{
            height: 20,
            marginTop: 10,
            fontSize: 12.5,
            color: "var(--admin-red-ink)",
            overflow: "hidden",
            textOverflow: "ellipsis",
            whiteSpace: "nowrap",
          }}
        >
          {err ?? problem ?? ""}
        </div>

        <div style={{ display: "flex", justifyContent: "flex-end", gap: 8, marginTop: 12, flexWrap: "wrap" }}>
          <button style={btnSecondary} onClick={onClose} disabled={saving}>
            취소
          </button>
          <button
            style={{ ...btnPrimary, opacity: problem || saving ? 0.5 : 1 }}
            disabled={!!problem || saving}
            onClick={save}
          >
            {saving ? "반영 중…" : "AWS 에 반영"}
          </button>
        </div>
      </div>
    </div>
  );
};

const Labeled: React.FC<{ label: string; children: React.ReactNode }> = ({ label, children }) => (
  <div>
    <div style={{ fontSize: 12.5, fontWeight: 600, color: "var(--admin-ink-2)", marginBottom: 8 }}>{label}</div>
    {children}
  </div>
);

const centerMsg: React.CSSProperties = {
  flex: 1,
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  textAlign: "center",
  fontSize: 13,
  color: "var(--admin-ink-3)",
  flexWrap: "wrap",
  gap: 6,
};

const chip: React.CSSProperties = {
  flexShrink: 0,
  height: 26,
  padding: "0 10px",
  borderRadius: 13,
  fontSize: 12,
  fontWeight: 600,
  display: "inline-flex",
  alignItems: "center",
  fontVariantNumeric: "tabular-nums",
};

const input: React.CSSProperties = {
  width: "100%",
  height: 44,
  borderRadius: 10,
  border: "1px solid var(--admin-border)",
  background: "#fff",
  padding: "0 14px",
  fontSize: 16, // iOS 자동 확대 방지
  outline: "none",
  color: "var(--admin-ink)",
};

const overlay: React.CSSProperties = {
  position: "fixed",
  inset: 0,
  zIndex: 60,
  background: "rgba(0,0,0,.5)",
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  padding: 16,
};

const toastStyle: React.CSSProperties = {
  position: "fixed",
  left: "50%",
  bottom: 32,
  transform: "translateX(-50%)",
  background: "var(--admin-ink)",
  color: "#fff",
  padding: "10px 18px",
  borderRadius: 10,
  fontSize: 13,
  zIndex: 70,
};

export default BudgetAlertCard;
