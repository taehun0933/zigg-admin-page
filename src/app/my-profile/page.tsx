"use client";

import React, { useEffect, useRef, useState } from "react";
import AdminShell from "@/components/admin/AdminShell";
import PageShell from "@/components/admin/PageShell";
import { useAdminAuthGuard } from "@/components/admin/useAdminAuthGuard";
import {
  MAX_TRAINER_INTRO,
  MAX_TRAINER_PROFILE_IMAGES,
  TrainerProfile,
  getMyTrainerProfile,
  resetTrainerContactEmail,
  sendTrainerEmailCode,
  verifyTrainerEmailCode,
  updateMyTrainerProfile,
  uploadTrainerProfileImage,
} from "@/apis/trainer";

interface ProfileImage {
  id: number;
  url: string;
}

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// 트레이너 — 내 정보 (강사 소개·프로필 사진·안내 이메일). 로딩 중에도 같은 틀을 그려 화면이 튀지 않게 한다
const MyProfilePage: React.FC = () => {
  const ready = useAdminAuthGuard("TRAINER");
  const fileRef = useRef<HTMLInputElement>(null);

  const [profile, setProfile] = useState<TrainerProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [intro, setIntro] = useState("");
  const [images, setImages] = useState<ProfileImage[]>([]);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ kind: "ok" | "error"; text: string } | null>(null);

  const fill = (p: TrainerProfile) => {
    setProfile(p);
    setIntro(p.intro ?? "");
    setImages(p.profileImages.map((i) => ({ id: i.imageId, url: i.url })));
  };

  useEffect(() => {
    if (!ready) return;
    (async () => {
      try {
        fill(await getMyTrainerProfile());
      } catch (err) {
        console.error(err);
        setMessage({ kind: "error", text: "내 정보를 불러오지 못했어요. 새로고침해 주세요." });
      } finally {
        setLoading(false);
      }
    })();
  }, [ready]);

  const onPickImages = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []).slice(0, MAX_TRAINER_PROFILE_IMAGES - images.length);
    e.target.value = "";
    if (files.length === 0) return;
    setUploading(true);
    setMessage(null);
    try {
      for (const file of files) {
        const id = await uploadTrainerProfileImage(file);
        setImages((prev) => [...prev, { id, url: URL.createObjectURL(file) }]);
      }
    } catch (err) {
      console.error(err);
      setMessage({ kind: "error", text: "사진 업로드에 실패했어요. 다시 시도해주세요." });
    } finally {
      setUploading(false);
    }
  };

  // 선택한 사진을 맨 앞(대표)으로
  const makeMain = (id: number) =>
    setImages((prev) => {
      const target = prev.find((i) => i.id === id);
      return target ? [target, ...prev.filter((i) => i.id !== id)] : prev;
    });

  const disabled = loading || saving || uploading || profile === null;

  const onSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (disabled) return;
    setSaving(true);
    setMessage(null);
    try {
      fill(
        await updateMyTrainerProfile({
          intro: intro.trim() || null,
          profileImageIds: images.map((i) => i.id),
        })
      );
      setMessage({ kind: "ok", text: "저장했어요." });
    } catch (err) {
      console.error(err);
      setMessage({ kind: "error", text: "저장에 실패했어요. 입력 내용을 확인하고 다시 시도해주세요." });
    } finally {
      setSaving(false);
    }
  };

  if (!ready) return null;

  return (
    <AdminShell>
      <PageShell
        eyebrow="내 정보"
        title="강사 프로필"
        subtitle="강사 소개와 프로필 사진은 클래스 안내에 쓰여요. 앱 프로필 소개와는 따로 저장돼요. 안내 이메일은 인증 즉시 바뀌어요."
        maxWidth={760}
      >
        <form
          onSubmit={onSave}
          style={{
            background: "#fff",
            border: "1px solid var(--admin-border)",
            borderRadius: 14,
            padding: 22,
            display: "flex",
            flexDirection: "column",
            gap: 18,
          }}
        >
          <div className="zg-split" style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
            <ReadOnly label="앱 닉네임" value={loading ? "" : profile?.nickname ?? "앱 가입 전"} />
            <ReadOnly label="로그인 계정" value={loading ? "" : profile?.accountEmail ?? "소셜 계정"} />
          </div>

          <ContactEmailField profile={profile} loading={loading} onChanged={fill} />

          <Field label="강사 소개">
            <textarea
              value={intro}
              disabled={loading}
              onChange={(e) => setIntro(e.target.value.slice(0, MAX_TRAINER_INTRO))}
              rows={8}
              placeholder="경력, 수상·출연 이력, 지도 스타일 등을 적어주세요."
              style={{ ...inputStyle, height: 200, padding: "10px 12px", resize: "none", lineHeight: 1.55 }}
            />
            <Hint>
              {intro.length}/{MAX_TRAINER_INTRO}
            </Hint>
          </Field>

          <Field label={`프로필 사진 (선택 · 최대 ${MAX_TRAINER_PROFILE_IMAGES}장 · 첫 번째가 대표)`}>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 10 }}>
              {images.map((img, idx) => (
                <div key={img.id} style={{ ...tileStyle, position: "relative", background: "#f3f3f6" }}>
                  { }
                  <img src={img.url} alt="" loading="lazy" style={{ width: "100%", height: "100%", objectFit: "cover" }} />
                  {idx === 0 ? (
                    <span style={{ ...pill, background: "var(--admin-blue)", color: "#fff" }}>대표</span>
                  ) : (
                    <button type="button" onClick={() => makeMain(img.id)} style={{ ...pill, background: "rgba(0,0,0,.55)", color: "#fff" }}>
                      대표로
                    </button>
                  )}
                  <button
                    type="button"
                    title="삭제"
                    onClick={() => setImages((prev) => prev.filter((i) => i.id !== img.id))}
                    style={removeBtn}
                  >
                    ×
                  </button>
                </div>
              ))}
              {images.length < MAX_TRAINER_PROFILE_IMAGES && (
                <button
                  type="button"
                  disabled={loading || uploading}
                  onClick={() => fileRef.current?.click()}
                  style={{
                    ...tileStyle,
                    border: "1px dashed var(--admin-border)",
                    background: "#fafafc",
                    color: "var(--admin-ink-2)",
                    fontSize: 12.5,
                    fontWeight: 600,
                    cursor: loading || uploading ? "not-allowed" : "pointer",
                  }}
                >
                  {uploading ? "업로드 중…" : `+ 사진 (${images.length}/${MAX_TRAINER_PROFILE_IMAGES})`}
                </button>
              )}
            </div>
            <input ref={fileRef} type="file" accept="image/*" multiple onChange={onPickImages} hidden />
          </Field>

          <div style={{ display: "flex", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
            {/* 결과 메시지 자리 (높이 고정) */}
            <div
              title={message?.text}
              style={{
                flex: 1,
                minWidth: 0,
                height: 18,
                lineHeight: "18px",
                fontSize: 13,
                color: message?.kind === "error" ? "var(--admin-red-ink)" : "var(--admin-blue)",
                overflow: "hidden",
                textOverflow: "ellipsis",
                whiteSpace: "nowrap",
              }}
            >
              {loading ? "불러오는 중…" : message?.text ?? ""}
            </div>
            <button
              type="submit"
              disabled={disabled}
              style={{
                height: 42,
                padding: "0 22px",
                borderRadius: 10,
                background: disabled ? "#c4c4cc" : "var(--admin-blue)",
                color: "#fff",
                fontWeight: 700,
                fontSize: 14,
                cursor: disabled ? "not-allowed" : "pointer",
              }}
            >
              {saving ? "저장 중…" : "저장"}
            </button>
          </div>
        </form>
      </PageShell>
    </AdminShell>
  );
};

// 안내 이메일 변경 — 새 주소로 받은 6자리 인증번호가 맞아야만 바뀐다
function ContactEmailField({
  profile,
  loading,
  onChanged,
}: {
  profile: TrainerProfile | null;
  loading: boolean;
  onChanged: (p: TrainerProfile) => void;
}) {
  const [email, setEmail] = useState("");
  const [sentTo, setSentTo] = useState<string | null>(null); // 인증번호를 보낸 주소
  const [code, setCode] = useState("");
  const [expiresAt, setExpiresAt] = useState<number | null>(null);
  const [resendAt, setResendAt] = useState<number | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ kind: "ok" | "error"; text: string } | null>(null);

  // 남은 시간 표시용 1초 타이머 (카운트다운 중일 때만)
  useEffect(() => {
    if (!expiresAt && !resendAt) return;
    const t = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(t);
  }, [expiresAt, resendAt]);

  const trimmed = email.trim().toLowerCase();
  const emailInvalid = trimmed !== "" && !EMAIL_REGEX.test(trimmed);
  const current = profile?.contactEmail ?? profile?.accountEmail ?? null;
  const sameAsCurrent = trimmed !== "" && trimmed === (profile?.contactEmail ?? "").toLowerCase();
  const leftSec = expiresAt ? Math.max(0, Math.ceil((expiresAt - now) / 1000)) : 0;
  const resendSec = resendAt ? Math.max(0, Math.ceil((resendAt - now) / 1000)) : 0;
  const codeStep = sentTo !== null && sentTo === trimmed && leftSec > 0;
  const canSend = !loading && !busy && trimmed !== "" && !emailInvalid && !sameAsCurrent && resendSec === 0;
  const canVerify = codeStep && !busy && /^\d{6}$/.test(code.trim());

  const send = async () => {
    if (!canSend) return;
    setBusy(true);
    setMsg(null);
    try {
      const res = await sendTrainerEmailCode(trimmed);
      const t = Date.now();
      setSentTo(trimmed);
      setCode("");
      setNow(t);
      setExpiresAt(t + res.expiresInSeconds * 1000);
      setResendAt(t + res.resendAfterSeconds * 1000);
      setMsg({ kind: "ok", text: `${trimmed} 로 인증번호를 보냈어요. 메일함(스팸함 포함)을 확인해 주세요.` });
    } catch (e: any) {
      setMsg({ kind: "error", text: e?.message || "인증번호를 보내지 못했어요." });
    } finally {
      setBusy(false);
    }
  };

  const verify = async () => {
    if (!canVerify || !sentTo) return;
    setBusy(true);
    setMsg(null);
    try {
      onChanged(await verifyTrainerEmailCode(sentTo, code.trim()));
      setEmail("");
      setCode("");
      setSentTo(null);
      setExpiresAt(null);
      setMsg({ kind: "ok", text: "안내 이메일을 바꿨어요." });
    } catch (e: any) {
      setMsg({ kind: "error", text: e?.message || "인증에 실패했어요." });
    } finally {
      setBusy(false);
    }
  };

  const reset = async () => {
    setBusy(true);
    setMsg(null);
    try {
      onChanged(await resetTrainerContactEmail());
      setMsg({ kind: "ok", text: "로그인 계정 이메일로 받도록 바꿨어요." });
    } catch (e: any) {
      setMsg({ kind: "error", text: e?.message || "변경에 실패했어요." });
    } finally {
      setBusy(false);
    }
  };

  const mmss = `${Math.floor(leftSec / 60)}:${String(leftSec % 60).padStart(2, "0")}`;

  return (
    <Field label="안내 받을 이메일">
      <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
        <div style={{ ...inputStyle, flex: "1 1 220px", display: "flex", alignItems: "center", background: "#f6f6f9", color: "var(--admin-ink-2)", overflow: "hidden" }}>
          <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }} title={current ?? ""}>
            {loading ? "" : current ?? "등록된 이메일 없음"}
            {!loading && !profile?.contactEmail && profile?.accountEmail ? " (로그인 계정)" : ""}
          </span>
        </div>
        {profile?.contactEmail && profile.accountEmail && (
          <button type="button" onClick={reset} disabled={busy} style={secondaryBtn}>
            로그인 계정 이메일로
          </button>
        )}
      </div>

      <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
        <input
          type="email"
          value={email}
          disabled={loading || busy}
          onChange={(e) => setEmail(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              send();
            }
          }}
          maxLength={255}
          placeholder="바꿀 이메일 주소"
          autoComplete="email"
          style={{ ...inputStyle, flex: "1 1 220px", borderColor: emailInvalid ? "var(--admin-red-ink)" : "var(--admin-border)" }}
        />
        <button type="button" onClick={send} disabled={!canSend} style={canSend ? primaryBtn : disabledBtn}>
          {resendSec > 0 ? `재발송 ${resendSec}초` : sentTo && sentTo === trimmed ? "인증번호 다시 받기" : "인증번호 받기"}
        </button>
      </div>

      {/* 인증번호 줄은 항상 자리를 차지 (보내기 전엔 비활성) */}
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
        <div style={{ position: "relative", flex: "1 1 220px" }}>
          <input
            inputMode="numeric"
            value={code}
            disabled={!codeStep || busy}
            onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                verify();
              }
            }}
            placeholder="인증번호 6자리"
            autoComplete="one-time-code"
            style={{ ...inputStyle, paddingRight: 64, letterSpacing: code ? 4 : 0, background: codeStep ? "#fff" : "#f6f6f9" }}
          />
          <span
            style={{
              position: "absolute",
              right: 12,
              top: 0,
              height: 42,
              display: "flex",
              alignItems: "center",
              fontSize: 13,
              fontWeight: 600,
              color: leftSec > 0 && leftSec <= 60 ? "var(--admin-red-ink)" : "var(--admin-blue)",
              fontVariantNumeric: "tabular-nums",
            }}
          >
            {codeStep ? mmss : ""}
          </span>
        </div>
        <button type="button" onClick={verify} disabled={!canVerify} style={canVerify ? primaryBtn : disabledBtn}>
          {busy && codeStep ? "확인 중…" : "확인"}
        </button>
      </div>

      <Hint error={emailInvalid || msg?.kind === "error"}>
        <span
          title={msg?.text}
          style={{ display: "block", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}
        >
          {emailInvalid
            ? "이메일 형식이 올바르지 않아요."
            : sameAsCurrent
            ? "지금 쓰는 주소와 같아요."
            : msg?.text ??
              (sentTo && !codeStep && expiresAt
                ? "인증번호가 만료됐어요. 다시 받아 주세요."
                : "강사 관련 안내 메일을 받을 주소예요. 새 주소로 받은 인증번호를 입력해야 바뀌어요.")}
        </span>
      </Hint>
    </Field>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 7 }}>
      <span style={{ fontSize: 13, fontWeight: 600, color: "var(--admin-ink-2)" }}>{label}</span>
      {children}
    </div>
  );
}

function ReadOnly({ label, value }: { label: string; value: string }) {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 7, minWidth: 0 }}>
      <span style={{ fontSize: 13, fontWeight: 600, color: "var(--admin-ink-2)" }}>{label}</span>
      <div
        title={value}
        style={{
          ...inputStyle,
          display: "flex",
          alignItems: "center",
          background: "#f6f6f9",
          color: "var(--admin-ink-2)",
          overflow: "hidden",
          textOverflow: "ellipsis",
          whiteSpace: "nowrap",
        }}
      >
        {value}
      </div>
    </div>
  );
}

function Hint({ children, error = false }: { children: React.ReactNode; error?: boolean }) {
  return (
    <div style={{ fontSize: 12, minHeight: 16, color: error ? "var(--admin-red-ink)" : "var(--admin-ink-3)" }}>{children}</div>
  );
}

const tileStyle: React.CSSProperties = {
  width: 120,
  height: 120,
  borderRadius: 12,
  overflow: "hidden",
  flexShrink: 0,
};

const pill: React.CSSProperties = {
  position: "absolute",
  left: 6,
  bottom: 6,
  padding: "2px 8px",
  borderRadius: 999,
  fontSize: 11,
  fontWeight: 700,
};

const removeBtn: React.CSSProperties = {
  position: "absolute",
  top: 6,
  right: 6,
  width: 22,
  height: 22,
  borderRadius: "50%",
  background: "rgba(0,0,0,.55)",
  color: "#fff",
  fontSize: 13,
  lineHeight: "22px",
};

const btnBase: React.CSSProperties = {
  height: 42,
  padding: "0 16px",
  borderRadius: 10,
  fontWeight: 700,
  fontSize: 13.5,
  flexShrink: 0,
};
const primaryBtn: React.CSSProperties = { ...btnBase, background: "var(--admin-blue)", color: "#fff", cursor: "pointer" };
const disabledBtn: React.CSSProperties = { ...btnBase, background: "#c4c4cc", color: "#fff", cursor: "not-allowed" };
const secondaryBtn: React.CSSProperties = {
  ...btnBase,
  background: "#fff",
  color: "var(--admin-ink-2)",
  border: "1px solid var(--admin-border)",
  cursor: "pointer",
};

const inputStyle: React.CSSProperties = {
  width: "100%",
  height: 42,
  borderRadius: 10,
  border: "1px solid var(--admin-border)",
  background: "#fff",
  padding: "0 12px",
  fontSize: 16,
  outline: "none",
  color: "var(--admin-ink)",
};

export default MyProfilePage;
