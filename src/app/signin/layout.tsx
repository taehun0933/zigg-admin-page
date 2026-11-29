import type { Metadata } from "next";

// 강사 로그인(teacher 도메인) 링크 미리보기 — 카톡·SNS 공유 시 "관리자 페이지" 대신 강사용 문구
const TITLE = "ZIGG 강사 스튜디오";
const DESCRIPTION = "ZIGG 앱 계정으로 바로 시작하는 강사 전용 페이지예요.";

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  openGraph: {
    title: TITLE,
    description: DESCRIPTION,
    siteName: "ZIGG",
    locale: "ko_KR",
    type: "website",
    images: [{ url: "/zigg-logo.png", width: 1024, height: 1024, alt: "ZIGG" }],
  },
};

export default function SignInLayout({ children }: { children: React.ReactNode }) {
  return children;
}
