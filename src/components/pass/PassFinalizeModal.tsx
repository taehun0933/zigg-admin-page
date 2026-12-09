"use client";

import React, { useEffect, useState } from "react";

const CONFIRM_WORD = "마무리";

/**
 * 오디션 마무리(합격 확정) 확인 모달 — 되돌릴 수 없으므로 체크 + "마무리" 입력 두 단계 확인.
 * 엔터사 포털·관리자 오디션 지원자 화면 공용.
 */
export default function PassFinalizeModal({
  open,
  auditionTitle,
  candidateCount,
  busy,
  onConfirm,
  onClose,
  forPartner = false,
}: {
  open: boolean;
  auditionTitle: string;
  candidateCount: number;
  busy: boolean;
  onConfirm: () => void;
  onClose: () => void;
  /** 엔터사: 연락처 공개·ZIGG 운영팀 전달 문구 포함 */
  forPartner?: boolean;
}) {
  const [checked, setChecked] = useState(false);
  const [typed, setTyped] = useState("");

  useEffect(() => {
    if (open) {
      setChecked(false);
      setTyped("");
    }
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && !busy && onClose();
    window.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [open, busy, onClose]);

  if (!open) return null;
  const canConfirm = checked && typed.trim() === CONFIRM_WORD && !busy;

  const bullets = [
    candidateCount > 0
      ? <>합격 후보 <b>{candidateCount}명</b>이 <b>최종 합격</b>으로 확정돼요.</>
      : <>합격 후보가 없어 <b>합격자 없이</b> 마무리돼요.</>,
    forPartner
      ? <>합격자에게 앱 푸시·알림함으로 <b>합격 알림</b>이 발송돼요.</>
      : <>ZIGG 오디션은 합격 알림을 <b>보내지 않아요</b> (합격 확정만 기록돼요).</>,
    forPartner
      ? <>합격자의 <b>연락처가 공개</b>되고 ZIGG 운영팀에 결과가 전달돼요.</>
      : <>합격자 목록이 <b>합격자 모니터링</b>에 기록돼요.</>,
    <>마무리 후에는 <b>합격 후보를 바꾸거나 취소할 수 없어요.</b></>,
  ];

  return (
    <div
      onClick={() => !busy && onClose()}
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 100,
        background: "rgba(10,8,20,.55)",
        backdropFilter: "blur(4px)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: 12,
      }}
    >
      <div
        className="zg-modal-card"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        style={{
          ["--zg-modal-w" as string]: "460px",
          background: "#fff",
          borderRadius: 20,
          boxShadow: "0 40px 80px -30px rgba(0,0,0,.45)",
          overflow: "hidden",
          maxHeight: "calc(100dvh - 24px)",
          overflowY: "auto",
        } as React.CSSProperties}
      >
        <div
          style={{
            padding: "22px 22px 18px",
            background: "linear-gradient(150deg, #fff1f0, #fff 70%)",
            borderBottom: "1px solid var(--admin-border)",
          }}
        >
          <div
            style={{
              width: 44,
              height: 44,
              borderRadius: 14,
              background: "var(--admin-red-tint)",
              display: "grid",
              placeItems: "center",
              marginBottom: 12,
            }}
          >
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#e0322a" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
              <path d="M12 3l9.5 16.5h-19z" />
              <path d="M12 10v4.5M12 17.5v.01" />
            </svg>
          </div>
          <div style={{ fontSize: 19, fontWeight: 800, letterSpacing: -0.4 }}>오디션을 마무리할까요?</div>
          <div
            style={{ fontSize: 13, color: "var(--admin-ink-2)", marginTop: 4, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}
            title={auditionTitle}
          >
            {auditionTitle}
          </div>
        </div>

        <div style={{ padding: "18px 22px 22px", display: "flex", flexDirection: "column", gap: 14 }}>
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              padding: "14px 16px",
              borderRadius: 14,
              background: "#f0ecff",
            }}
          >
            <span style={{ fontSize: 13, fontWeight: 700, color: "#6b3ec9" }}>최종 합격 확정 인원</span>
            <span style={{ fontSize: 24, fontWeight: 800, color: "#6b3ec9", fontVariantNumeric: "tabular-nums" }}>
              {candidateCount}명
            </span>
          </div>

          <ul style={{ margin: 0, padding: 0, listStyle: "none", display: "flex", flexDirection: "column", gap: 8 }}>
            {bullets.map((b, i) => (
              <li key={i} style={{ display: "flex", gap: 8, fontSize: 13, lineHeight: 1.55, color: "var(--admin-ink)", wordBreak: "keep-all" }}>
                <span style={{ width: 5, height: 5, borderRadius: "50%", background: i === 3 ? "var(--admin-red)" : "var(--admin-ink-3)", marginTop: 8, flexShrink: 0 }} />
                <span style={{ color: i === 3 ? "var(--admin-red-ink)" : undefined }}>{b}</span>
              </li>
            ))}
          </ul>

          <label style={{ display: "flex", gap: 10, alignItems: "flex-start", fontSize: 13, fontWeight: 600, cursor: "pointer", padding: "12px 14px", borderRadius: 12, border: "1px solid var(--admin-border)", background: checked ? "#fafafc" : "#fff" }}>
            <input type="checkbox" checked={checked} onChange={(e) => setChecked(e.target.checked)} style={{ width: 18, height: 18, marginTop: 1, accentColor: "#e0322a" }} />
            되돌릴 수 없다는 것을 이해했어요.
          </label>

          <div>
            <div style={{ fontSize: 12, fontWeight: 600, color: "var(--admin-ink-2)", marginBottom: 6 }}>
              확인을 위해 <b style={{ color: "var(--admin-ink)" }}>{CONFIRM_WORD}</b> 를 입력하세요
            </div>
            <input
              value={typed}
              onChange={(e) => setTyped(e.target.value)}
              placeholder={CONFIRM_WORD}
              style={{
                width: "100%",
                height: 44,
                borderRadius: 10,
                border: `1px solid ${typed && typed.trim() !== CONFIRM_WORD ? "#ffb4ae" : "var(--admin-border)"}`,
                padding: "0 12px",
                fontSize: 16,
                outline: "none",
              }}
            />
          </div>

          <div style={{ display: "flex", gap: 8, marginTop: 4, flexWrap: "wrap" }}>
            <button
              type="button"
              onClick={onClose}
              disabled={busy}
              style={{ flex: "1 1 120px", height: 46, borderRadius: 12, border: "1px solid var(--admin-border)", background: "#fff", fontWeight: 700, fontSize: 14 }}
            >
              취소
            </button>
            <button
              type="button"
              onClick={onConfirm}
              disabled={!canConfirm}
              style={{
                flex: "2 1 180px",
                height: 46,
                borderRadius: 12,
                background: canConfirm ? "#e0322a" : "#f3c4c0",
                color: "#fff",
                fontWeight: 800,
                fontSize: 14,
                cursor: canConfirm ? "pointer" : "not-allowed",
                boxShadow: canConfirm ? "0 10px 24px -10px rgba(224,50,42,.8)" : "none",
              }}
            >
              {busy ? "확정하는 중…" : "합격 확정하고 마무리"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
