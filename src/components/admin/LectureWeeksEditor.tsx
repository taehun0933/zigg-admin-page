"use client";

import React, { useRef, useState } from "react";
import {
  LectureReferenceInput,
  LectureWeekInput,
  MAX_WEEK_REFERENCES,
  uploadLectureVideo,
  youtubeIdOf,
} from "@/apis/lecture";
import LectureReferenceMedia, { ReferenceKindBadge } from "@/components/admin/LectureReferenceMedia";

export const MAX_LECTURE_WEEKS = 52;

// 주차 제목이 모두 채워졌는지 (1주 이상)
export const weeksInvalid = (weeks: LectureWeekInput[]) =>
  weeks.length === 0 || weeks.some((w) => !w.title.trim());

// 요청 바디용 정리 (공백 제거, 빈 설명은 null).
// withReferences=true(트레이너 신청)면 주차 레퍼런스도 보낸다 — 미리보기 URL 은 빼고, 빈 제목은 기본 제목으로
export const normalizeWeeks = (weeks: LectureWeekInput[], withReferences = false): LectureWeekInput[] =>
  weeks.map((w) => ({
    title: w.title.trim(),
    description: w.description?.trim() || null,
    ...(withReferences
      ? {
          references: (w.references ?? []).map((r, i) => ({
            title: r.title.trim() || `레퍼런스 ${i + 1}`,
            videoId: r.videoId ?? null,
            youtubeUrl: r.youtubeUrl ?? null,
          })),
        }
      : {}),
  }));

// 주차 구성 편집 (트레이너 신청서 / 관리자 최종값 공용). 순서 = 주차 번호
// referenceMode: none = 레퍼런스 안 보임, edit = 트레이너 신청서(추가·삭제), view = 관리자 검토(보기만)
export default function LectureWeeksEditor({
  value,
  onChange,
  disabled = false,
  referenceMode = "none",
}: {
  value: LectureWeekInput[];
  onChange: (weeks: LectureWeekInput[]) => void;
  disabled?: boolean;
  referenceMode?: "none" | "edit" | "view";
}) {
  const update = (index: number, patch: Partial<LectureWeekInput>) =>
    onChange(value.map((w, i) => (i === index ? { ...w, ...patch } : w)));

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
      {value.map((w, i) => (
        <div
          key={i}
          style={{
            display: "flex",
            gap: 10,
            alignItems: "flex-start",
            padding: 10,
            borderRadius: 10,
            border: "1px solid var(--admin-border)",
            background: "#fafafc",
          }}
        >
          <span
            style={{
              flexShrink: 0,
              width: 46,
              height: 38,
              lineHeight: "38px",
              fontSize: 13,
              fontWeight: 700,
              color: "var(--admin-blue)",
            }}
          >
            {i + 1}주차
          </span>
          <div style={{ flex: 1, minWidth: 0, display: "flex", flexDirection: "column", gap: 6 }}>
            <input
              value={w.title}
              disabled={disabled}
              maxLength={100}
              onChange={(e) => update(i, { title: e.target.value })}
              placeholder="주차 제목 (예: 기본기 점검)"
              style={inputStyle}
            />
            <input
              value={w.description ?? ""}
              disabled={disabled}
              onChange={(e) => update(i, { description: e.target.value })}
              placeholder="내용 (선택)"
              style={{ ...inputStyle, fontSize: 13 }}
            />
            {referenceMode !== "none" && (
              <WeekReferences
                value={w.references ?? []}
                editable={referenceMode === "edit" && !disabled}
                onChange={(references) => update(i, { references })}
              />
            )}
          </div>
          {!disabled && (
            <button
              type="button"
              onClick={() => onChange(value.filter((_, idx) => idx !== i))}
              title="주차 삭제"
              style={{ flexShrink: 0, height: 38, padding: "0 8px", fontSize: 12.5, color: "var(--admin-ink-3)" }}
            >
              삭제
            </button>
          )}
        </div>
      ))}
      {!disabled && value.length < MAX_LECTURE_WEEKS && (
        <button
          type="button"
          onClick={() => onChange([...value, { title: "", description: null, references: [] }])}
          style={{
            height: 40,
            borderRadius: 10,
            border: "1px dashed var(--admin-border)",
            background: "#fafafc",
            color: "var(--admin-ink-2)",
            fontSize: 13,
            fontWeight: 600,
          }}
        >
          + 주차 추가
        </button>
      )}
    </div>
  );
}

// 주차별 레퍼런스 (선택, 업로드 영상·유튜브 링크 합쳐 최대 MAX_WEEK_REFERENCES 개)
function WeekReferences({
  value,
  editable,
  onChange,
}: {
  value: LectureReferenceInput[];
  editable: boolean;
  onChange: (references: LectureReferenceInput[]) => void;
}) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [youtubeUrl, setYoutubeUrl] = useState("");
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const full = value.length >= MAX_WEEK_REFERENCES;

  if (!editable && value.length === 0) return null;

  const onPickVideo = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file || full) return;
    setUploading(true);
    setError(null);
    try {
      const videoId = await uploadLectureVideo(file, "LECTURE_REFERENCE");
      const title = file.name.replace(/\.[^.]+$/, "").slice(0, 100);
      onChange([...value, { title, videoId, previewUrl: URL.createObjectURL(file) }]);
    } catch (err) {
      console.error(err);
      setError("영상 업로드에 실패했어요. 다시 시도해주세요.");
    } finally {
      setUploading(false);
    }
  };

  const onAddYoutube = () => {
    const url = youtubeUrl.trim();
    if (!url || full) return;
    if (!youtubeIdOf(url)) {
      setError("유튜브 링크 형식이 아니에요. (예: https://youtu.be/…)");
      return;
    }
    setError(null);
    onChange([...value, { title: `유튜브 영상 ${value.length + 1}`, youtubeUrl: url }]);
    setYoutubeUrl("");
  };

  const updateTitle = (index: number, title: string) =>
    onChange(value.map((r, i) => (i === index ? { ...r, title } : r)));

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 8, marginTop: 4 }}>
      <span style={{ fontSize: 12, fontWeight: 600, color: "var(--admin-ink-3)" }}>
        레퍼런스 영상 (선택 · {value.length}/{MAX_WEEK_REFERENCES})
      </span>

      {value.length > 0 && (
        <div className="zg-grid-3" style={{ display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))", gap: 8 }}>
          {value.map((r, i) => (
            <div key={i} style={{ display: "flex", flexDirection: "column", gap: 6, minWidth: 0 }}>
              <LectureReferenceMedia videoUrl={r.previewUrl} youtubeUrl={r.youtubeUrl} />
              <div style={{ display: "flex", alignItems: "center", gap: 6, minWidth: 0 }}>
                <ReferenceKindBadge youtube={!!r.youtubeUrl} />
                {editable ? (
                  <input
                    value={r.title}
                    maxLength={100}
                    onChange={(e) => updateTitle(i, e.target.value)}
                    placeholder="제목"
                    title={r.title}
                    style={{ ...inputStyle, height: 30, fontSize: 13, padding: "0 8px", flex: 1, minWidth: 0 }}
                  />
                ) : (
                  <span
                    title={r.title}
                    style={{ flex: 1, minWidth: 0, fontSize: 13, fontWeight: 600, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}
                  >
                    {r.title}
                  </span>
                )}
                {editable && (
                  <button
                    type="button"
                    onClick={() => onChange(value.filter((_, idx) => idx !== i))}
                    style={{ flexShrink: 0, fontSize: 12, color: "var(--admin-red-ink)" }}
                  >
                    삭제
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {editable && (
        <>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
            <input
              value={youtubeUrl}
              disabled={full}
              onChange={(e) => setYoutubeUrl(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  onAddYoutube();
                }
              }}
              placeholder={full ? `최대 ${MAX_WEEK_REFERENCES}개까지 등록할 수 있어요` : "유튜브 링크 붙여넣기"}
              style={{ ...inputStyle, fontSize: 13, flex: "1 1 220px", minWidth: 0 }}
            />
            <button
              type="button"
              disabled={full || !youtubeUrl.trim()}
              onClick={onAddYoutube}
              style={smallBtn(full || !youtubeUrl.trim())}
            >
              링크 추가
            </button>
            <button
              type="button"
              disabled={full || uploading}
              onClick={() => fileRef.current?.click()}
              style={smallBtn(full || uploading)}
            >
              {uploading ? "업로드 중…" : "+ 영상 업로드"}
            </button>
            <input ref={fileRef} type="file" accept="video/*" onChange={onPickVideo} hidden />
          </div>
          {/* 안내 ↔ 오류가 같은 자리에서 바뀐다 (높이 고정) */}
          <div
            title={error ?? undefined}
            style={{
              height: 16,
              fontSize: 12,
              lineHeight: "16px",
              color: error ? "var(--admin-red-ink)" : "var(--admin-ink-3)",
              overflow: "hidden",
              textOverflow: "ellipsis",
              whiteSpace: "nowrap",
            }}
          >
            {error ?? "업로드 영상 또는 유튜브 링크를 주차마다 최대 3개까지 첨부할 수 있어요."}
          </div>
        </>
      )}
    </div>
  );
}

const smallBtn = (disabled: boolean): React.CSSProperties => ({
  flexShrink: 0,
  height: 38,
  padding: "0 12px",
  borderRadius: 8,
  border: "1px solid var(--admin-border)",
  background: disabled ? "#f3f3f6" : "#fff",
  color: disabled ? "var(--admin-ink-3)" : "var(--admin-ink-2)",
  fontSize: 13,
  fontWeight: 600,
  cursor: disabled ? "not-allowed" : "pointer",
});

const inputStyle: React.CSSProperties = {
  width: "100%",
  height: 38,
  borderRadius: 8,
  border: "1px solid var(--admin-border)",
  background: "#fff",
  padding: "0 10px",
  fontSize: 14,
  outline: "none",
  color: "var(--admin-ink)",
};
