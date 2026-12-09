"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import AuthShell, { authStyles as s } from "@/components/auth/AuthShell";
import { applyPartner, uploadPartnerLogo } from "@/apis/partner";
import { errorMessageOf } from "@/utils/oauthRouting";

// 엔터사 가입 신청 — 이메일 가입 → ZIGG 관리자 승인 → 이메일 로그인
export default function PartnerSignUpPage() {
  const router = useRouter();
  const [done, setDone] = useState(false);
  const [form, setForm] = useState({
    email: "",
    password: "",
    passwordConfirm: "",
    companyName: "",
    managerName: "",
    managerPhone: "",
    businessNumber: "",
    introduction: "",
  });
  const [logo, setLogo] = useState<{ file: File; url: string } | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => () => {
    if (logo) URL.revokeObjectURL(logo.url);
  }, [logo]);

  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
    setForm((p) => ({ ...p, [k]: e.target.value }));

  const emailValid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email);
  const pwMismatch = form.passwordConfirm.length > 0 && form.password !== form.passwordConfirm;
  const pwShort = form.password.length > 0 && form.password.length < 8;
  const canSubmit =
    emailValid &&
    form.password.length >= 8 &&
    form.password === form.passwordConfirm &&
    form.companyName.trim() &&
    form.managerName.trim() &&
    form.managerPhone.trim() &&
    !submitting;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canSubmit) return;
    setError(null);
    setSubmitting(true);
    try {
      const logoImageId = logo ? await uploadPartnerLogo(logo.file) : undefined;
      await applyPartner({
        email: form.email.trim(),
        password: form.password,
        passwordConfirm: form.passwordConfirm,
        companyName: form.companyName.trim(),
        managerName: form.managerName.trim(),
        managerPhone: form.managerPhone.trim(),
        businessNumber: form.businessNumber.trim() || undefined,
        introduction: form.introduction.trim() || undefined,
        logoImageId,
      });
      setDone(true);
    } catch (err) {
      const status = (err as { status?: number })?.status;
      setError(status === 409 ? "이미 가입된 이메일이에요. 다른 이메일을 입력해 주세요." : errorMessageOf(err, "신청에 실패했어요."));
    } finally {
      setSubmitting(false);
    }
  };

  if (done) {
    return (
      <AuthShell badge="FOR PARTNERS">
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
          <p className={s.sub}>
            {form.companyName} 가입 신청이 접수됐어요. ZIGG 운영팀 승인 후 등록한 이메일로 로그인할 수 있어요.
          </p>
          <div className={`${s.notice} ${s.warn}`} style={{ width: "100%" }}>
            <div>
              심사는 보통 1~2 영업일 이내에 완료돼요.
              <small>결과는 {form.email} 로 안내드려요.</small>
            </div>
          </div>
          <button type="button" className={s.primary} onClick={() => router.push("/partner/signin")} style={{ width: "100%", marginTop: 18 }}>
            로그인 화면으로
          </button>
        </div>
      </AuthShell>
    );
  }

  return (
    <AuthShell badge="FOR PARTNERS">
      <img className={s.zmark} src="/auth/zigg-icon.webp" alt="" />
      <div className={s.kick}>PARTNER SIGN UP</div>
      <h1 className={s.title}>
        <span className={s.accent}>엔터사</span> 파트너 가입
      </h1>
      <p className={s.sub}>ZIGG 앱의 지원자에게 직접 오디션을 열 수 있어요. 승인 후 바로 시작할 수 있어요.</p>

      <form className={s.stack} onSubmit={submit} style={{ textAlign: "left" }}>
        <GroupLabel>로그인 정보</GroupLabel>
        <label className={s.field}>
          <span>이메일 (로그인 아이디)</span>
          <input className={s.input} type="email" value={form.email} onChange={set("email")} placeholder="partner@company.com" autoComplete="email" required />
        </label>
        <label className={s.field}>
          <span>비밀번호</span>
          <input className={s.input} type="password" value={form.password} onChange={set("password")} placeholder="8자 이상" autoComplete="new-password" required />
          <Hint error={pwShort}>{pwShort ? "8자 이상 입력해 주세요." : ""}</Hint>
        </label>
        <label className={s.field}>
          <span>비밀번호 확인</span>
          <input
            className={s.input}
            type="password"
            value={form.passwordConfirm}
            onChange={set("passwordConfirm")}
            placeholder="비밀번호 다시 입력"
            autoComplete="new-password"
            style={pwMismatch ? { borderColor: "#ff8a82" } : undefined}
            required
          />
          <Hint error={pwMismatch}>{pwMismatch ? "비밀번호가 일치하지 않아요." : ""}</Hint>
        </label>

        <GroupLabel>회사 정보</GroupLabel>
        <div className={s.field}>
          <span>
            회사 로고 <span style={{ fontWeight: 500, opacity: 0.7 }}>(선택)</span>
          </span>
          <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
            <label
              style={{
                width: 64,
                height: 64,
                borderRadius: 18,
                border: logo ? "1px solid rgba(255,255,255,.14)" : "1.5px dashed rgba(255,255,255,.25)",
                background: "rgba(255,255,255,.05)",
                overflow: "hidden",
                display: "grid",
                placeItems: "center",
                cursor: "pointer",
                flexShrink: 0,
              }}
            >
              {logo ? (
                <img src={logo.url} alt="" style={{ width: "100%", height: "100%", objectFit: "cover" }} />
              ) : (
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="rgba(255,255,255,.7)" strokeWidth="1.8" strokeLinecap="round" aria-hidden>
                  <path d="M12 5v14M5 12h14" />
                </svg>
              )}
              <input
                type="file"
                accept="image/*"
                style={{ display: "none" }}
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  e.target.value = "";
                  if (f) setLogo({ file: f, url: URL.createObjectURL(f) });
                }}
              />
            </label>
            <div style={{ fontSize: 12, lineHeight: 1.55, color: "rgba(255,255,255,.55)", wordBreak: "keep-all" }}>
              정사각형 이미지를 권장해요. 대시보드와 오디션 화면에 보여요.
              {logo && (
                <button type="button" className={s.subtle} onClick={() => setLogo(null)} style={{ display: "block", marginTop: 4 }}>
                  로고 빼기
                </button>
              )}
            </div>
          </div>
        </div>
        <label className={s.field}>
          <span>회사명</span>
          <input className={s.input} value={form.companyName} onChange={set("companyName")} placeholder="예) 지그엔터테인먼트" maxLength={60} required />
        </label>
        <label className={s.field}>
          <span>담당자 이름</span>
          <input className={s.input} value={form.managerName} onChange={set("managerName")} placeholder="홍길동" maxLength={30} autoComplete="name" required />
        </label>
        <label className={s.field}>
          <span>담당자 연락처</span>
          <input className={s.input} type="tel" value={form.managerPhone} onChange={set("managerPhone")} placeholder="010-0000-0000" maxLength={20} autoComplete="tel" required />
        </label>
        <label className={s.field}>
          <span>
            사업자등록번호 <span style={{ fontWeight: 500, opacity: 0.7 }}>(선택)</span>
          </span>
          <input className={s.input} value={form.businessNumber} onChange={set("businessNumber")} placeholder="000-00-00000" maxLength={20} />
        </label>
        <label className={s.field}>
          <span>
            회사 소개 <span style={{ fontWeight: 500, opacity: 0.7 }}>(선택)</span>
          </span>
          <textarea
            className={s.input}
            value={form.introduction}
            onChange={set("introduction")}
            placeholder="소속 아티스트, 주요 활동 등을 간단히 알려주세요."
            rows={3}
            maxLength={1000}
            style={{ height: "auto", padding: "12px 16px", lineHeight: 1.55, resize: "vertical" }}
          />
        </label>

        {error && <div className={`${s.notice} ${s.error}`}>{error}</div>}

        <button type="submit" className={s.primary} disabled={!canSubmit}>
          {submitting ? "신청 중…" : "가입 신청하기"}
        </button>
      </form>

      <div className={s.foot}>
        <div>
          이미 승인받으셨나요?{" "}
          <button type="button" className={s.link} onClick={() => router.push("/partner/signin")}>
            로그인하기 ›
          </button>
        </div>
      </div>
    </AuthShell>
  );
}

function GroupLabel({ children }: { children: React.ReactNode }) {
  return (
    <div style={{ marginTop: 8, fontSize: 11.5, fontWeight: 800, letterSpacing: "0.12em", color: "rgba(179,136,255,.95)" }}>
      {children}
    </div>
  );
}

function Hint({ children, error = false }: { children: React.ReactNode; error?: boolean }) {
  return (
    <div style={{ minHeight: 18, fontSize: 12, lineHeight: 1.5, fontWeight: 500, color: error ? "#ff8a82" : "rgba(255,255,255,.5)" }}>
      {children}
    </div>
  );
}
