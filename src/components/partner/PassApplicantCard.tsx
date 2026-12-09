"use client";

import React from "react";
import { PassApplicant } from "@/types/partner";
import { countryNameKo } from "@/utils/countryName";
import { cdnImage, cdnImgError } from "@/utils/cdnImage";

export const LockIcon = ({ size = 12, color = "currentColor" }: { size?: number; color?: string }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    <rect x="5" y="11" width="14" height="9.5" rx="2.2" />
    <path d="M8.5 11V8a3.5 3.5 0 017 0v3" />
  </svg>
);

export const StarIcon = ({ filled, size = 14 }: { filled: boolean; size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden fill={filled ? "currentColor" : "none"} stroke="currentColor" strokeWidth="2" strokeLinejoin="round">
    <path d="M12 3.5l2.6 5.5 6 .8-4.4 4.1 1.1 5.9L12 17l-5.3 2.8 1.1-5.9L3.4 9.8l6-.8z" />
  </svg>
);

/**
 * 엔터사 지원자 카드 — 높이 통일(연락처 줄은 잠금 자리 포함 항상 같은 높이),
 * 사진은 고정 비율 + lazy. memo + 안정 콜백으로 목록 추가 로드 시 기존 카드 리렌더 X.
 */
const PassApplicantCard = React.memo(function PassApplicantCard({
  applicant: a,
  finalized,
  busy,
  onOpen,
  onToggleCandidate,
}: {
  applicant: PassApplicant;
  finalized: boolean;
  busy: boolean;
  onOpen: (a: PassApplicant) => void;
  onToggleCandidate: (a: PassApplicant) => void;
}) {
  const photo = a.images?.[0]?.imageKey;
  const passed = !!a.passedAt;
  const meta = [countryNameKo(a.nation), a.gender].filter(Boolean).join(" · ");
  const stats = [a.height && `${a.height}cm`, a.weight && `${a.weight}kg`, a.ageOrYear && `${a.ageOrYear}년생`].filter(Boolean).join(" · ");
  const contact = [a.contactInfo, a.instagramId && `@${a.instagramId}`].filter(Boolean).join(" · ");

  const border = passed ? "#cdb8ff" : a.passCandidate ? "#ffd38a" : "var(--admin-border)";
  return (
    <div
      role="button"
      tabIndex={0}
      onClick={() => onOpen(a)}
      onKeyDown={(e) => e.key === "Enter" && onOpen(a)}
      style={{
        background: "#fff",
        border: `1.5px solid ${border}`,
        borderRadius: 16,
        overflow: "hidden",
        cursor: "pointer",
        display: "flex",
        flexDirection: "column",
        minWidth: 0,
        transition: "box-shadow .15s",
      }}
      onMouseEnter={(e) => (e.currentTarget.style.boxShadow = "0 14px 30px -22px rgba(30,10,80,.45)")}
      onMouseLeave={(e) => (e.currentTarget.style.boxShadow = "none")}
    >
      <div style={{ position: "relative", aspectRatio: "4 / 5", background: photo ? "#f3f3f6" : "linear-gradient(140deg, #c9c2e6, #4a3d7a)" }}>
        {photo ? (
          <img
            src={cdnImage(photo, { width: 400 })}
            onError={cdnImgError(photo)}
            alt=""
            loading="lazy"
            decoding="async"
            style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }}
          />
        ) : (
          <span style={{ position: "absolute", inset: 0, display: "grid", placeItems: "center", color: "rgba(255,255,255,.6)", fontSize: 34, fontWeight: 800 }}>
            {(a.name || "?").slice(0, 1)}
          </span>
        )}
        <div style={{ position: "absolute", top: 8, left: 8, display: "flex", gap: 4 }}>
          {passed ? (
            <span style={pill("#8a38f5", "#fff")}>최종 합격</span>
          ) : a.passCandidate ? (
            <span style={pill("#ffb020", "#1a1030")}>합격 후보</span>
          ) : null}
        </div>
        {(a.videos?.length ?? 0) > 0 && (
          <span style={{ ...pill("rgba(0,0,0,.55)", "#fff"), position: "absolute", top: 8, right: 8 }}>영상 {a.videos.length}</span>
        )}
      </div>

      <div style={{ padding: "11px 12px 12px", display: "flex", flexDirection: "column", gap: 4 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
          <span style={{ fontSize: 14.5, fontWeight: 800, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", minWidth: 0 }} title={a.name}>
            {a.name}
          </span>
          {a.desiredPosition && (
            <span style={{ fontSize: 10.5, fontWeight: 700, padding: "2px 7px", borderRadius: 999, background: "#f0ecff", color: "#6b3ec9", flexShrink: 0 }}>
              {a.desiredPosition}
            </span>
          )}
        </div>
        <div style={line} title={meta}>
          {meta || " "}
        </div>
        <div style={{ ...line, color: "var(--admin-ink-2)", fontWeight: 600 }} title={stats}>
          {stats || " "}
        </div>
        {/* 연락처 줄 — 가려져 있어도 같은 높이 */}
        <div
          style={{
            height: 26,
            marginTop: 4,
            borderRadius: 8,
            display: "flex",
            alignItems: "center",
            gap: 5,
            padding: "0 8px",
            fontSize: 11.5,
            fontWeight: 600,
            background: a.contactHidden ? "#f4f4f7" : "#f0ecff",
            color: a.contactHidden ? "var(--admin-ink-3)" : "#6b3ec9",
            whiteSpace: "nowrap",
            overflow: "hidden",
          }}
          title={a.contactHidden ? "합격 확정 후 공개" : contact}
        >
          {a.contactHidden ? (
            <>
              <LockIcon size={11} /> 합격 확정 후 공개
            </>
          ) : (
            <span style={{ overflow: "hidden", textOverflow: "ellipsis" }}>{contact || "연락처 없음"}</span>
          )}
        </div>
        <button
          type="button"
          disabled={finalized || busy}
          onClick={(e) => {
            e.stopPropagation();
            onToggleCandidate(a);
          }}
          style={{
            marginTop: 6,
            height: 36,
            borderRadius: 10,
            display: "inline-flex",
            alignItems: "center",
            justifyContent: "center",
            gap: 6,
            fontSize: 12.5,
            fontWeight: 700,
            border: a.passCandidate || passed ? "none" : "1px solid var(--admin-border)",
            background: passed ? "#8a38f5" : a.passCandidate ? "#fff4e0" : "#fff",
            color: passed ? "#fff" : a.passCandidate ? "#b06a00" : finalized ? "var(--admin-ink-3)" : "var(--admin-ink)",
            cursor: finalized ? "default" : busy ? "wait" : "pointer",
            opacity: busy ? 0.6 : 1,
          }}
        >
          {passed ? (
            "최종 합격"
          ) : finalized ? (
            "미선정"
          ) : (
            <>
              <StarIcon filled={a.passCandidate} size={13} />
              {a.passCandidate ? "합격 후보" : "후보로 선택"}
            </>
          )}
        </button>
      </div>
    </div>
  );
});

export default PassApplicantCard;

const line: React.CSSProperties = {
  fontSize: 11.5,
  color: "var(--admin-ink-3)",
  whiteSpace: "nowrap",
  overflow: "hidden",
  textOverflow: "ellipsis",
};

function pill(bg: string, fg: string): React.CSSProperties {
  return { fontSize: 10.5, fontWeight: 800, padding: "3px 8px", borderRadius: 999, background: bg, color: fg, backdropFilter: "blur(6px)" };
}
