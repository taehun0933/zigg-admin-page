"use client";

import React, { useEffect, useState } from "react";
import { PassApplicant } from "@/types/partner";
import { countryNameKo } from "@/utils/countryName";
import { fmtDateTime } from "./format";
import { LockIcon, StarIcon } from "./PassApplicantCard";
import AdminIcon from "@/components/admin/AdminIcon";
import { useIsMobile } from "@/components/admin/useIsMobile";

/** 엔터사 지원자 상세 — 고정 높이 + 안쪽 스크롤 (지원자를 넘겨도 모달 크기 그대로) */
export default function PassApplicantModal({
  applicant: a,
  finalized,
  busy,
  onClose,
  onPrev,
  onNext,
  onToggleCandidate,
}: {
  applicant: PassApplicant | null;
  finalized: boolean;
  busy: boolean;
  onClose: () => void;
  onPrev?: () => void;
  onNext?: () => void;
  onToggleCandidate: (a: PassApplicant) => void;
}) {
  const isMobile = useIsMobile();
  const [media, setMedia] = useState(0);
  useEffect(() => setMedia(0), [a?.id]);

  useEffect(() => {
    if (!a) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      if (e.key === "ArrowLeft") onPrev?.();
      if (e.key === "ArrowRight") onNext?.();
    };
    window.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [a, onClose, onPrev, onNext]);

  if (!a) return null;

  const mediaList: ({ kind: "img"; url: string } | { kind: "video"; url: string; poster?: string | null })[] = [
    ...(a.videos ?? []).map((v) => ({ kind: "video" as const, url: v.videoUrl, poster: v.thumbnailUrl })),
    ...(a.images ?? []).map((i) => ({ kind: "img" as const, url: i.imageKey })),
  ];
  const cur = mediaList[media];
  const passed = !!a.passedAt;

  const rows: [string, React.ReactNode][] = [
    ["포지션", a.desiredPosition || "-"],
    ["국적 · 성별", [countryNameKo(a.nation), a.gender].filter(Boolean).join(" · ") || "-"],
    ["키 · 몸무게", [a.height && `${a.height}cm`, a.weight && `${a.weight}kg`].filter(Boolean).join(" · ") || "-"],
    ["출생", a.ageOrYear ? `${a.ageOrYear}년생` : "-"],
    ["지원일", fmtDateTime(a.createdAt)],
  ];

  return (
    <div
      onClick={onClose}
      style={{ position: "fixed", inset: 0, zIndex: 90, background: "rgba(10,8,20,.6)", backdropFilter: "blur(4px)", display: "flex", alignItems: "center", justifyContent: "center", padding: 12 }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          width: "100%",
          maxWidth: 940,
          height: "min(640px, calc(100dvh - 24px))",
          background: "#fff",
          borderRadius: 22,
          overflow: "hidden",
          display: "grid",
          gridTemplateColumns: isMobile ? "minmax(0, 1fr)" : "minmax(0, 1.05fr) minmax(0, 1fr)",
          gridTemplateRows: isMobile ? "minmax(0, 42%) minmax(0, 1fr)" : "minmax(0, 1fr)",
        }}
      >
        {/* 미디어 */}
        <div style={{ background: "#0d0b14", display: "flex", flexDirection: "column", minHeight: 0 }}>
          <div style={{ flex: 1, minHeight: 0, display: "grid", placeItems: "center", position: "relative" }}>
            {cur ? (
              cur.kind === "video" ? (
                <video key={cur.url} src={cur.url} poster={cur.poster ?? undefined} controls playsInline style={{ width: "100%", height: "100%", objectFit: "contain", background: "#000" }} />
              ) : (
                <img src={cur.url} alt="" style={{ width: "100%", height: "100%", objectFit: "contain" }} />
              )
            ) : (
              <span style={{ color: "rgba(255,255,255,.5)", fontSize: 13 }}>등록된 사진·영상이 없어요</span>
            )}
          </div>
          <div style={{ height: 72, flexShrink: 0, display: "flex", gap: 6, padding: 10, overflowX: "auto" }}>
            {mediaList.map((m, i) => (
              <button
                key={`${m.url}-${i}`}
                type="button"
                onClick={() => setMedia(i)}
                style={{
                  width: 52,
                  height: 52,
                  flexShrink: 0,
                  borderRadius: 9,
                  overflow: "hidden",
                  background: "#24202f",
                  outline: i === media ? "2px solid #b388ff" : "none",
                  position: "relative",
                }}
              >
                {(m.kind === "img" ? m.url : m.poster) && (
                  <img src={(m.kind === "img" ? m.url : m.poster) as string} alt="" loading="lazy" style={{ width: "100%", height: "100%", objectFit: "cover" }} />
                )}
                {m.kind === "video" && (
                  <span style={{ position: "absolute", inset: 0, display: "grid", placeItems: "center" }}>
                    <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden>
                      <path d="M7 4.5v15l13-7.5z" fill="#fff" />
                    </svg>
                  </span>
                )}
              </button>
            ))}
          </div>
        </div>

        {/* 정보 */}
        <div style={{ display: "flex", flexDirection: "column", minHeight: 0 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 8, padding: "14px 16px", borderBottom: "1px solid var(--admin-border)" }}>
            <button type="button" onClick={onPrev} disabled={!onPrev} style={navBtn(!onPrev)} title="이전 지원자"><AdminIcon name="chevronLeft_black" size={16} style={{ margin: "0 auto" }} /></button>
            <button type="button" onClick={onNext} disabled={!onNext} style={navBtn(!onNext)} title="다음 지원자"><AdminIcon name="chevronRight_black" size={16} style={{ margin: "0 auto" }} /></button>
            <span style={{ flex: 1 }} />
            <button type="button" onClick={onClose} style={navBtn(false)} title="닫기"><AdminIcon name="x" size={14} style={{ margin: "0 auto" }} /></button>
          </div>
          <div style={{ flex: 1, minHeight: 0, overflowY: "auto", padding: "18px 20px" }}>
            <div style={{ display: "flex", alignItems: "center", gap: 8, minHeight: 24 }}>
              {passed ? (
                <span style={badge("#8a38f5", "#fff")}>최종 합격 · {fmtDateTime(a.passedAt)}</span>
              ) : a.passCandidate ? (
                <span style={badge("#fff4e0", "#b06a00")}>합격 후보</span>
              ) : null}
            </div>
            <div style={{ fontSize: 24, fontWeight: 850, letterSpacing: -0.6, marginTop: 6 }}>{a.name}</div>

            <div
              style={{
                marginTop: 14,
                padding: "13px 14px",
                borderRadius: 14,
                background: a.contactHidden ? "#f6f6f9" : "#f3eeff",
                border: a.contactHidden ? "1px dashed #d8d8e0" : "1px solid #ddd0ff",
              }}
            >
              <div style={{ fontSize: 12, fontWeight: 700, color: a.contactHidden ? "var(--admin-ink-3)" : "#6b3ec9", display: "flex", alignItems: "center", gap: 6 }}>
                {a.contactHidden && <LockIcon size={12} />}
                연락처
              </div>
              {a.contactHidden ? (
                <div style={{ fontSize: 13, color: "var(--admin-ink-2)", marginTop: 4, lineHeight: 1.5 }}>
                  합격 확정 후 공개돼요. 후보로 고른 뒤 &lsquo;오디션 마무리&rsquo;를 하면 합격자 연락처를 볼 수 있어요.
                </div>
              ) : (
                <div style={{ display: "flex", flexDirection: "column", gap: 4, marginTop: 6, fontSize: 14, fontWeight: 600 }}>
                  <span style={{ wordBreak: "break-all" }}>{a.contactInfo || "연락처 없음"}</span>
                  {a.instagramId && (
                    <a href={`https://www.instagram.com/${a.instagramId}`} target="_blank" rel="noreferrer" style={{ color: "#6b3ec9" }}>
                      @{a.instagramId}
                    </a>
                  )}
                </div>
              )}
            </div>

            <div style={{ marginTop: 16 }}>
              {rows.map(([k, v], i) => (
                <div key={k} style={{ display: "flex", gap: 12, padding: "10px 0", borderTop: i ? "1px solid var(--admin-border)" : "none", fontSize: 13.5 }}>
                  <span style={{ width: 84, flexShrink: 0, color: "var(--admin-ink-3)", fontWeight: 600 }}>{k}</span>
                  <span>{v}</span>
                </div>
              ))}
            </div>

            <div style={{ marginTop: 14 }}>
              <div style={{ fontSize: 12, fontWeight: 700, color: "var(--admin-ink-3)", marginBottom: 6 }}>자기소개</div>
              <div style={{ fontSize: 13.5, lineHeight: 1.7, whiteSpace: "pre-wrap", wordBreak: "keep-all" }}>{a.introduction || "작성한 소개가 없어요."}</div>
            </div>
          </div>
          <div style={{ padding: "12px 16px", borderTop: "1px solid var(--admin-border)" }}>
            <button
              type="button"
              disabled={finalized || busy}
              onClick={() => onToggleCandidate(a)}
              style={{
                width: "100%",
                height: 46,
                borderRadius: 12,
                display: "inline-flex",
                alignItems: "center",
                justifyContent: "center",
                gap: 7,
                fontSize: 14,
                fontWeight: 800,
                background: passed ? "#8a38f5" : finalized ? "#f3f3f6" : a.passCandidate ? "#fff4e0" : "#1a1a1f",
                color: passed ? "#fff" : finalized ? "var(--admin-ink-3)" : a.passCandidate ? "#b06a00" : "#fff",
                opacity: busy ? 0.6 : 1,
              }}
            >
              {passed ? (
                "최종 합격한 지원자예요"
              ) : finalized ? (
                "오디션이 마무리됐어요"
              ) : (
                <>
                  <StarIcon filled={a.passCandidate} />
                  {a.passCandidate ? "합격 후보에서 빼기" : "합격 후보로 선택"}
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

function navBtn(disabled: boolean): React.CSSProperties {
  return {
    width: 34,
    height: 34,
    borderRadius: 10,
    border: "1px solid var(--admin-border)",
    background: "#fff",
    fontSize: 18,
    lineHeight: 1,
    color: disabled ? "var(--admin-ink-3)" : "var(--admin-ink)",
    opacity: disabled ? 0.5 : 1,
  };
}

function badge(bg: string, fg: string): React.CSSProperties {
  return { fontSize: 11.5, fontWeight: 800, padding: "4px 10px", borderRadius: 999, background: bg, color: fg };
}
