"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/contexts/AuthContext";
import { authService } from "@/apis/login";
import AuthShell, {
  AppleSymbol,
  GoogleSymbol,
  KakaoSymbol,
  authStyles as s,
} from "@/components/auth/AuthShell";
import OAuthLoading, { OAuthPlatform } from "@/components/auth/OAuthLoading";
import FeedbackShowcase from "@/components/auth/FeedbackShowcase";
import { getAppleIdToken, mountGoogleButton, startKakaoLogin } from "@/utils/socialLogin";
import {
  errorMessageOf,
  nextPathAfterOAuth,
  oauthNoticeFromQuery,
  type OAuthNotice,
} from "@/utils/oauthRouting";

// 강사 로그인 — ZIGG 앱 계정(카카오·Apple·Google) 소셜 로그인. 강사(TRAINER) 권한만 통과.
export default function TrainerSignInPage() {
  const router = useRouter();
  const { setIsLoggedIn } = useAuth();
  const [notice, setNotice] = useState<OAuthNotice | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  // 소셜 로그인 진행 오버레이 (플랫폼 + 안내 문구)
  const [loading, setLoading] = useState<{ platform: OAuthPlatform; message?: string } | null>(null);

  // 카카오 콜백 결과 안내 (?oauth=... / ?oauthError=...)
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    setNotice(oauthNoticeFromQuery(params));
    const oauthError = params.get("oauthError");
    if (oauthError) setError(oauthError);
  }, []);

  const reset = () => {
    setNotice(null);
    setError(null);
    setInfo(null);
  };

  const handleKakao = () => {
    reset();
    try {
      setBusy(true);
      setLoading({ platform: "KAKAO", message: "카카오 로그인 화면으로 이동하고 있어요.\n잠시만 기다려 주세요." });
      startKakaoLogin();
    } catch (err) {
      setBusy(false);
      setLoading(null);
      setError(errorMessageOf(err, "카카오 로그인에 실패했어요."));
    }
  };

  // 애플·구글 공통: id_token → 백엔드 로그인 → 결과별 이동/안내
  const loginWithIdToken = useCallback(
    async (platform: "APPLE" | "GOOGLE", idToken: string) => {
      setLoading({ platform });
      const result = await authService.oauthLogin({ platform, idToken });
      const next = nextPathAfterOAuth(result);
      if (next.loggedIn) {
        setIsLoggedIn(true);
        router.push(next.path);
      } else {
        setNotice(oauthNoticeFromQuery(new URL(next.path, window.location.origin).searchParams));
      }
    },
    [router, setIsLoggedIn]
  );

  const handleApple = async () => {
    reset();
    setBusy(true);
    setLoading({ platform: "APPLE", message: "열린 Apple 로그인 창에서 계속해 주세요." });
    try {
      const idToken = await getAppleIdToken();
      if (!idToken) return; // 팝업 닫음
      await loginWithIdToken("APPLE", idToken);
    } catch (err) {
      setError(errorMessageOf(err, "Apple 로그인에 실패했어요."));
    } finally {
      setBusy(false);
      setLoading(null);
    }
  };

  // 구글: 공식 GIS 버튼을 디자인 버튼 위에 투명하게 겹쳐 클릭을 받는다
  const googleSlot = useRef<HTMLDivElement>(null);
  const [googleReady, setGoogleReady] = useState(false);
  useEffect(() => {
    const el = googleSlot.current;
    if (!el) return;
    mountGoogleButton(el, async (idToken) => {
      reset();
      setBusy(true);
      try {
        await loginWithIdToken("GOOGLE", idToken);
      } catch (err) {
        setError(errorMessageOf(err, "Google 로그인에 실패했어요."));
      } finally {
        setBusy(false);
        setLoading(null);
      }
    })
      .then(() => setGoogleReady(true))
      .catch(() => setGoogleReady(false));
  }, [loginWithIdToken]);

  const handleGoogleFallback = () => {
    reset();
    setError("Google 로그인을 불러오지 못했어요. 잠시 후 다시 시도해주세요.");
  };

  return (
    <AuthShell badge="강사 전용" aside={<FeedbackShowcase />}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img className={s.zmark} src="/auth/zigg-icon.webp" alt="" />
      <h1 className={s.title}>
        <span className={s.accent}>강사</span> 로그인
      </h1>
      <p className={s.sub}>
        ZIGG 앱에서 쓰던 계정으로 바로 시작하세요.
        <br />
        강사 권한이 있는 계정만 로그인할 수 있어요.
      </p>

      <div className={s.stack}>
        <button type="button" className={`${s.social} ${s.kakao}`} onClick={handleKakao} disabled={busy}>
          <KakaoSymbol />
          카카오로 계속하기
        </button>
        <button type="button" className={`${s.social} ${s.apple}`} onClick={handleApple} disabled={busy}>
          <AppleSymbol />
          Apple로 계속하기
        </button>
        <div className={s.googleWrap}>
          <button
            type="button"
            className={`${s.social} ${s.google}`}
            onClick={handleGoogleFallback}
            disabled={busy}
            tabIndex={googleReady ? -1 : 0}
          >
            <GoogleSymbol />
            Google로 계속하기
          </button>
          <div
            ref={googleSlot}
            className={s.googleOverlay}
            style={{ pointerEvents: googleReady && !busy ? "auto" : "none" }}
            aria-label="Google로 계속하기"
          />
        </div>

        {error && <div className={`${s.notice} ${s.error}`}>{error}</div>}
        {info && <div className={`${s.notice} ${s.info}`}>{info}</div>}
        {notice && <NoticeBox notice={notice} onGo={(path) => router.push(path)} />}
      </div>
      {loading && <OAuthLoading platform={loading.platform} message={loading.message} overlay />}

      <div className={s.foot}>
        <div>아직 강사가 아니신가요? 소셜 계정으로 로그인하면 바로 강사로 가입·신청할 수 있어요. ZIGG 앱 계정이 없어도 돼요.</div>
        <div>
          <button type="button" className={s.subtle} onClick={() => router.push("/admin-signin")}>
            이메일 계정으로 로그인
          </button>
        </div>
      </div>
    </AuthShell>
  );
}

function NoticeBox({ notice, onGo }: { notice: OAuthNotice; onGo: (path: string) => void }) {
  switch (notice.kind) {
    case "signup":
      return <SignupBox onDone={() => onGo("/trainer/apply?social=1")} />;
    case "pending":
      return (
        <div className={`${s.notice} ${s.warn}`}>
          강사 승인 대기 중이에요.
          <small>관리자 승인이 끝나면 같은 계정으로 로그인할 수 있어요.</small>
        </div>
      );
    case "rejected":
      return (
        <div className={`${s.notice} ${s.error}`}>
          <div>
            강사 신청이 반려되었어요.
            {notice.reason && <small>사유: {notice.reason}</small>}
          </div>
          <button
            type="button"
            className={s.noticeBtn}
            onClick={() =>
              onGo(`/trainer/apply?social=1&rejected=1&reason=${encodeURIComponent(notice.reason)}`)
            }
          >
            다시 신청하기 ›
          </button>
        </div>
      );
    case "none":
      return (
        <div className={`${s.notice} ${s.info}`}>
          <div>
            강사 권한이 없는 계정이에요.
            <small>지금 쓰는 ZIGG 계정 그대로 강사 전환을 신청할 수 있어요.</small>
          </div>
          <button type="button" className={s.noticeBtn} onClick={() => onGo("/trainer/apply?social=1")}>
            이 계정으로 강사 신청하기 ›
          </button>
        </div>
      );
    case "admin":
      return (
        <div className={`${s.notice} ${s.info}`}>
          <div>
            강사 권한이 없는 계정이에요.
            <small>강사 페이지는 강사 계정만 이용할 수 있어요.</small>
          </div>
        </div>
      );
  }
}

// ZIGG 계정이 없는 소셜 계정 → 앱 가입을 안내하지 않고 여기서 바로 강사로 가입시킨다.
// 이름만 받는다 (닉네임·국가는 나중에 같은 계정으로 ZIGG 앱에 가입할 때 채운다).
function SignupBox({ onDone }: { onDone: () => void }) {
  const [name, setName] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const trimmed = name.trim();

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!trimmed || submitting) return;
    setSubmitting(true);
    setError(null);
    try {
      await authService.oauthSignup(trimmed);
      onDone();
    } catch (err) {
      setError(errorMessageOf(err, "가입에 실패했어요. 다시 로그인해 주세요."));
      setSubmitting(false);
    }
  };

  return (
    <form className={`${s.notice} ${s.info}`} onSubmit={submit}>
      <div>
        아직 ZIGG 계정이 없어요. 강사로 가입할게요.
        <small>이 소셜 계정으로 가입돼요. 나중에 ZIGG 앱도 같은 계정으로 이어서 쓸 수 있어요.</small>
      </div>
      <label className={s.field}>
        <span>이름 (활동명)</span>
        <input
          className={s.input}
          style={{ fontSize: 16 }}
          value={name}
          onChange={(e) => setName(e.target.value)}
          maxLength={50}
          placeholder="수강생에게 보일 이름"
          autoComplete="name"
          required
        />
      </label>
      {/* 오류 줄은 항상 자리를 차지 (박스 높이 고정) */}
      <small style={{ minHeight: 16, color: "#ff8a82", margin: 0 }}>{error ?? ""}</small>
      <button type="submit" className={s.primary} disabled={!trimmed || submitting}>
        {submitting ? "가입 중…" : "강사로 가입하고 신청하기"}
      </button>
    </form>
  );
}
