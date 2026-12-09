"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  TrainerNotification,
  getTrainerNotifications,
  getTrainerUnreadCount,
  markAllTrainerNotificationsRead,
  markTrainerNotificationRead,
  trainerNotificationPath,
} from "@/apis/trainer";

const POLL_MS = 30_000;
const PANEL_HEIGHT = 420;
const TOAST_MS = 6_000;

const timeAgo = (utc: string) => {
  const t = new Date(utc.endsWith("Z") ? utc : `${utc}Z`).getTime();
  const sec = Math.max(0, Math.floor((Date.now() - t) / 1000));
  if (sec < 60) return "방금";
  if (sec < 3600) return `${Math.floor(sec / 60)}분 전`;
  if (sec < 86400) return `${Math.floor(sec / 3600)}시간 전`;
  return `${Math.floor(sec / 86400)}일 전`;
};

/**
 * 강사 상단바 알림 — 30초마다(+탭 복귀 시) 안 읽은 개수 확인, 늘면 오른쪽 아래 토스트.
 * 패널은 고정 높이 + 안쪽 스크롤 (불러오는 중·빈 상태도 같은 높이).
 */
const TrainerNotificationBell: React.FC<{ compact?: boolean }> = ({ compact = false }) => {
  const router = useRouter();
  const [unread, setUnread] = useState(0);
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<TrainerNotification[] | null>(null);
  const [toast, setToast] = useState<TrainerNotification | null>(null);
  const lastUnread = useRef<number | null>(null);
  const wrapRef = useRef<HTMLDivElement>(null);

  const refreshCount = useCallback(async () => {
    try {
      const count = await getTrainerUnreadCount();
      const prev = lastUnread.current;
      lastUnread.current = count;
      setUnread((u) => (u === count ? u : count));
      // 첫 조회는 토스트 없이, 그 뒤 개수가 늘었을 때만 최신 알림을 토스트로
      if (prev !== null && count > prev) {
        const list = await getTrainerNotifications(0);
        setItems(list);
        const newest = list.find((n) => !n.isRead);
        if (newest) setToast(newest);
      }
    } catch {
      // 조용히 무시 (다음 주기에 재시도)
    }
  }, []);

  useEffect(() => {
    refreshCount();
    const timer = window.setInterval(refreshCount, POLL_MS);
    const onVisible = () => {
      if (document.visibilityState === "visible") refreshCount();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [refreshCount]);

  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(null), TOAST_MS);
    return () => window.clearTimeout(t);
  }, [toast]);

  // 패널 밖 클릭 시 닫기
  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, [open]);

  const togglePanel = async () => {
    const next = !open;
    setOpen(next);
    if (next) {
      try {
        setItems(await getTrainerNotifications(0));
      } catch {
        setItems((prev) => prev ?? []);
      }
    }
  };

  const openItem = async (n: TrainerNotification) => {
    setOpen(false);
    setToast(null);
    if (!n.isRead) {
      setItems((prev) => prev?.map((i) => (i.id === n.id ? { ...i, isRead: true } : i)) ?? prev);
      setUnread((u) => Math.max(0, u - 1));
      lastUnread.current = Math.max(0, (lastUnread.current ?? 1) - 1);
      markTrainerNotificationRead(n.id).catch(() => {});
    }
    router.push(trainerNotificationPath(n));
  };

  const readAll = async () => {
    setItems((prev) => prev?.map((i) => ({ ...i, isRead: true })) ?? prev);
    setUnread(0);
    lastUnread.current = 0;
    markAllTrainerNotificationsRead().catch(() => {});
  };

  return (
    <div ref={wrapRef} style={{ position: "relative", flexShrink: 0 }}>
      <button
        type="button"
        onClick={togglePanel}
        title={unread > 0 ? `안 읽은 알림 ${unread}개` : "알림"}
        aria-label="알림"
        style={{
          position: "relative",
          width: 36,
          height: 36,
          borderRadius: 8,
          display: "grid",
          placeItems: "center",
          background: open ? "#f4f5f8" : "transparent",
        }}
      >
        <span
          aria-hidden
          style={{
            width: 20,
            height: 20,
            display: "block",
            backgroundColor: "var(--admin-ink-2)",
            WebkitMask: "url(/icons/admin/bell.svg) center / contain no-repeat",
            mask: "url(/icons/admin/bell.svg) center / contain no-repeat",
          }}
        />
        {unread > 0 && (
          <span
            style={{
              position: "absolute",
              top: 3,
              right: 2,
              minWidth: 16,
              height: 16,
              padding: "0 4px",
              borderRadius: 999,
              background: "#ff453a",
              color: "#fff",
              fontSize: 10,
              fontWeight: 700,
              display: "grid",
              placeItems: "center",
              border: "1.5px solid #fff",
              lineHeight: 1,
              fontVariantNumeric: "tabular-nums",
            }}
          >
            {unread > 99 ? "99+" : unread}
          </span>
        )}
      </button>

      {open && (
        <div
          style={{
            position: compact ? "fixed" : "absolute",
            top: compact ? "calc(var(--admin-topbar-h) + 6px)" : 44,
            right: compact ? 12 : 0,
            left: compact ? 12 : "auto",
            width: compact ? "auto" : 360,
            height: PANEL_HEIGHT,
            background: "#fff",
            border: "1px solid var(--admin-border)",
            borderRadius: 14,
            boxShadow: "0 18px 40px -12px rgba(0,0,0,.22)",
            zIndex: 60,
            display: "flex",
            flexDirection: "column",
            overflow: "hidden",
          }}
        >
          <div
            style={{
              height: 48,
              flexShrink: 0,
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              padding: "0 14px 0 16px",
              borderBottom: "1px solid var(--admin-border)",
            }}
          >
            <b style={{ fontSize: 14 }}>알림</b>
            <button
              type="button"
              onClick={readAll}
              disabled={unread === 0}
              style={{
                fontSize: 12.5,
                fontWeight: 600,
                color: unread === 0 ? "var(--admin-ink-3)" : "var(--admin-blue)",
                padding: "6px 4px",
              }}
            >
              모두 읽음
            </button>
          </div>
          <div style={{ flex: 1, overflowY: "auto" }}>
            {items === null ? (
              <div style={emptyMsg}>불러오는 중…</div>
            ) : items.length === 0 ? (
              <div style={emptyMsg}>아직 받은 알림이 없어요.</div>
            ) : (
              items.map((n) => <Item key={n.id} n={n} onClick={openItem} />)
            )}
          </div>
        </div>
      )}

      {toast && (
        <button
          type="button"
          onClick={() => openItem(toast)}
          style={{
            position: "fixed",
            right: 16,
            bottom: 16,
            left: compact ? 16 : "auto",
            width: compact ? "auto" : 340,
            zIndex: 70,
            textAlign: "left",
            background: "#fff",
            border: "1px solid var(--admin-border)",
            borderLeft: "4px solid var(--admin-blue)",
            borderRadius: 12,
            padding: "12px 14px",
            boxShadow: "0 18px 40px -12px rgba(0,0,0,.25)",
          }}
        >
          <div style={{ fontSize: 12, color: "var(--admin-blue)", fontWeight: 700, marginBottom: 3 }}>새 알림</div>
          <div style={{ ...ellipsis, fontSize: 14, fontWeight: 700, color: "var(--admin-ink)" }} title={toast.title}>
            {toast.title}
          </div>
          <div style={{ ...ellipsis, fontSize: 12.5, color: "var(--admin-ink-3)", marginTop: 2, minHeight: 17 }}>
            {toast.body ?? ""}
          </div>
        </button>
      )}
    </div>
  );
};

const Item: React.FC<{ n: TrainerNotification; onClick: (n: TrainerNotification) => void }> = React.memo(
  ({ n, onClick }) => (
    <button
      type="button"
      onClick={() => onClick(n)}
      style={{
        width: "100%",
        height: 68,
        display: "grid",
        gridTemplateColumns: "8px minmax(0,1fr) auto",
        alignItems: "center",
        gap: 10,
        padding: "0 14px 0 12px",
        textAlign: "left",
        borderBottom: "1px solid var(--admin-border)",
        background: n.isRead ? "#fff" : "var(--admin-blue-tint)",
      }}
    >
      <span
        style={{
          width: 7,
          height: 7,
          borderRadius: "50%",
          background: n.isRead ? "transparent" : "var(--admin-blue)",
        }}
      />
      <span style={{ minWidth: 0 }} title={`${n.title}\n${n.body ?? ""}`}>
        <span style={{ ...ellipsis, display: "block", fontSize: 13.5, fontWeight: 600, color: "var(--admin-ink)" }}>
          {n.title}
        </span>
        <span style={{ ...ellipsis, display: "block", fontSize: 12, color: "var(--admin-ink-3)", marginTop: 2, minHeight: 16 }}>
          {n.body ?? ""}
        </span>
      </span>
      <span style={{ fontSize: 11.5, color: "var(--admin-ink-3)", whiteSpace: "nowrap" }}>{timeAgo(n.createdAt)}</span>
    </button>
  )
);
Item.displayName = "TrainerNotificationItem";

const ellipsis: React.CSSProperties = {
  overflow: "hidden",
  textOverflow: "ellipsis",
  whiteSpace: "nowrap",
};

const emptyMsg: React.CSSProperties = {
  height: "100%",
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  fontSize: 13,
  color: "var(--admin-ink-3)",
};

export default TrainerNotificationBell;
