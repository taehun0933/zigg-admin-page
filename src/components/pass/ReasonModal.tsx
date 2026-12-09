"use client";

import React, { useEffect, useState } from "react";

/** 반려 사유 입력 모달 (선택 입력) — 엔터사 가입·오디션 심사 공용 */
export default function ReasonModal({
  open,
  title,
  subject,
  busy,
  onSubmit,
  onClose,
}: {
  open: boolean;
  title: string;
  subject: string;
  busy: boolean;
  onSubmit: (reason: string) => void;
  onClose: () => void;
}) {
  const [reason, setReason] = useState("");
  useEffect(() => {
    if (open) setReason("");
  }, [open]);
  if (!open) return null;
  return (
    <div
      onClick={() => !busy && onClose()}
      style={{ position: "fixed", inset: 0, zIndex: 100, background: "rgba(10,8,20,.5)", display: "flex", alignItems: "center", justifyContent: "center", padding: 12 }}
    >
      <div
        className="zg-modal-card"
        onClick={(e) => e.stopPropagation()}
        style={{ ["--zg-modal-w" as string]: "440px", background: "#fff", borderRadius: 18, padding: 22, display: "flex", flexDirection: "column", gap: 12 } as React.CSSProperties}
      >
        <div>
          <div style={{ fontSize: 17, fontWeight: 800 }}>{title}</div>
          <div style={{ fontSize: 13, color: "var(--admin-ink-2)", marginTop: 4, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }} title={subject}>
            {subject}
          </div>
        </div>
        <textarea
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          rows={4}
          maxLength={500}
          placeholder="반려 사유 (선택) — 상대방에게 메일·화면으로 전달돼요."
          style={{ width: "100%", borderRadius: 10, border: "1px solid var(--admin-border)", padding: "10px 12px", fontSize: 16, lineHeight: 1.55, resize: "vertical", outline: "none" }}
        />
        <div style={{ display: "flex", gap: 8, justifyContent: "flex-end", flexWrap: "wrap" }}>
          <button type="button" onClick={onClose} disabled={busy} style={{ height: 40, padding: "0 16px", borderRadius: 10, border: "1px solid var(--admin-border)", background: "#fff", fontWeight: 600, fontSize: 13 }}>
            취소
          </button>
          <button
            type="button"
            onClick={() => onSubmit(reason.trim())}
            disabled={busy}
            style={{ height: 40, padding: "0 18px", borderRadius: 10, background: "var(--admin-red)", color: "#fff", fontWeight: 700, fontSize: 13, opacity: busy ? 0.6 : 1 }}
          >
            {busy ? "처리 중…" : "반려하기"}
          </button>
        </div>
      </div>
    </div>
  );
}
