"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import AuthShell, { authStyles as s } from "@/components/auth/AuthShell";
import {
  applyTrainer,
  applyTrainerAsUser,
  getMyAccountEmail,
  uploadTrainerProfileImage,
} from "@/apis/trainer";
import { errorMessageOf } from "@/utils/oauthRouting";

// 백엔드(trainer 모듈) 미배포 환경에서도 신청 흐름을 확인할 수 있게 하는 데모 폴백.
// dev/prod 에 배포되면 false 로 바꾸세요.
const DEMO_FALLBACK = false;

type Stage = "form" | "pending";

interface Photo {
  file: File;
  url: string;
}

export default function TrainerApplyPage() {
  const router = useRouter();
  const [stage, setStage] = useState<Stage>("form");
  const [email, setEmail] = useState("");
  const [pw, setPw] = useState("");
  const [pw2, setPw2] = useState("");
  const [photos, setPhotos] = useState<Photo[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // 카카오·Apple 로그인 후 진입(?social=1) — 이메일·비밀번호 없이 기존 ZIGG 계정으로 전환 신청
  const [social, setSocial] = useState(false);
  const [rejectedReason, setRejectedReason] = useState<string | null>(null);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get("social") === "1") {
      setSocial(true);
      // 계정 이메일이 있으면 결과 수신 이메일 기본값으로 (수정 가능). 없으면 빈칸 → 필수 입력
      getMyAccountEmail().then((v) => {
        if (v) setEmail((cur) => cur || v);
      });
    }
    if (params.get("rejected") === "1") setRejectedReason(params.get("reason") ?? "");
  }, []);

  const pickPhotos = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    const next = files
      .slice(0, 5 - photos.length)
      .map((f) => ({ file: f, url: URL.createObjectURL(f) }));
    setPhotos((p) => [...p, ...next]);
    e.target.value = "";
  };
  const removePhoto = (i: number) =>
    setPhotos((p) => p.filter((_, k) => k !== i));

  const emailValid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
  const pwMismatch = pw2.length > 0 && pw !== pw2;
  // 소셜 전환 신청도 결과 수신 이메일은 필수 (email 상태 재사용)
  const canSubmit = social
    ? emailValid && !submitting
    : emailValid && pw.length >= 8 && pw === pw2 && !submitting;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canSubmit) return;
    setError(null);
    setSubmitting(true);
    try {
      const profileImageIds: number[] = [];
      for (const p of photos) {
        profileImageIds.push(await uploadTrainerProfileImage(p.file));
      }
      if (social) {
        await applyTrainerAsUser(profileImageIds, email);
      } else {
        await applyTrainer({
          email,
          password: pw,
          passwordConfirm: pw2,
          profileImageIds,
        });
      }
      setStage("pending");
    } catch (err) {
      if (DEMO_FALLBACK) {
        // 백엔드 미배포 — 데모로 승인 대기 화면까지 보여준다.
        console.warn("[trainer-apply] API 미연결, 데모 폴백:", err);
        setStage("pending");
      } else {
        setError(errorMessageOf(err, "신청에 실패했습니다."));
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthShell badge="FOR TRAINERS">
      {stage === "pending" ? (
        <TrainerPending
          sub={
            social
              ? "관리자 승인 후 같은 카카오·Apple·Google 계정으로 로그인하면 강사 화면이 열려요."
              : "관리자 승인 후 등록한 이메일로 로그인할 수 있어요."
          }
          onBack={() => router.push("/signin")}
        />
      ) : (
        <>
          <img className={s.zmark} src="/auth/zigg-icon.webp" alt="" />
          <div className={s.kick}>{social ? "TRAINER APPLY" : "TRAINER SIGN UP"}</div>
          <h1 className={s.title}>
            <span className={s.accent}>트레이너</span>로 활동하기
          </h1>
          <p className={s.sub}>
            {social
              ? "지금 로그인한 ZIGG 계정 그대로 트레이너로 전환돼요. 관리자 승인 후 활동을 시작할 수 있어요."
              : "로그인에 사용할 이메일과 비밀번호를 등록하면 관리자 승인 후 활동을 시작할 수 있어요."}
          </p>

          {rejectedReason !== null && (
            <div className={`${s.notice} ${s.warn}`} style={{ marginBottom: 16 }}>
              <div>
                이전 신청이 반려되었어요.
                <small>{rejectedReason ? `사유: ${rejectedReason} · ` : ""}보완 후 다시 신청해주세요.</small>
              </div>
            </div>
          )}

          <form className={s.stack} onSubmit={submit} style={{ textAlign: "left" }}>
            {social ? (
              <label className={s.field}>
                <span>결과 받을 이메일</span>
                <input
                  className={s.input}
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="trainer@example.com"
                  autoComplete="email"
                  required
                />
                <Hint>승인·반려 결과를 이 주소로 보내드려요. 로그인은 지금 쓰신 소셜 계정으로 해요.</Hint>
              </label>
            ) : (
              <>
                <label className={s.field}>
                  <span>이메일 (로그인 아이디)</span>
                  <input
                    className={s.input}
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="trainer@example.com"
                    autoComplete="email"
                    required
                  />
                </label>
                <label className={s.field}>
                  <span>비밀번호</span>
                  <input
                    className={s.input}
                    type="password"
                    value={pw}
                    onChange={(e) => setPw(e.target.value)}
                    placeholder="비밀번호 (8자 이상)"
                    autoComplete="new-password"
                    required
                  />
                </label>
                <label className={s.field}>
                  <span>비밀번호 확인</span>
                  <input
                    className={s.input}
                    type="password"
                    value={pw2}
                    onChange={(e) => setPw2(e.target.value)}
                    placeholder="비밀번호 다시 입력"
                    autoComplete="new-password"
                    style={pwMismatch ? { borderColor: "#ff8a82" } : undefined}
                    required
                  />
                  {/* 불일치 안내 자리 (높이 고정) */}
                  <Hint error={pwMismatch}>{pwMismatch ? "비밀번호가 일치하지 않아요." : ""}</Hint>
                </label>
              </>
            )}

            {/* 프로필 사진 (선택, 0~5장) */}
            <div className={s.field}>
              <span style={{ display: "flex", justifyContent: "space-between" }}>
                <span>
                  프로필 사진 <span style={{ fontWeight: 500, opacity: 0.7 }}>(선택)</span>
                </span>
                <span style={{ fontWeight: 600, opacity: 0.7 }}>{photos.length}/5</span>
              </span>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))", gap: 8 }}>
                {photos.map((p, i) => (
                  <PhotoTile key={i} src={p.url} idx={i} onRemove={removePhoto} />
                ))}
                {photos.length < 5 && <AddTile onPick={pickPhotos} />}
              </div>
              <Hint>{photos.length > 0 ? "첫 번째 사진이 대표로 쓰여요." : "등록하지 않으면 기본 프로필이 적용돼요."}</Hint>
            </div>

            {error && <div className={`${s.notice} ${s.error}`}>{error}</div>}

            <button type="submit" className={s.primary} disabled={!canSubmit}>
              {submitting ? "신청 중…" : "신청하기"}
            </button>
          </form>

          <div className={s.foot}>
            <div>
              이미 승인받으셨나요?{" "}
              <button type="button" className={s.link} onClick={() => router.push("/signin")}>
                로그인하기 ›
              </button>
            </div>
          </div>
        </>
      )}
    </AuthShell>
  );
}

/* ── 신청 접수 (승인 대기) ── */
function TrainerPending({ sub, onBack }: { sub: string; onBack: () => void }) {
  return (
    <div style={{ display: "flex", flexDirection: "column", alignItems: "center" }}>
      <div className={s.oauthOrbit}>
        <div className={s.oauthGlow} />
        <img className={s.oauthLogo} src="/auth/zigg-icon.webp" alt="" />
        <span className={s.oauthBadge} style={{ background: "#ffb547" }}>
          <svg viewBox="0 0 24 24" aria-hidden fill="none" stroke="#1a1030" strokeWidth="2.6" strokeLinecap="round">
            <circle cx="12" cy="12" r="8.5" />
            <path d="M12 7.5V12l3 2" />
          </svg>
        </span>
      </div>
      <div className={s.kick}>APPLICATION RECEIVED</div>
      <h1 className={s.title}>
        <span className={s.accent}>승인</span> 대기 중이에요
      </h1>
      <p className={s.sub}>{sub}</p>
      <div className={`${s.notice} ${s.warn}`} style={{ width: "100%" }}>
        <div>
          심사는 보통 1~2 영업일 이내에 완료돼요.
          <small>결과는 입력하신 이메일로 안내드려요.</small>
        </div>
      </div>
      <button type="button" className={s.primary} onClick={onBack} style={{ width: "100%", marginTop: 18 }}>
        로그인 화면으로
      </button>
    </div>
  );
}

function Hint({ children, error = false }: { children: React.ReactNode; error?: boolean }) {
  return (
    <div
      style={{
        minHeight: 18,
        fontSize: 12,
        lineHeight: 1.5,
        fontWeight: 500,
        color: error ? "#ff8a82" : "rgba(255,255,255,.5)",
        wordBreak: "keep-all",
      }}
    >
      {children}
    </div>
  );
}

function PhotoTile({ src, idx, onRemove }: { src: string; idx: number; onRemove: (i: number) => void }) {
  return (
    <div
      style={{
        position: "relative",
        aspectRatio: "1 / 1",
        borderRadius: 14,
        overflow: "hidden",
        background: "rgba(255,255,255,.06)",
        border: "1px solid rgba(255,255,255,.14)",
      }}
    >
      <img src={src} alt="" style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }} />
      <span
        style={{
          position: "absolute",
          bottom: 6,
          left: 6,
          fontSize: 10.5,
          fontWeight: 700,
          color: "#fff",
          background: idx === 0 ? "linear-gradient(100deg, #8a38f5, #2f8cf0)" : "rgba(0,0,0,.55)",
          padding: "2px 8px",
          borderRadius: 999,
        }}
      >
        {idx === 0 ? "대표" : idx + 1}
      </span>
      <button
        type="button"
        onClick={() => onRemove(idx)}
        title="삭제"
        style={{
          position: "absolute",
          top: 6,
          right: 6,
          width: 22,
          height: 22,
          borderRadius: "50%",
          background: "rgba(0,0,0,.6)",
          color: "#fff",
          fontSize: 13,
          lineHeight: 1,
          display: "grid",
          placeItems: "center",
        }}
      >
        ×
      </button>
    </div>
  );
}

function AddTile({ onPick }: { onPick: (e: React.ChangeEvent<HTMLInputElement>) => void }) {
  return (
    <label
      style={{
        aspectRatio: "1 / 1",
        borderRadius: 14,
        border: "1.5px dashed rgba(255,255,255,.25)",
        background: "rgba(255,255,255,.04)",
        cursor: "pointer",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        gap: 6,
        color: "rgba(255,255,255,.7)",
      }}
    >
      <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        <path d="M4 8h3l2-2.5h6L17 8h3v11H4z" />
        <circle cx="12" cy="13" r="3.5" />
      </svg>
      <span style={{ fontSize: 11.5, fontWeight: 700 }}>사진 추가</span>
      <input type="file" accept="image/*" multiple onChange={onPick} style={{ display: "none" }} />
    </label>
  );
}
