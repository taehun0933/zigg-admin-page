"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Pagination } from "@mui/material";
import { adminCardStyle, btnSecondary } from "@/components/admin/PageShell";
import {
  AdminNotificationLog,
  AdminNotificationLogPage,
  AdminNotificationSendType,
  getNotificationHistory,
} from "@/apis/notification";

const PAGE_SIZE = 10;
const ROW_HEIGHT = 58;
/** 목록 영역 고정 높이 — 로딩·빈 상태·페이지 이동 때 박스 크기가 안 바뀌게 */
const LIST_HEIGHT = ROW_HEIGHT * PAGE_SIZE;

const TYPE_LABEL: Record<AdminNotificationSendType, { label: string; bg: string; fg: string }> = {
  BROADCAST: { label: "전체 공지", bg: "var(--admin-blue-tint)", fg: "var(--admin-blue)" },
  AUDITION: { label: "오디션", bg: "var(--admin-good-tint)", fg: "var(--admin-good)" },
  INQUIRY_PROMPT: { label: "문의 안내", bg: "var(--admin-warn-tint)", fg: "var(--admin-warn)" },
  DIRECT: { label: "개인 발송", bg: "var(--admin-bg)", fg: "var(--admin-ink-2)" },
  TRAINER_LECTURE: { label: "강사 발송", bg: "var(--admin-warn-tint)", fg: "var(--admin-warn)" },
};

type Filter = "ALL" | "TRAINER_LECTURE";
const FILTERS: { id: Filter; label: string }[] = [
  { id: "ALL", label: "전체" },
  { id: "TRAINER_LECTURE", label: "강사 → 수강생" },
];

/** 서버 LocalDateTime 은 UTC 벽시계("Z" 없음) → KST 로 표시 */
const formatKst = (utc: string) =>
  new Date(utc.endsWith("Z") ? utc : `${utc}Z`).toLocaleString("ko-KR", {
    timeZone: "Asia/Seoul",
    year: "2-digit",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });

const targetText = (log: AdminNotificationLog) => {
  if (log.sendType === "TRAINER_LECTURE") {
    const n = log.sentCount ?? log.targetUserIds.length;
    return `수강생 ${n}명`;
  }
  if (log.sendType !== "DIRECT") return "전체 유저";
  const req = log.requestedCount ?? log.targetUserIds.length;
  const sent = log.sentCount ?? 0;
  return sent === req ? `${req}명` : `${req}명 중 ${sent}명`;
};

interface NotificationHistoryProps {
  /** 바뀌면 첫 페이지부터 다시 불러온다 (발송 직후 갱신용) */
  refreshKey: number;
  /** 지정하면 이 함수로 불러온다 (강사 화면: 내 클래스 발송 기록). 없으면 관리자 전체 기록 + 종류 필터 */
  fetchPage?: (page: number, size: number) => Promise<AdminNotificationLogPage>;
  title?: string;
  emptyText?: string;
}

/**
 * "발송 기록" — 관리자가 보낸 알림(전체·오디션·문의 안내·개인)과 강사가 수강생에게 보낸 알림, 최신순.
 */
const NotificationHistory: React.FC<NotificationHistoryProps> = ({
  refreshKey,
  fetchPage,
  title = "발송 기록",
  emptyText = "아직 발송 기록이 없어요.",
}) => {
  const [page, setPage] = useState(0);
  const [filter, setFilter] = useState<Filter>("ALL");
  const [data, setData] = useState<AdminNotificationLogPage | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(
    async (p: number) => {
      setLoading(true);
      setError(null);
      try {
        setData(
          fetchPage
            ? await fetchPage(p, PAGE_SIZE)
            : await getNotificationHistory(p, PAGE_SIZE, filter === "ALL" ? undefined : filter)
        );
      } catch (e: any) {
        setError(e?.message || "발송 기록을 불러오지 못했어요.");
      } finally {
        setLoading(false);
      }
    },
    [fetchPage, filter]
  );

  useEffect(() => {
    setPage(0);
    load(0);
  }, [refreshKey, load]);

  const items = data?.items ?? [];

  return (
    <div style={{ ...adminCardStyle, padding: "18px 22px" }}>
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 12,
          flexWrap: "wrap",
          marginBottom: 12,
        }}
      >
        <div>
          <div style={{ fontSize: 15, fontWeight: 700 }}>{title}</div>
          <div style={{ fontSize: 12, color: "var(--admin-ink-3)", marginTop: 4 }}>
            {data ? `${data.totalCount.toLocaleString("ko-KR")}건` : " "} · 최신순
          </div>
        </div>
        <div style={{ display: "flex", gap: 6, flexWrap: "wrap", alignItems: "center" }}>
          {!fetchPage &&
            FILTERS.map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setFilter(f.id)}
                style={{
                  height: 32,
                  padding: "0 12px",
                  borderRadius: 999,
                  fontSize: 12.5,
                  fontWeight: 600,
                  border: "1px solid var(--admin-border)",
                  background: filter === f.id ? "var(--admin-blue-tint)" : "#fff",
                  color: filter === f.id ? "var(--admin-blue)" : "var(--admin-ink-2)",
                }}
              >
                {f.label}
              </button>
            ))}
          <button style={btnSecondary} onClick={() => load(page)} disabled={loading}>
            새로고침
          </button>
        </div>
      </div>

      <div className="zg-table-scroll" style={{ height: LIST_HEIGHT, overflowY: "auto" }}>
        <div className="zg-table-inner" style={{ minWidth: 680 }}>
          {error ? (
            <div style={{ ...emptyMsg, color: "var(--admin-red-ink)", height: LIST_HEIGHT }}>{error}</div>
          ) : loading && !data ? (
            <div style={{ ...emptyMsg, height: LIST_HEIGHT }}>불러오는 중…</div>
          ) : items.length === 0 ? (
            <div style={{ ...emptyMsg, height: LIST_HEIGHT }}>{emptyText}</div>
          ) : (
            items.map((log) => <Row key={log.id} log={log} />)
          )}
        </div>
      </div>

      {/* 페이지 영역도 항상 자리 유지 */}
      <div style={{ height: 44, display: "flex", justifyContent: "center", alignItems: "flex-end" }}>
        {data && data.totalPages > 1 && (
          <Pagination
            count={data.totalPages}
            page={page + 1}
            size="small"
            onChange={(_, p) => {
              setPage(p - 1);
              load(p - 1);
            }}
          />
        )}
      </div>
    </div>
  );
};

const Row: React.FC<{ log: AdminNotificationLog }> = ({ log }) => {
  const t = TYPE_LABEL[log.sendType] ?? TYPE_LABEL.DIRECT;
  const detail = [
    log.body ?? "",
    log.sendType === "DIRECT" && log.targetUserIds.length ? `대상 userId: ${log.targetUserIds.join(", ")}` : "",
    log.auditionId ? `오디션 #${log.auditionId}` : "",
    log.lectureTitle ? `클래스: ${log.lectureTitle}` : "",
    log.imageUrls.length ? `이미지 ${log.imageUrls.length}장` : "",
  ]
    .filter(Boolean)
    .join("\n");
  return (
    <div
      style={{
        height: ROW_HEIGHT,
        display: "grid",
        gridTemplateColumns: "112px 84px minmax(0,1fr) 110px 90px",
        alignItems: "center",
        gap: 12,
        borderBottom: "1px solid var(--admin-border)",
        fontSize: 13,
      }}
    >
      <span style={{ color: "var(--admin-ink-2)", fontVariantNumeric: "tabular-nums" }}>
        {formatKst(log.createdAt)}
      </span>
      <span
        style={{
          justifySelf: "start",
          padding: "3px 9px",
          borderRadius: 10,
          fontSize: 11.5,
          fontWeight: 700,
          background: t.bg,
          color: t.fg,
          whiteSpace: "nowrap",
        }}
      >
        {t.label}
      </span>
      <div style={{ minWidth: 0 }} title={`${log.title}\n${detail}`}>
        <div style={ellipsis}>
          <b style={{ color: "var(--admin-ink)" }}>{log.title}</b>
        </div>
        <div style={{ ...ellipsis, fontSize: 12, color: "var(--admin-ink-3)", marginTop: 2 }}>
          {[log.lectureTitle && `[${log.lectureTitle}]`, log.body].filter(Boolean).join(" ") || " "}
        </div>
      </div>
      <span style={{ color: "var(--admin-ink-2)", ...ellipsis }} title={targetText(log)}>
        {targetText(log)}
      </span>
      <span style={{ color: "var(--admin-ink-2)", ...ellipsis }} title={log.senderName ?? ""}>
        {log.senderName ?? (log.senderUserId ? `#${log.senderUserId}` : "-")}
      </span>
    </div>
  );
};

const ellipsis: React.CSSProperties = {
  overflow: "hidden",
  textOverflow: "ellipsis",
  whiteSpace: "nowrap",
};

const emptyMsg: React.CSSProperties = {
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  fontSize: 13,
  color: "var(--admin-ink-3)",
};

export default NotificationHistory;
