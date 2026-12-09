"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import AdminIcon from "@/components/admin/AdminIcon";
import { INTRO_MAX_BLOCKS, INTRO_MAX_GALLERY, IntroBlockType, IntroImage } from "@/types/partner";
import {
  BLOCK_META,
  BLOCK_ORDER,
  EditorBlock,
  INTRO_TEMPLATES,
  IntroValue,
  THEME_PRESETS,
  hexA,
  isHexColor,
  newBlock,
  youtubeIdOf,
  DEFAULT_THEME,
} from "./introBlocks";
import IntroPreview, { IntroPreviewHeader } from "./IntroPreview";

export type UploadIntroImage = (file: File) => Promise<IntroImage>;

const fieldInput: React.CSSProperties = {
  width: "100%",
  height: 40,
  borderRadius: 10,
  border: "1px solid var(--admin-border)",
  background: "#fff",
  padding: "0 12px",
  fontSize: 14,
  outline: "none",
  color: "var(--admin-ink)",
};

const iconBtn: React.CSSProperties = {
  width: 30,
  height: 30,
  borderRadius: 8,
  border: "1px solid var(--admin-border)",
  background: "#fff",
  display: "grid",
  placeItems: "center",
  color: "var(--admin-ink-2)",
  flexShrink: 0,
};

const Chevron = ({ up }: { up?: boolean }) => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden style={{ transform: up ? "rotate(180deg)" : undefined }}>
    <path d="M6 9l6 6 6-6" />
  </svg>
);

/**
 * 오디션 소개 페이지 블록 편집기 + 폰 미리보기 (엔터사 포털·관리자 공용).
 * value/onChange 제어 컴포넌트. 블록 key 는 안정 값이라 재정렬해도 카드가 다시 마운트되지 않는다.
 */
export default function IntroBlockEditor({
  value,
  onChange,
  uploadImage,
  header,
  readOnly = false,
}: {
  value: IntroValue;
  onChange: (next: IntroValue) => void;
  uploadImage: UploadIntroImage;
  header: IntroPreviewHeader;
  readOnly?: boolean;
}) {
  // 카드 콜백을 안정 참조로 두기 위해 최신 value 를 ref 로 읽는다
  const valueRef = useRef(value);
  valueRef.current = value;
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;

  const setBlocks = useCallback((fn: (prev: EditorBlock[]) => EditorBlock[]) => {
    const cur = valueRef.current;
    onChangeRef.current({ ...cur, blocks: fn(cur.blocks) });
  }, []);

  const updateBlock = useCallback(
    (key: string, patch: Partial<EditorBlock>) =>
      setBlocks((prev) => prev.map((b) => (b.key === key ? { ...b, ...patch } : b))),
    [setBlocks]
  );
  const moveBlock = useCallback(
    (key: string, dir: -1 | 1) =>
      setBlocks((prev) => {
        const i = prev.findIndex((b) => b.key === key);
        const j = i + dir;
        if (i < 0 || j < 0 || j >= prev.length) return prev;
        const next = [...prev];
        [next[i], next[j]] = [next[j], next[i]];
        return next;
      }),
    [setBlocks]
  );
  const removeBlock = useCallback(
    (key: string) => setBlocks((prev) => prev.filter((b) => b.key !== key)),
    [setBlocks]
  );
  const addBlock = (type: IntroBlockType) => {
    if (value.blocks.length >= INTRO_MAX_BLOCKS) {
      alert(`블록은 최대 ${INTRO_MAX_BLOCKS}개까지 추가할 수 있어요.`);
      return;
    }
    setBlocks((prev) => [...prev, newBlock(type)]);
  };

  const applyTemplate = (id: string) => {
    const t = INTRO_TEMPLATES.find((x) => x.id === id);
    if (!t) return;
    if (value.blocks.length > 0 && !window.confirm(`'${t.name}' 템플릿으로 바꿀까요?\n지금 작성한 블록은 사라져요.`)) return;
    onChange({ themeColor: t.themeColor, blocks: t.build(header.company) });
  };

  const [hexDraft, setHexDraft] = useState(value.themeColor);
  useEffect(() => setHexDraft(value.themeColor), [value.themeColor]);
  const setTheme = (c: string) => onChange({ ...value, themeColor: c.toUpperCase() });

  return (
    <div
      className="zg-split"
      style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr) 360px", gap: 24, alignItems: "start" }}
    >
      <div style={{ display: "flex", flexDirection: "column", gap: 16, minWidth: 0 }}>
        {!readOnly && (
          <>
            {/* 템플릿 */}
            <Section title="템플릿으로 시작하기" hint="고르면 블록이 미리 채워져요. 내용은 자유롭게 고칠 수 있어요.">
              <div className="zg-grid-4" style={{ display: "grid", gridTemplateColumns: "repeat(4, minmax(0, 1fr))", gap: 10 }}>
                {INTRO_TEMPLATES.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => applyTemplate(t.id)}
                    style={{
                      textAlign: "left",
                      padding: 12,
                      borderRadius: 12,
                      border: "1px solid var(--admin-border)",
                      background: `linear-gradient(150deg, ${hexA(t.themeColor, 0.12)}, #fff 70%)`,
                      display: "flex",
                      flexDirection: "column",
                      gap: 4,
                      height: 84,
                      minWidth: 0,
                    }}
                  >
                    <span style={{ width: 18, height: 18, borderRadius: 6, background: t.themeColor }} />
                    <span style={{ fontSize: 13, fontWeight: 700, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }} title={t.name}>
                      {t.name}
                    </span>
                    <span style={{ fontSize: 11, color: "var(--admin-ink-3)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }} title={t.desc}>
                      {t.desc}
                    </span>
                  </button>
                ))}
              </div>
            </Section>

            {/* 브랜드 색 */}
            <Section title="브랜드 테마 색" hint="제목 포인트·강조 박스·일정 점·지원하기 버튼에 쓰여요.">
              <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                {THEME_PRESETS.map((p) => {
                  const active = value.themeColor.toUpperCase() === p.color.toUpperCase();
                  return (
                    <button
                      key={p.color}
                      type="button"
                      title={p.name}
                      onClick={() => setTheme(p.color)}
                      style={{
                        width: 30,
                        height: 30,
                        borderRadius: "50%",
                        background: p.color,
                        boxShadow: active ? `0 0 0 2px #fff, 0 0 0 4px ${p.color}` : "inset 0 0 0 1px rgba(0,0,0,.08)",
                      }}
                    />
                  );
                })}
                <span style={{ width: 1, height: 22, background: "var(--admin-border)", margin: "0 4px" }} />
                <label
                  title="직접 고르기"
                  style={{
                    position: "relative",
                    width: 30,
                    height: 30,
                    borderRadius: "50%",
                    background: "conic-gradient(#ff3b30, #ff9f0a, #ffd60a, #2dbd6f, #007aff, #8a38f5, #ff3b30)",
                    cursor: "pointer",
                  }}
                >
                  <input
                    type="color"
                    value={isHexColor(value.themeColor) ? value.themeColor : DEFAULT_THEME}
                    onChange={(e) => setTheme(e.target.value)}
                    style={{ position: "absolute", inset: 0, opacity: 0, cursor: "pointer" }}
                  />
                </label>
                <input
                  value={hexDraft}
                  onChange={(e) => {
                    const v = e.target.value.startsWith("#") ? e.target.value : `#${e.target.value}`;
                    setHexDraft(v);
                    if (isHexColor(v)) setTheme(v);
                  }}
                  maxLength={7}
                  style={{ ...fieldInput, width: 110, height: 34, fontFamily: "monospace", fontSize: 16 }}
                />
              </div>
            </Section>
          </>
        )}

        {/* 블록 목록 */}
        <Section
          title={`소개 블록 ${value.blocks.length}/${INTRO_MAX_BLOCKS}`}
          hint={readOnly ? "승인된 오디션은 수정할 수 없어요." : "위·아래 버튼으로 순서를 바꿀 수 있어요."}
        >
          <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            {value.blocks.length === 0 && (
              <div
                style={{
                  padding: "28px 16px",
                  borderRadius: 12,
                  border: "1.5px dashed var(--admin-border)",
                  textAlign: "center",
                  fontSize: 13,
                  color: "var(--admin-ink-3)",
                }}
              >
                아직 블록이 없어요. 템플릿을 고르거나 아래에서 블록을 추가하세요.
              </div>
            )}
            {value.blocks.map((b, i) => (
              <BlockCard
                key={b.key}
                block={b}
                isFirst={i === 0}
                isLast={i === value.blocks.length - 1}
                readOnly={readOnly}
                theme={value.themeColor}
                onUpdate={updateBlock}
                onMove={moveBlock}
                onRemove={removeBlock}
                uploadImage={uploadImage}
              />
            ))}
          </div>

          {!readOnly && (
            <div style={{ marginTop: 14 }}>
              <div style={{ fontSize: 12, fontWeight: 600, color: "var(--admin-ink-2)", marginBottom: 8 }}>블록 추가</div>
              <div className="zg-grid-3" style={{ display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))", gap: 8 }}>
                {BLOCK_ORDER.map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => addBlock(t)}
                    disabled={value.blocks.length >= INTRO_MAX_BLOCKS}
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: 10,
                      height: 52,
                      padding: "0 12px",
                      borderRadius: 12,
                      border: "1px solid var(--admin-border)",
                      background: "#fff",
                      textAlign: "left",
                      minWidth: 0,
                    }}
                  >
                    <BlockGlyph type={t} theme={value.themeColor} />
                    <span style={{ display: "flex", flexDirection: "column", minWidth: 0 }}>
                      <span style={{ fontSize: 13, fontWeight: 700 }}>{BLOCK_META[t].label}</span>
                      <span style={{ fontSize: 11, color: "var(--admin-ink-3)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                        {BLOCK_META[t].desc}
                      </span>
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </Section>
      </div>

      {/* 미리보기 — 스크롤해도 따라오게 */}
      <div style={{ position: "sticky", top: 84, display: "flex", flexDirection: "column", gap: 10, alignItems: "center" }}>
        <div style={{ fontSize: 12, fontWeight: 700, color: "var(--admin-ink-2)", display: "flex", alignItems: "center", gap: 6 }}>
          <span style={{ width: 6, height: 6, borderRadius: "50%", background: "var(--admin-good)" }} />
          앱 미리보기
        </div>
        <IntroPreview header={header} blocks={value.blocks} themeColor={value.themeColor} height={660} />
      </div>
    </div>
  );
}

function Section({ title, hint, children }: { title: string; hint?: string; children: React.ReactNode }) {
  return (
    <section style={{ background: "#fff", border: "1px solid var(--admin-border)", borderRadius: 14, padding: 18 }}>
      <div style={{ marginBottom: 12 }}>
        <div style={{ fontSize: 14, fontWeight: 700 }}>{title}</div>
        {hint && <div style={{ fontSize: 12, color: "var(--admin-ink-3)", marginTop: 3 }}>{hint}</div>}
      </div>
      {children}
    </section>
  );
}

function BlockGlyph({ type, theme }: { type: IntroBlockType; theme: string }) {
  return (
    <span
      aria-hidden
      style={{
        width: 30,
        height: 30,
        borderRadius: 9,
        background: hexA(theme, 0.12),
        color: isHexColor(theme) ? theme : DEFAULT_THEME,
        display: "grid",
        placeItems: "center",
        fontSize: 14,
        fontWeight: 800,
        flexShrink: 0,
      }}
    >
      {BLOCK_META[type].glyph}
    </span>
  );
}

interface BlockCardProps {
  block: EditorBlock;
  isFirst: boolean;
  isLast: boolean;
  readOnly: boolean;
  theme: string;
  onUpdate: (key: string, patch: Partial<EditorBlock>) => void;
  onMove: (key: string, dir: -1 | 1) => void;
  onRemove: (key: string) => void;
  uploadImage: UploadIntroImage;
}

const BlockCard = React.memo(function BlockCard({
  block: b,
  isFirst,
  isLast,
  readOnly,
  theme,
  onUpdate,
  onMove,
  onRemove,
  uploadImage,
}: BlockCardProps) {
  const [uploading, setUploading] = useState(false);
  const set = (patch: Partial<EditorBlock>) => onUpdate(b.key, patch);
  const maxImages = b.type === "IMAGE" ? 1 : INTRO_MAX_GALLERY;

  const pickImages = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    e.target.value = "";
    if (files.length === 0) return;
    const room = b.type === "IMAGE" ? 1 : maxImages - b.images.length;
    if (room <= 0) return;
    setUploading(true);
    try {
      const uploaded: IntroImage[] = [];
      for (const f of files.slice(0, room)) uploaded.push(await uploadImage(f));
      set({ images: b.type === "IMAGE" ? uploaded.slice(0, 1) : [...b.images, ...uploaded] });
    } catch (err) {
      alert((err as { message?: string })?.message ?? "이미지 업로드에 실패했어요.");
    } finally {
      setUploading(false);
    }
  };

  const hasTitleField = b.type !== "HEADING" && b.type !== "DIVIDER";
  const hasAlign = b.type === "HEADING" || b.type === "TEXT" || b.type === "HIGHLIGHT";

  return (
    <div style={{ border: "1px solid var(--admin-border)", borderRadius: 12, background: "#fbfbfd", overflow: "hidden" }}>
      <div style={{ display: "flex", alignItems: "center", gap: 10, padding: "10px 12px", background: "#fff", borderBottom: b.type === "DIVIDER" ? "none" : "1px solid var(--admin-border)" }}>
        <BlockGlyph type={b.type} theme={theme} />
        <span style={{ fontSize: 13, fontWeight: 700 }}>{BLOCK_META[b.type].label}</span>
        <span style={{ flex: 1 }} />
        {!readOnly && (
          <>
            {hasAlign && (
              <div style={{ display: "flex", gap: 2, padding: 2, background: "#f3f3f6", borderRadius: 8 }}>
                {(["left", "center"] as const).map((al) => (
                  <button
                    key={al}
                    type="button"
                    onClick={() => set({ align: al })}
                    style={{
                      height: 26,
                      padding: "0 9px",
                      borderRadius: 6,
                      fontSize: 11.5,
                      fontWeight: 600,
                      background: b.align === al ? "#fff" : "transparent",
                      color: b.align === al ? "var(--admin-ink)" : "var(--admin-ink-3)",
                      boxShadow: b.align === al ? "0 1px 2px rgba(0,0,0,.06)" : "none",
                    }}
                  >
                    {al === "left" ? "왼쪽" : "가운데"}
                  </button>
                ))}
              </div>
            )}
            <button type="button" style={{ ...iconBtn, opacity: isFirst ? 0.35 : 1 }} disabled={isFirst} onClick={() => onMove(b.key, -1)} title="위로">
              <Chevron up />
            </button>
            <button type="button" style={{ ...iconBtn, opacity: isLast ? 0.35 : 1 }} disabled={isLast} onClick={() => onMove(b.key, 1)} title="아래로">
              <Chevron />
            </button>
            <button type="button" style={iconBtn} onClick={() => onRemove(b.key)} title="삭제">
              <AdminIcon name="trashcan" size={14} />
            </button>
          </>
        )}
      </div>

      {b.type !== "DIVIDER" && (
        <fieldset disabled={readOnly} style={{ border: 0, margin: 0, padding: 12, display: "flex", flexDirection: "column", gap: 8, minWidth: 0 }}>
          {b.type === "HEADING" && (
            <input style={fieldInput} value={b.title} onChange={(e) => set({ title: e.target.value })} placeholder="섹션 제목 (예: 모집 분야)" maxLength={60} />
          )}
          {hasTitleField && (
            <input
              style={{ ...fieldInput, height: 36, fontSize: 13 }}
              value={b.title}
              onChange={(e) => set({ title: e.target.value })}
              placeholder={b.type === "HIGHLIGHT" ? "강조 제목 (선택)" : "블록 제목 (선택)"}
              maxLength={60}
            />
          )}
          {(b.type === "TEXT" || b.type === "HIGHLIGHT") && (
            <textarea
              value={b.text}
              onChange={(e) => set({ text: e.target.value })}
              placeholder={b.type === "TEXT" ? "내용을 입력하세요. 줄바꿈이 그대로 보여요." : "강조할 내용"}
              rows={4}
              maxLength={2000}
              style={{ ...fieldInput, height: "auto", padding: "10px 12px", lineHeight: 1.6, resize: "vertical" }}
            />
          )}
          {b.type === "YOUTUBE" && (
            <>
              <input style={fieldInput} value={b.url} onChange={(e) => set({ url: e.target.value })} placeholder="https://www.youtube.com/watch?v=…" />
              <div style={{ height: 16, fontSize: 11.5, color: b.url && !youtubeIdOf(b.url) ? "var(--admin-red-ink)" : "var(--admin-ink-3)" }}>
                {b.url && !youtubeIdOf(b.url) ? "유튜브 영상 링크 형식이 아니에요." : "watch·youtu.be·shorts 링크 모두 가능해요."}
              </div>
            </>
          )}
          {(b.type === "IMAGE" || b.type === "GALLERY") && (
            <>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(84px, 1fr))", gap: 8 }}>
                {b.images.map((img, i) => (
                  <div key={`${img.id}-${i}`} style={{ position: "relative", aspectRatio: "1 / 1", borderRadius: 10, overflow: "hidden", background: "#eceef2" }}>
                    {img.url ? (
                      <img src={img.url} alt="" loading="lazy" style={{ width: "100%", height: "100%", objectFit: "cover" }} />
                    ) : (
                      <span style={{ position: "absolute", inset: 0, display: "grid", placeItems: "center", fontSize: 11, color: "var(--admin-ink-3)" }}>#{img.id}</span>
                    )}
                    {!readOnly && (
                      <button
                        type="button"
                        title="빼기"
                        onClick={() => set({ images: b.images.filter((_, k) => k !== i) })}
                        style={{ position: "absolute", top: 4, right: 4, width: 22, height: 22, borderRadius: "50%", background: "rgba(0,0,0,.6)", display: "grid", placeItems: "center" }}
                      >
                        <AdminIcon name="x_white" size={10} />
                      </button>
                    )}
                  </div>
                ))}
                {!readOnly && b.images.length < maxImages && (
                  <label
                    style={{
                      aspectRatio: "1 / 1",
                      borderRadius: 10,
                      border: "1.5px dashed #cfd2da",
                      background: "#fff",
                      display: "flex",
                      flexDirection: "column",
                      alignItems: "center",
                      justifyContent: "center",
                      gap: 4,
                      cursor: uploading ? "wait" : "pointer",
                      color: "var(--admin-ink-2)",
                      fontSize: 11.5,
                      fontWeight: 600,
                    }}
                  >
                    <AdminIcon name="camera_darkgrey" size={18} />
                    {uploading ? "올리는 중…" : b.type === "IMAGE" ? "사진 선택" : `추가 ${b.images.length}/${maxImages}`}
                    <input type="file" accept="image/*" multiple={b.type === "GALLERY"} onChange={pickImages} disabled={uploading} style={{ display: "none" }} />
                  </label>
                )}
              </div>
              {b.type === "IMAGE" && (
                <input
                  style={{ ...fieldInput, height: 36, fontSize: 13 }}
                  value={b.text}
                  onChange={(e) => set({ text: e.target.value })}
                  placeholder="사진 설명 (선택)"
                  maxLength={100}
                />
              )}
            </>
          )}
          {(b.type === "SCHEDULE" || b.type === "LIST") && (
            <ItemsEditor block={b} readOnly={readOnly} onChange={(items) => set({ items })} />
          )}
        </fieldset>
      )}
    </div>
  );
});

function ItemsEditor({
  block: b,
  readOnly,
  onChange,
}: {
  block: EditorBlock;
  readOnly: boolean;
  onChange: (items: EditorBlock["items"]) => void;
}) {
  const isSchedule = b.type === "SCHEDULE";
  const setItem = (i: number, patch: Partial<EditorBlock["items"][number]>) =>
    onChange(b.items.map((it, k) => (k === i ? { ...it, ...patch } : it)));
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
      {b.items.map((it, i) => (
        <div key={i} style={{ display: "flex", gap: 6, alignItems: "center" }}>
          <input
            style={{ ...fieldInput, height: 36, fontSize: 13, flex: isSchedule ? "0 0 32%" : 1, minWidth: 0 }}
            value={it.label}
            onChange={(e) => setItem(i, { label: e.target.value })}
            placeholder={isSchedule ? "날짜·단계" : `항목 ${i + 1}`}
            maxLength={60}
          />
          {isSchedule && (
            <input
              style={{ ...fieldInput, height: 36, fontSize: 13, flex: 1, minWidth: 0 }}
              value={it.value ?? ""}
              onChange={(e) => setItem(i, { value: e.target.value })}
              placeholder="설명"
              maxLength={100}
            />
          )}
          {!readOnly && (
            <button type="button" style={{ ...iconBtn, width: 28, height: 28 }} title="빼기" onClick={() => onChange(b.items.filter((_, k) => k !== i))}>
              <AdminIcon name="x_grey" size={10} />
            </button>
          )}
        </div>
      ))}
      {!readOnly && b.items.length < 20 && (
        <button
          type="button"
          onClick={() => onChange([...b.items, isSchedule ? { label: "", value: "" } : { label: "" }])}
          style={{
            alignSelf: "flex-start",
            height: 30,
            padding: "0 12px",
            borderRadius: 8,
            border: "1px dashed #cfd2da",
            background: "#fff",
            fontSize: 12,
            fontWeight: 600,
            color: "var(--admin-ink-2)",
          }}
        >
          + {isSchedule ? "일정 추가" : "항목 추가"}
        </button>
      )}
    </div>
  );
}
