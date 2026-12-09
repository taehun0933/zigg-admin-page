"use client";

import React from "react";
import { EditorBlock, DEFAULT_THEME, hexA, isHexColor, youtubeIdOf } from "./introBlocks";

export interface IntroPreviewHeader {
  title: string;
  company: string;
  thumbnailUrl?: string | null;
  period?: string;
  qualification?: string | null;
}

/**
 * 앱 오디션 상세 화면처럼 소개 블록을 그려 보여주는 폰 프레임 미리보기.
 * 프레임 높이는 고정 + 안쪽 스크롤 (블록이 늘어도 바깥 레이아웃은 그대로).
 */
export default function IntroPreview({
  header,
  blocks,
  themeColor,
  height = 640,
  showFrame = true,
}: {
  header: IntroPreviewHeader;
  blocks: EditorBlock[];
  themeColor: string | null | undefined;
  height?: number;
  showFrame?: boolean;
}) {
  const theme = themeColor && isHexColor(themeColor) ? themeColor : DEFAULT_THEME;

  const screen = (
    <div
      style={{
        position: "relative",
        height: "100%",
        background: "#0d0b14",
        color: "#f5f5f7",
        borderRadius: showFrame ? 30 : 16,
        overflow: "hidden",
        display: "flex",
        flexDirection: "column",
      }}
    >
      <div style={{ flex: 1, overflowY: "auto", overscrollBehavior: "contain" }}>
        {/* 히어로 */}
        <div style={{ position: "relative", aspectRatio: "1 / 1", background: "#1d1a28" }}>
          {header.thumbnailUrl ? (
            <img
              src={header.thumbnailUrl}
              alt=""
              loading="lazy"
              style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }}
            />
          ) : (
            <div
              style={{
                width: "100%",
                height: "100%",
                display: "grid",
                placeItems: "center",
                background: `linear-gradient(150deg, ${hexA(theme, 0.75)}, #1d1a28 75%)`,
                color: "rgba(255,255,255,.6)",
                fontSize: 12,
                fontWeight: 600,
              }}
            >
              썸네일 이미지
            </div>
          )}
          <div
            style={{
              position: "absolute",
              inset: "auto 0 0 0",
              height: "55%",
              background: "linear-gradient(180deg, transparent, #0d0b14)",
            }}
          />
        </div>
        <div style={{ padding: "0 18px 4px", marginTop: -40, position: "relative" }}>
          <span
            style={{
              display: "inline-block",
              fontSize: 10.5,
              fontWeight: 800,
              padding: "3px 9px",
              borderRadius: 999,
              background: theme,
              color: "#fff",
              maxWidth: "100%",
              overflow: "hidden",
              textOverflow: "ellipsis",
              whiteSpace: "nowrap",
            }}
            title={header.company}
          >
            {header.company || "회사명"}
          </span>
          <div
            style={{
              fontSize: 19,
              fontWeight: 800,
              letterSpacing: -0.5,
              lineHeight: 1.3,
              marginTop: 8,
              wordBreak: "keep-all",
            }}
          >
            {header.title || "오디션 제목"}
          </div>
          <div style={{ fontSize: 11.5, color: "rgba(255,255,255,.55)", marginTop: 6, minHeight: 16 }}>
            {header.period}
          </div>
          {header.qualification ? (
            <div
              style={{
                marginTop: 10,
                fontSize: 12,
                color: "rgba(255,255,255,.78)",
                padding: "9px 11px",
                borderRadius: 10,
                background: "rgba(255,255,255,.06)",
                wordBreak: "keep-all",
              }}
            >
              <b style={{ color: "#fff" }}>지원 자격</b> · {header.qualification}
            </div>
          ) : null}
        </div>

        <div style={{ padding: "14px 18px 96px", display: "flex", flexDirection: "column", gap: 14 }}>
          {blocks.length === 0 ? (
            <div
              style={{
                padding: "36px 12px",
                borderRadius: 14,
                border: "1px dashed rgba(255,255,255,.18)",
                textAlign: "center",
                fontSize: 12,
                color: "rgba(255,255,255,.5)",
              }}
            >
              블록을 추가하면 여기에 소개 페이지가 보여요
            </div>
          ) : (
            blocks.map((b) => <PreviewBlock key={b.key} block={b} theme={theme} />)
          )}
        </div>
      </div>
      {/* 하단 지원 버튼 (앱 고정 CTA) */}
      <div
        style={{
          position: "absolute",
          left: 0,
          right: 0,
          bottom: 0,
          padding: "12px 16px 18px",
          background: "linear-gradient(180deg, rgba(13,11,20,0), #0d0b14 45%)",
        }}
      >
        <div
          style={{
            height: 44,
            borderRadius: 12,
            background: theme,
            color: "#fff",
            fontWeight: 800,
            fontSize: 14,
            display: "grid",
            placeItems: "center",
            boxShadow: `0 10px 24px -10px ${hexA(theme, 0.9)}`,
          }}
        >
          지원하기
        </div>
      </div>
    </div>
  );

  if (!showFrame) return <div style={{ height }}>{screen}</div>;

  return (
    <div
      style={{
        width: "100%",
        maxWidth: 340,
        height,
        margin: "0 auto",
        padding: 10,
        borderRadius: 40,
        background: "linear-gradient(160deg, #2a2733, #121018)",
        boxShadow: "0 30px 60px -24px rgba(20,10,50,.45), inset 0 0 0 1px rgba(255,255,255,.08)",
        position: "relative",
      }}
    >
      <div
        aria-hidden
        style={{
          position: "absolute",
          top: 18,
          left: "50%",
          transform: "translateX(-50%)",
          width: 82,
          height: 22,
          borderRadius: 999,
          background: "#000",
          zIndex: 2,
        }}
      />
      {screen}
    </div>
  );
}

const PreviewBlock = React.memo(function PreviewBlock({ block: b, theme }: { block: EditorBlock; theme: string }) {
  const align = b.align === "center" ? "center" : "left";
  const sectionTitle = b.title.trim() ? (
    <div style={{ fontSize: 14, fontWeight: 800, marginBottom: 8, textAlign: align }}>{b.title}</div>
  ) : null;

  switch (b.type) {
    case "HEADING":
      return (
        <div
          style={{
            fontSize: 17,
            fontWeight: 800,
            letterSpacing: -0.4,
            lineHeight: 1.35,
            textAlign: align,
            display: "flex",
            alignItems: "center",
            justifyContent: align === "center" ? "center" : "flex-start",
            gap: 8,
            wordBreak: "keep-all",
          }}
        >
          {align !== "center" && (
            <span style={{ width: 4, height: 17, borderRadius: 3, background: theme, flexShrink: 0 }} />
          )}
          <span style={{ color: b.title ? "#fff" : "rgba(255,255,255,.3)" }}>{b.title || "제목을 입력하세요"}</span>
        </div>
      );
    case "TEXT":
      return (
        <div>
          {sectionTitle}
          <div
            style={{
              fontSize: 13,
              lineHeight: 1.7,
              color: b.text ? "rgba(255,255,255,.82)" : "rgba(255,255,255,.3)",
              whiteSpace: "pre-wrap",
              textAlign: align,
              wordBreak: "keep-all",
            }}
          >
            {b.text || "본문을 입력하세요"}
          </div>
        </div>
      );
    case "HIGHLIGHT":
      return (
        <div
          style={{
            padding: "14px 15px",
            borderRadius: 14,
            background: `linear-gradient(140deg, ${hexA(theme, 0.32)}, ${hexA(theme, 0.12)})`,
            border: `1px solid ${hexA(theme, 0.45)}`,
            textAlign: align,
          }}
        >
          {b.title.trim() && (
            <div style={{ fontSize: 14, fontWeight: 800, marginBottom: 6, wordBreak: "keep-all" }}>{b.title}</div>
          )}
          <div
            style={{
              fontSize: 12.5,
              lineHeight: 1.65,
              color: b.text ? "rgba(255,255,255,.88)" : "rgba(255,255,255,.35)",
              whiteSpace: "pre-wrap",
              wordBreak: "keep-all",
            }}
          >
            {b.text || "강조할 내용을 입력하세요"}
          </div>
        </div>
      );
    case "IMAGE": {
      const img = b.images[0];
      return (
        <div>
          {sectionTitle}
          <div
            style={{
              aspectRatio: "4 / 3",
              borderRadius: 14,
              overflow: "hidden",
              background: "rgba(255,255,255,.06)",
              display: "grid",
              placeItems: "center",
            }}
          >
            {img?.url ? (
              <img src={img.url} alt="" loading="lazy" style={{ width: "100%", height: "100%", objectFit: "cover" }} />
            ) : (
              <span style={{ fontSize: 11.5, color: "rgba(255,255,255,.4)" }}>이미지</span>
            )}
          </div>
          {b.text.trim() && (
            <div style={{ fontSize: 11, color: "rgba(255,255,255,.5)", marginTop: 6, textAlign: "center" }}>{b.text}</div>
          )}
        </div>
      );
    }
    case "GALLERY":
      return (
        <div>
          {sectionTitle}
          <div style={{ display: "flex", gap: 8, overflowX: "auto", scrollSnapType: "x mandatory", paddingBottom: 2 }}>
            {(b.images.length > 0 ? b.images : [null, null, null]).map((img, i) => (
              <div
                key={img ? `${img.id}-${i}` : i}
                style={{
                  flex: "0 0 62%",
                  aspectRatio: "3 / 4",
                  borderRadius: 12,
                  overflow: "hidden",
                  background: "rgba(255,255,255,.06)",
                  scrollSnapAlign: "start",
                  display: "grid",
                  placeItems: "center",
                }}
              >
                {img?.url ? (
                  <img src={img.url} alt="" loading="lazy" style={{ width: "100%", height: "100%", objectFit: "cover" }} />
                ) : (
                  <span style={{ fontSize: 11, color: "rgba(255,255,255,.35)" }}>사진 {i + 1}</span>
                )}
              </div>
            ))}
          </div>
        </div>
      );
    case "YOUTUBE": {
      const vid = youtubeIdOf(b.url);
      return (
        <div>
          {sectionTitle}
          <div
            style={{
              position: "relative",
              aspectRatio: "16 / 9",
              borderRadius: 12,
              overflow: "hidden",
              background: "#000",
              display: "grid",
              placeItems: "center",
            }}
          >
            {vid && (
              <img
                src={`https://img.youtube.com/vi/${vid}/hqdefault.jpg`}
                alt=""
                loading="lazy"
                style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover", opacity: 0.85 }}
              />
            )}
            <span
              style={{
                position: "relative",
                width: 46,
                height: 32,
                borderRadius: 9,
                background: "#ff0033",
                display: "grid",
                placeItems: "center",
              }}
            >
              <svg width="14" height="14" viewBox="0 0 24 24" aria-hidden>
                <path d="M7 4.5v15l13-7.5z" fill="#fff" />
              </svg>
            </span>
            {!vid && (
              <span style={{ position: "absolute", bottom: 8, fontSize: 10.5, color: "rgba(255,255,255,.45)" }}>
                유튜브 링크를 입력하세요
              </span>
            )}
          </div>
        </div>
      );
    }
    case "SCHEDULE":
      return (
        <div>
          {sectionTitle}
          <div style={{ display: "flex", flexDirection: "column" }}>
            {b.items.map((it, i) => (
              <div key={i} style={{ display: "flex", gap: 12 }}>
                <div style={{ display: "flex", flexDirection: "column", alignItems: "center", width: 12 }}>
                  <span
                    style={{
                      width: 11,
                      height: 11,
                      borderRadius: "50%",
                      background: theme,
                      boxShadow: `0 0 0 3px ${hexA(theme, 0.25)}`,
                      marginTop: 4,
                      flexShrink: 0,
                    }}
                  />
                  {i < b.items.length - 1 && (
                    <span style={{ flex: 1, width: 2, background: hexA(theme, 0.35), margin: "4px 0" }} />
                  )}
                </div>
                <div style={{ paddingBottom: i < b.items.length - 1 ? 14 : 0, minWidth: 0 }}>
                  <div style={{ fontSize: 12, fontWeight: 800, color: theme, filter: "brightness(1.35)" }}>
                    {it.label || "단계"}
                  </div>
                  <div style={{ fontSize: 12.5, color: "rgba(255,255,255,.8)", marginTop: 2, wordBreak: "keep-all" }}>
                    {it.value || ""}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      );
    case "LIST":
      return (
        <div>
          {sectionTitle}
          <div style={{ display: "flex", flexDirection: "column", gap: 7 }}>
            {b.items.map((it, i) => (
              <div key={i} style={{ display: "flex", gap: 9, alignItems: "flex-start" }}>
                <span
                  style={{
                    width: 17,
                    height: 17,
                    borderRadius: "50%",
                    background: hexA(theme, 0.22),
                    display: "grid",
                    placeItems: "center",
                    flexShrink: 0,
                    marginTop: 1,
                  }}
                >
                  <svg width="10" height="10" viewBox="0 0 24 24" aria-hidden fill="none" stroke={theme} strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" style={{ filter: "brightness(1.4)" }}>
                    <path d="M5 12.5l4.5 4.5L19 7.5" />
                  </svg>
                </span>
                <span style={{ fontSize: 13, color: it.label ? "rgba(255,255,255,.86)" : "rgba(255,255,255,.3)", wordBreak: "keep-all" }}>
                  {it.label || "항목"}
                </span>
              </div>
            ))}
          </div>
        </div>
      );
    case "DIVIDER":
      return (
        <div style={{ display: "flex", alignItems: "center", gap: 8, padding: "4px 0" }}>
          <span style={{ flex: 1, height: 1, background: "rgba(255,255,255,.12)" }} />
          <span style={{ width: 5, height: 5, borderRadius: "50%", background: theme }} />
          <span style={{ flex: 1, height: 1, background: "rgba(255,255,255,.12)" }} />
        </div>
      );
    default:
      return null;
  }
});
