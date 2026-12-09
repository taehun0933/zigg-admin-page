"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/contexts/AuthContext";
import { authService } from "@/apis/login";
import { getStoredRole, homePathOf } from "@/components/admin/useAdminAuthGuard";
import AuthShell, { authStyles as s } from "@/components/auth/AuthShell";
import PartnerShowcase from "@/components/auth/PartnerShowcase";

// 엔터사 파트너 로그인 — 이메일·비밀번호 (승인된 ENTERTAINMENT 계정)
export default function PartnerSignInPage() {
  const router = useRouter();
  const { isLoggedIn, setIsLoggedIn } = useAuth();
  const [form, setForm] = useState({ email: "", password: "" });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState<string | null>(null);

  // 이미 엔터사로 로그인돼 있으면 바로 대시보드로
  useEffect(() => {
    if (isLoggedIn && localStorage.getItem("role") === "ENTERTAINMENT") router.replace("/partner");
  }, [isLoggedIn, router]);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
  };

  const handleLogin = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError(null);
    setPending(null);
    setSubmitting(true);
    try {
      await authService.login(form.email, form.password);
      setIsLoggedIn(true);
      router.push(homePathOf(getStoredRole()));
    } catch (err) {
      const status = (err as { status?: number })?.status;
      const msg = (err as { message?: unknown })?.message;
      const serverMsg = typeof msg === "string" && msg ? msg : undefined;
      if (status === 409) {
        setPending(serverMsg ?? "엔터사 가입 승인 대기 중입니다. 관리자 승인 후 로그인할 수 있어요.");
      } else if (status === 403) {
        setError(serverMsg ?? "엔터사 파트너 계정만 로그인할 수 있어요.");
      } else {
        setError("이메일 또는 비밀번호가 잘못되었습니다.");
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthShell badge="FOR PARTNERS" aside={<PartnerShowcase />}>
      <img className={s.zmark} src="/auth/zigg-icon.webp" alt="" />
      <div className={s.kick}>ZIGG PARTNERS</div>
      <h1 className={s.title}>
        <span className={s.accent}>엔터사</span> 로그인
      </h1>
      <p className={s.sub}>오디션을 열고, 지원자를 만나고, 합격까지 한 곳에서.</p>

      <form className={s.stack} onSubmit={handleLogin}>
        <label className={s.field}>
          <span>이메일</span>
          <input
            className={s.input}
            type="email"
            name="email"
            value={form.email}
            onChange={handleChange}
            placeholder="partner@company.com"
            autoComplete="email"
            required
          />
        </label>
        <label className={s.field}>
          <span>비밀번호</span>
          <input
            className={s.input}
            type="password"
            name="password"
            value={form.password}
            onChange={handleChange}
            placeholder="비밀번호"
            autoComplete="current-password"
            required
          />
        </label>

        {error && <div className={`${s.notice} ${s.error}`}>{error}</div>}
        {pending && <div className={`${s.notice} ${s.warn}`}>{pending}</div>}

        <button type="submit" className={s.primary} disabled={submitting}>
          {submitting ? "로그인 중…" : "로그인"}
        </button>
      </form>

      <div className={s.foot}>
        <div>
          아직 파트너가 아니신가요?{" "}
          <button type="button" className={s.link} onClick={() => router.push("/partner/signup")}>
            엔터사 가입 신청 ›
          </button>
        </div>
      </div>
    </AuthShell>
  );
}
