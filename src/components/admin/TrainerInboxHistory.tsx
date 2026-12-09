"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Pagination } from "@mui/material";
import { adminCardStyle, btnSecondary } from "@/components/admin/PageShell";
import {
  AdminTrainerNotification,
  AdminTrainerNotificationPage,
  getTrainerInboxNotifications,
} from "@/apis/notification";

const PAGE_SIZE = 10;
const ROW_HEIGHT = 58;
/** 목록 영역 고정 높이 — 로딩·빈 상태·페이지 이동 때 박스 크기가 안 바뀌게 */
const LIST_HEIGHT = ROW_HEIGHT * PAGE_SIZE;

const TYPE_LABEL: Record<AdminTrainerNotification["type"], { label: string; bg: string; fg: string }> = {
  TRAINER_APPROVED: { label: "강사 승인", bg: "var(--admin-good-tint)", fg: "var(--admin-good)" },
  LECTURE_APPROVED: { label: "클래스 승인", bg: "var(--admin-good-tint)", fg: "var(--admin-good)" },
  LECTURE_REJECTED: { label: "클래스 반려", bg: "var(--admin-warn-tint)", fg: "var(--admin-warn)" },
  LECTURE_SUBMISSION: { label: "과제 제출", bg: "var(--admin-blue-tint)", fg: "var(--admin-blue)" },
};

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

/** 관리자: 강사들이 받은 알림 전체 (누가·언제·읽었는지) */
const TrainerInboxHistory: React.FC = () => {
  const [page, setPage] = useState(0);
  const [data, setData] = useState<AdminTrainerNotificationPage | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async (p: number) => {
    setLoading(true);
    setError(null);
    try {
      setData(await getTrainerInboxNotifications(p, PAGE_SIZE));
    } catch (e: any) {
      setError(e?.message || "강사 알림을 불러오지 못했어요.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load(0);
  }, [load]);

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
          <div style={{ fontSize: 15, fontWeight: 700 }}>강사 알림함</div>
          <div style={{ fontSize: 12, color: "var(--admin-ink-3)", marginTop: 4 }}>
            {data ? `${data.totalCount.toLocaleString("ko-KR")}건` : " "} · 최신순
          </div>
        </div>
        <button style={btnSecondary} onClick={() => load(page)} disabled={loading}>
          새로고침
        </button>
      </div>

      <div className="zg-table-scroll" style={{ height: LIST_HEIGHT, overflowY: "auto" }}>
        <div className="zg-table-inner" style={{ minWidth: 640 }}>
          {error ? (
            <div style={{ ...emptyMsg, color: "var(--admin-red-ink)", height: LIST_HEIGHT }}>{error}</div>
          ) : loading && !data ? (
            <div style={{ ...emptyMsg, height: LIST_HEIGHT }}>불러오는 중…</div>
          ) : items.length === 0 ? (
            <div style={{ ...emptyMsg, height: LIST_HEIGHT }}>아직 강사에게 간 알림이 없어요.</div>
          ) : (
            items.map((n) => <Row key={n.id} n={n} />)
          )}
        </div>
      </div>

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

const Row: React.FC<{ n: AdminTrainerNotification }> = ({ n }) => {
  const t = TYPE_LABEL[n.type] ?? TYPE_LABEL.LECTURE_SUBMISSION;
  const trainer = n.trainerName ?? `#${n.trainerUserId}`;
  return (
    <div
      style={{
        height: ROW_HEIGHT,
        display: "grid",
        gridTemplateColumns: "112px 84px minmax(0,1fr) 110px 56px",
        alignItems: "center",
        gap: 12,
        borderBottom: "1px solid var(--admin-border)",
        fontSize: 13,
      }}
    >
      <span style={{ color: "var(--admin-ink-2)", fontVariantNumeric: "tabular-nums" }}>{formatKst(n.createdAt)}</span>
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
      <div style={{ minWidth: 0 }} title={`${n.title}\n${n.body ?? ""}`}>
        <div style={ellipsis}>
          <b style={{ color: "var(--admin-ink)" }}>{n.title}</b>
        </div>
        <div style={{ ...ellipsis, fontSize: 12, color: "var(--admin-ink-3)", marginTop: 2 }}>{n.body || " "}</div>
      </div>
      <span style={{ color: "var(--admin-ink-2)", ...ellipsis }} title={trainer}>
        {trainer}
      </span>
      <span style={{ fontSize: 12, fontWeight: 600, color: n.isRead ? "var(--admin-ink-3)" : "var(--admin-blue)" }}>
        {n.isRead ? "읽음" : "안 읽음"}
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

export default TrainerInboxHistory;
