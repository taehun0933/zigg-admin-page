"use client";

import React from "react";
import { AppleSymbol, GoogleSymbol, KakaoSymbol, authStyles as s } from "@/components/auth/AuthShell";

export type OAuthPlatform = "KAKAO" | "APPLE" | "GOOGLE";

const LABEL: Record<OAuthPlatform, string> = { KAKAO: "카카오", APPLE: "Apple", GOOGLE: "Google" };

const BADGE: Record<OAuthPlatform, { cls: string; icon: React.ReactNode }> = {
  KAKAO: { cls: s.oauthBadgeKakao, icon: <KakaoSymbol /> },
  APPLE: { cls: s.oauthBadgeApple, icon: <AppleSymbol /> },
  GOOGLE: { cls: s.oauthBadgeGoogle, icon: <GoogleSymbol /> },
};

// 소셜 로그인 진행 카드 (랜딩 글래스 톤). overlay=true 면 화면 전체를 덮는다
export default function OAuthLoading({
  platform,
  message,
  overlay = false,
}: {
  platform: OAuthPlatform;
  message?: string;
  overlay?: boolean;
}) {
  const card = (
    <div className={s.oauthCard} role="status" aria-live="polite">
      <div className={s.oauthOrbit}>
        <div className={s.oauthGlow} />
        <div className={s.oauthRing} />
        <img className={s.oauthLogo} src="/auth/zigg-icon.webp" alt="" />
        <span className={`${s.oauthBadge} ${BADGE[platform].cls}`}>{BADGE[platform].icon}</span>
      </div>
      <div className={s.kick}>SIGNING IN</div>
      <h1 className={s.oauthTitle}>
        <span className={s.accent}>{LABEL[platform]}</span>로 로그인하는 중
      </h1>
      <p className={s.oauthSub}>{message ?? "계정을 확인하고 있어요.\n잠시만 기다려 주세요."}</p>
      <div className={s.oauthBar} />
    </div>
  );
  return overlay ? <div className={s.oauthOverlay}>{card}</div> : card;
}
