"use client";

import React, { useCallback, useState } from "react";
import { adminCardStyle, btnPrimary, btnSecondary, inputStyle } from "@/components/admin/PageShell";
import NotificationHistory from "@/components/admin/NotificationHistory";
import UserAvatar from "@/components/admin/UserAvatar";
import { LectureStudent, getLectureNoticeHistory, sendLectureNotice } from "@/apis/lecture";

const MAX_TITLE = 100;
const MAX_BODY = 1000;
/** 학생 고르는 목록 고정 높이 (전체 ↔ 선택 전환해도 박스가 안 튀게 항상 자리 유지) */
const PICKER_HEIGHT = 220;

type Target = "ALL" | "PICK";

// 강사 → 내 클래스 수강생 알림 보내기 + 보낸 기록
const LectureNoticePanel: React.FC<{ lectureId: number; students: LectureStudent[] }> = ({ lectureId, students }) => {
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [target, setTarget] = useState<Target>("ALL");
  const [picked, setPicked] = useState<Set<number>>(new Set());
  const [confirming, setConfirming] = useState(false);
  const [sending, setSending] = useState(false);
  const [msg, setMsg] = useState<{ kind: "ok" | "error"; text: string } | null>(null);
  const [historyKey, setHistoryKey] = useState(0);

  const recipientCount = target === "ALL" ? students.length : picked.size;
  const canSend = title.trim() !== "" && recipientCount > 0 && !sending;

  const toggle = (id: number) =>
    setPicked((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const send = async () => {
    if (!canSend) return;
    setSending(true);
    setMsg(null);
    try {
      const res = await sendLectureNotice(lectureId, {
        title: title.trim(),
        body: body.trim() || null,
        studentIds: target === "ALL" ? null : Array.from(picked),
      });
      setMsg({ kind: "ok", text: `수강생 ${res.sentCount}명에게 보냈어요.` });
      setTitle("");
      setBody("");
      setPicked(new Set());
      setHistoryKey((k) => k + 1);
    } catch (e: any) {
      setMsg({ kind: "error", text: e?.message || "알림을 보내지 못했어요." });
    } finally {
      setSending(false);
      setConfirming(false);
    }
  };

  const fetchHistory = useCallback(
    (page: number, size: number) => getLectureNoticeHistory(lectureId, page, size),
    [lectureId]
  );

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
      <div style={{ ...adminCardStyle, padding: 22, display: "flex", flexDirection: "column", gap: 16 }}>
        <Field label={`제목 (${title.length}/${MAX_TITLE})`}>
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value.slice(0, MAX_TITLE))}
            placeholder="예) 이번 주 과제 마감은 일요일 밤 12시예요"
            style={{ ...inputStyle, fontSize: 16 }}
          />
        </Field>
        <Field label={`내용 (선택 · ${body.length}/${MAX_BODY})`}>
          <textarea
            value={body}
            onChange={(e) => setBody(e.target.value.slice(0, MAX_BODY))}
            placeholder="비우면 클래스 이름이 내용으로 표시돼요."
            style={{ ...inputStyle, height: 110, padding: "10px 12px", resize: "none", lineHeight: 1.55, fontSize: 16 }}
          />
        </Field>

        <Field label="받는 사람">
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            {(
              [
                { id: "ALL", label: `수강생 전체 (${students.length}명)` },
                { id: "PICK", label: `직접 고르기${picked.size ? ` (${picked.size}명)` : ""}` },
              ] as { id: Target; label: string }[]
            ).map((o) => (
              <button
                key={o.id}
                type="button"
                onClick={() => setTarget(o.id)}
                style={{
                  ...btnSecondary,
                  height: 34,
                  borderRadius: 999,
                  background: target === o.id ? "var(--admin-blue-tint)" : "#fff",
                  color: target === o.id ? "var(--admin-blue)" : "var(--admin-ink-2)",
                  borderColor: target === o.id ? "var(--admin-blue)" : "var(--admin-border)",
                }}
              >
                {o.label}
              </button>
            ))}
          </div>
          <div
            style={{
              height: PICKER_HEIGHT,
              overflowY: "auto",
              border: "1px solid var(--admin-border)",
              borderRadius: 10,
              background: target === "ALL" ? "#fafafc" : "#fff",
            }}
          >
            {students.length === 0 ? (
              <div style={emptyMsg}>아직 수강생이 없어요.</div>
            ) : (
              students.map((st) => {
                const on = target === "ALL" || picked.has(st.userId);
                const name = st.name || st.nickname || `#${st.userId}`;
                return (
                  <label
                    key={st.userId}
                    style={{
                      height: 48,
                      display: "flex",
                      alignItems: "center",
                      gap: 10,
                      padding: "0 12px",
                      borderBottom: "1px solid var(--admin-border)",
                      cursor: target === "ALL" ? "default" : "pointer",
                      opacity: target === "ALL" ? 0.7 : 1,
                    }}
                  >
                    <input
                      type="checkbox"
                      checked={on}
                      disabled={target === "ALL"}
                      onChange={() => toggle(st.userId)}
                      style={{ width: 16, height: 16 }}
                    />
                    <UserAvatar url={st.profileImageUrl} size={28} />
                    <span
                      title={name}
                      style={{ fontSize: 13.5, fontWeight: 600, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}
                    >
                      {name}
                    </span>
                    {st.nickname && st.name && (
                      <span style={{ fontSize: 12, color: "var(--admin-ink-3)", whiteSpace: "nowrap" }}>@{st.nickname}</span>
                    )}
                  </label>
                );
              })
            )}
          </div>
        </Field>

        <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
          {/* 결과 줄은 항상 자리 유지 */}
          <div
            title={msg?.text}
            style={{
              flex: "1 1 200px",
              minWidth: 0,
              height: 20,
              lineHeight: "20px",
              fontSize: 13,
              color: msg?.kind === "error" ? "var(--admin-red-ink)" : "var(--admin-blue)",
              overflow: "hidden",
              textOverflow: "ellipsis",
              whiteSpace: "nowrap",
            }}
          >
            {confirming ? `${recipientCount}명에게 보낼까요? 보낸 뒤에는 취소할 수 없어요.` : msg?.text ?? ""}
          </div>
          {confirming ? (
            <>
              <button type="button" style={btnSecondary} onClick={() => setConfirming(false)} disabled={sending}>
                취소
              </button>
              <button type="button" style={btnPrimary} onClick={send} disabled={sending}>
                {sending ? "보내는 중…" : "보내기"}
              </button>
            </>
          ) : (
            <button
              type="button"
              disabled={!canSend}
              onClick={() => {
                setMsg(null);
                setConfirming(true);
              }}
              style={{ ...btnPrimary, background: canSend ? "var(--admin-blue)" : "#c4c4cc", cursor: canSend ? "pointer" : "not-allowed" }}
            >
              {recipientCount}명에게 알림 보내기
            </button>
          )}
        </div>
      </div>

      <NotificationHistory
        refreshKey={historyKey}
        fetchPage={fetchHistory}
        title="보낸 알림"
        emptyText="아직 수강생에게 보낸 알림이 없어요."
      />
    </div>
  );
};

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 7 }}>
      <span style={{ fontSize: 13, fontWeight: 600, color: "var(--admin-ink-2)" }}>{label}</span>
      {children}
    </div>
  );
}

const emptyMsg: React.CSSProperties = {
  height: "100%",
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  fontSize: 13,
  color: "var(--admin-ink-3)",
};

export default LectureNoticePanel;
