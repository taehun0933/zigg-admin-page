"use client";

import React from "react";
import { youtubeIdOf } from "@/apis/lecture";

// 주차 레퍼런스 미리보기 (업로드 영상 또는 유튜브). 항상 16:9 고정 박스라 종류가 달라도 높이가 같다
export default function LectureReferenceMedia({
  videoUrl,
  posterUrl,
  youtubeUrl,
}: {
  videoUrl?: string | null;
  posterUrl?: string | null;
  youtubeUrl?: string | null;
}) {
  const youtubeId = youtubeUrl ? youtubeIdOf(youtubeUrl) : null;
  return (
    <div style={{ width: "100%", aspectRatio: "16 / 9", borderRadius: 10, overflow: "hidden", background: "#000" }}>
      {youtubeId ? (
        <iframe
          src={`https://www.youtube.com/embed/${youtubeId}`}
          title="YouTube"
          loading="lazy"
          allow="accelerometer; encrypted-media; gyroscope; picture-in-picture"
          allowFullScreen
          style={{ width: "100%", height: "100%", border: 0, display: "block" }}
        />
      ) : videoUrl ? (
        <video
          src={videoUrl}
          poster={posterUrl ?? undefined}
          controls
          playsInline
          style={{ width: "100%", height: "100%", display: "block", objectFit: "contain" }}
        />
      ) : null}
    </div>
  );
}

// 레퍼런스 종류 배지 (영상 / 유튜브)
export function ReferenceKindBadge({ youtube }: { youtube: boolean }) {
  return (
    <span
      style={{
        flexShrink: 0,
        padding: "1px 7px",
        borderRadius: 999,
        fontSize: 11,
        fontWeight: 700,
        background: youtube ? "var(--admin-red-tint)" : "var(--admin-blue-tint)",
        color: youtube ? "var(--admin-red-ink)" : "var(--admin-blue)",
      }}
    >
      {youtube ? "유튜브" : "영상"}
    </span>
  );
}
