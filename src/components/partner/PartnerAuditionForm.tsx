"use client";

import React, { useMemo, useRef, useState } from "react";
import IntroBlockEditor from "@/components/intro/IntroBlockEditor";
import { DEFAULT_THEME, IntroValue, fromIntroBlocks, isHexColor, toIntroBlocks } from "@/components/intro/introBlocks";
import { createPartnerAudition, updatePartnerAudition, uploadPartnerAuditionImage } from "@/apis/partner";
import { AuditionUpsert, IntroImage, PartnerAudition } from "@/types/partner";
import { periodText } from "./format";

// 모듈 레벨 함수 → 블록 카드 memo 가 유지된다
const uploadIntroImage = (file: File): Promise<IntroImage> => uploadPartnerAuditionImage(file, "AUDITION_IMAGE");

const ALWAYS_ON_END = "2999-12-31";

const inputStyle: React.CSSProperties = {
  width: "100%",
  height: 44,
  borderRadius: 11,
  border: "1px solid var(--admin-border)",
  background: "#fff",
  padding: "0 13px",
  fontSize: 16,
  outline: "none",
  color: "var(--admin-ink)",
};

/** 엔터사 오디션 등록·수정 폼 (기본 정보 + 소개 페이지 블록 편집기) */
export default function PartnerAuditionForm({
  initial,
  companyName,
  onSaved,
  onCancel,
}: {
  initial?: PartnerAudition | null;
  companyName: string;
  onSaved: (a: PartnerAudition) => void;
  onCancel: () => void;
}) {
  const [title, setTitle] = useState(initial?.title ?? "");
  const [company, setCompany] = useState(initial?.company ?? "");
  const [qualification, setQualification] = useState(initial?.qualification ?? "");
  const [startDate, setStartDate] = useState((initial?.startDate ?? "").slice(0, 10));
  const [endDate, setEndDate] = useState(initial?.isAlwaysOn ? "" : (initial?.endDate ?? "").slice(0, 10));
  const [isAlwaysOn, setIsAlwaysOn] = useState(initial?.isAlwaysOn ?? false);
  const knownThumbId = initial?.thumbnailId ?? initial?.thumbnail?.id ?? null;
  const [thumb, setThumb] = useState<{ id: number | null; url: string | null }>({
    id: knownThumbId,
    url: initial?.thumbnail?.imageKey ?? null,
  });
  const [thumbUploading, setThumbUploading] = useState(false);
  const [intro, setIntro] = useState<IntroValue>(() => ({
    themeColor: initial?.themeColor && isHexColor(initial.themeColor) ? initial.themeColor.toUpperCase() : DEFAULT_THEME,
    blocks: fromIntroBlocks(initial?.introBlocks),
  }));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);

  const pickThumb = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    e.target.value = "";
    if (!f) return;
    setThumbUploading(true);
    try {
      const r = await uploadPartnerAuditionImage(f, "AUDITION_THUMBNAIL");
      setThumb({ id: r.id, url: r.url });
    } catch (err) {
      alert((err as { message?: string })?.message ?? "썸네일 업로드에 실패했어요.");
    } finally {
      setThumbUploading(false);
    }
  };

  const companyShown = company.trim() || companyName;
  const header = useMemo(
    () => ({
      title,
      company: companyShown,
      thumbnailUrl: thumb.url,
      qualification: qualification.trim() || null,
      period: startDate ? periodText({ startDate, endDate: endDate || startDate, isAlwaysOn }) : "",
    }),
    [title, companyShown, thumb.url, qualification, startDate, endDate, isAlwaysOn]
  );

  const thumbMissing = thumb.id == null;
  const problems: string[] = [];
  if (!title.trim()) problems.push("제목");
  if (thumbMissing) problems.push(initial && thumb.url ? "썸네일 다시 올리기" : "썸네일");
  if (!startDate) problems.push("시작일");
  if (!isAlwaysOn && !endDate) problems.push("마감일");
  if (!isAlwaysOn && startDate && endDate && endDate < startDate) problems.push("마감일이 시작일보다 빨라요");

  const submit = async () => {
    if (problems.length > 0 || saving) return;
    setSaving(true);
    setError(null);
    const req: AuditionUpsert = {
      title: title.trim(),
      company: company.trim() || undefined,
      qualification: qualification.trim() || null,
      thumbnailId: thumb.id as number,
      startDate,
      endDate: isAlwaysOn ? ALWAYS_ON_END : endDate,
      isAlwaysOn,
      themeColor: intro.themeColor,
      introBlocks: toIntroBlocks(intro.blocks),
    };
    try {
      const saved = initial ? await updatePartnerAudition(initial.id, req) : await createPartnerAudition(req);
      onSaved(saved);
    } catch (err) {
      setError((err as { message?: string })?.message ?? "저장에 실패했어요. 다시 시도해 주세요.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
      {initial?.approvalStatus === "REJECTED" && (
        <div style={{ padding: "14px 16px", borderRadius: 14, background: "var(--admin-red-tint)", border: "1px solid #ffd0cc", fontSize: 13.5, lineHeight: 1.55 }}>
          <b style={{ color: "var(--admin-red-ink)" }}>반려된 오디션이에요.</b> 사유를 확인하고 고친 뒤 다시 제출하면 재심사돼요.
          <div style={{ marginTop: 4, color: "var(--admin-ink)" }}>사유: {initial.rejectReason || "사유 없음"}</div>
        </div>
      )}

      {/* 기본 정보 */}
      <section style={{ background: "#fff", border: "1px solid var(--admin-border)", borderRadius: 18, padding: 22 }}>
        <div style={{ fontSize: 16, fontWeight: 800, marginBottom: 16 }}>기본 정보</div>
        <div className="zg-split" style={{ display: "grid", gridTemplateColumns: "240px minmax(0, 1fr)", gap: 24 }}>
          <div>
            <Label>썸네일 *</Label>
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              disabled={thumbUploading}
              style={{
                width: "100%",
                aspectRatio: "1 / 1",
                borderRadius: 16,
                overflow: "hidden",
                border: thumb.url ? "1px solid var(--admin-border)" : "1.5px dashed #cfd2da",
                background: "#f6f6f9",
                display: "grid",
                placeItems: "center",
                position: "relative",
                cursor: thumbUploading ? "wait" : "pointer",
              }}
            >
              {thumb.url ? (
                <img src={thumb.url} alt="" style={{ width: "100%", height: "100%", objectFit: "cover", opacity: thumbMissing ? 0.45 : 1 }} />
              ) : (
                <span style={{ fontSize: 13, color: "var(--admin-ink-3)", fontWeight: 600 }}>클릭해서 이미지 선택</span>
              )}
              {thumbUploading && (
                <span style={{ position: "absolute", inset: 0, display: "grid", placeItems: "center", background: "rgba(255,255,255,.6)", fontSize: 13, fontWeight: 700 }}>
                  올리는 중…
                </span>
              )}
            </button>
            <div style={{ height: 34, fontSize: 11.5, lineHeight: 1.45, marginTop: 6, color: thumbMissing && thumb.url ? "var(--admin-red-ink)" : "var(--admin-ink-3)" }}>
              {thumbMissing && thumb.url
                ? "수정할 때는 썸네일을 다시 올려주세요."
                : "정사각형 1:1 이미지를 권장해요. 앱 목록·상세 상단에 쓰여요."}
            </div>
            <input ref={fileRef} type="file" accept="image/*" onChange={pickThumb} style={{ display: "none" }} />
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: 14, minWidth: 0 }}>
            <div>
              <Label>오디션 제목 *</Label>
              <input style={inputStyle} value={title} onChange={(e) => setTitle(e.target.value)} placeholder="예) 2027 상반기 신인 개발팀 공개 오디션" maxLength={100} />
            </div>
            <div>
              <Label>주최 회사명</Label>
              <input style={inputStyle} value={company} onChange={(e) => setCompany(e.target.value)} placeholder={companyName || "비워두면 가입한 회사명"} maxLength={100} />
            </div>
            <div>
              <Label>지원 자격</Label>
              <input style={inputStyle} value={qualification} onChange={(e) => setQualification(e.target.value)} placeholder="예) 2006~2012년생, 소속사 없는 분" maxLength={200} />
            </div>
            <div style={{ display: "flex", gap: 12, flexWrap: "wrap" }}>
              <div style={{ flex: "1 1 160px" }}>
                <Label>시작일 *</Label>
                <input type="date" style={inputStyle} value={startDate} onChange={(e) => setStartDate(e.target.value)} />
              </div>
              <div style={{ flex: "1 1 160px" }}>
                <Label>마감일 {isAlwaysOn ? "" : "*"}</Label>
                <input
                  type="date"
                  style={{ ...inputStyle, opacity: isAlwaysOn ? 0.45 : 1 }}
                  value={isAlwaysOn ? "" : endDate}
                  disabled={isAlwaysOn}
                  onChange={(e) => setEndDate(e.target.value)}
                />
              </div>
            </div>
            <label style={{ display: "inline-flex", alignItems: "center", gap: 8, fontSize: 13.5, fontWeight: 600, cursor: "pointer", alignSelf: "flex-start" }}>
              <input type="checkbox" checked={isAlwaysOn} onChange={(e) => setIsAlwaysOn(e.target.checked)} style={{ width: 18, height: 18, accentColor: "#8a38f5" }} />
              상시 모집 (마감일 없음)
            </label>
          </div>
        </div>
      </section>

      {/* 소개 페이지 */}
      <div>
        <div style={{ fontSize: 18, fontWeight: 800, letterSpacing: -0.4, marginBottom: 4 }}>소개 페이지 꾸미기</div>
        <div style={{ fontSize: 13, color: "var(--admin-ink-2)", marginBottom: 14 }}>
          지원자가 앱에서 보게 될 오디션 소개예요. 블록을 쌓아서 자유롭게 만들어 보세요.
        </div>
        <IntroBlockEditor value={intro} onChange={setIntro} uploadImage={uploadIntroImage} header={header} />
      </div>

      {/* 제출 바 */}
      <div
        style={{
          position: "sticky",
          bottom: 0,
          zIndex: 10,
          display: "flex",
          alignItems: "center",
          gap: 12,
          flexWrap: "wrap",
          padding: "14px 18px",
          borderRadius: 16,
          background: "rgba(255,255,255,.94)",
          backdropFilter: "blur(10px)",
          border: "1px solid var(--admin-border)",
          boxShadow: "0 -10px 30px -20px rgba(30,10,80,.35)",
        }}
      >
        <div
          style={{
            flex: "1 1 220px",
            minWidth: 0,
            fontSize: 12.5,
            fontWeight: 600,
            color: error ? "var(--admin-red-ink)" : problems.length ? "#b06a00" : "var(--admin-ink-2)",
            whiteSpace: "nowrap",
            overflow: "hidden",
            textOverflow: "ellipsis",
          }}
          title={error ?? (problems.length ? `필요: ${problems.join(", ")}` : undefined)}
        >
          {error ?? (problems.length ? `필요: ${problems.join(", ")}` : "제출하면 ZIGG 운영팀 심사 후 앱에 공개돼요.")}
        </div>
        <button type="button" onClick={onCancel} style={{ height: 46, padding: "0 18px", borderRadius: 12, border: "1px solid var(--admin-border)", background: "#fff", fontWeight: 700, fontSize: 14 }}>
          취소
        </button>
        <button
          type="button"
          onClick={submit}
          disabled={problems.length > 0 || saving}
          style={{
            height: 46,
            padding: "0 22px",
            borderRadius: 12,
            fontWeight: 800,
            fontSize: 14,
            color: "#fff",
            background: problems.length > 0 ? "#c9c3dc" : "linear-gradient(100deg, #8a38f5, #5b5cf6 55%, #2f8cf0)",
            boxShadow: problems.length > 0 ? "none" : "0 12px 28px -12px rgba(138,56,245,.9)",
            cursor: problems.length > 0 ? "not-allowed" : "pointer",
          }}
        >
          {saving ? "제출 중…" : initial ? "수정해서 다시 심사 받기" : "심사 요청하기"}
        </button>
      </div>
    </div>
  );
}

function Label({ children }: { children: React.ReactNode }) {
  return <div style={{ fontSize: 12.5, fontWeight: 700, color: "var(--admin-ink-2)", marginBottom: 6 }}>{children}</div>;
}
