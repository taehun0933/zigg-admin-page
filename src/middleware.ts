import { NextResponse, type NextRequest } from "next/server";
import { siteKindOf } from "@/utils/siteHost";

// 도메인별 접근 가능한 화면 제한 (role 검사는 클라이언트 가드·로그인에서 한다)
//  - cms     : 강사 화면(소셜 로그인·내 클래스·강사 신청) 진입 시 관리자 로그인으로
//  - teacher : 강사 화면 외(관리자 메뉴) 진입 시 강사 로그인으로
//  - partner : 엔터사 화면(/partner/...) 외 진입 시 엔터사 로그인으로
//  - cms     : 엔터사 화면 진입 시 관리자 로그인으로
const PARTNER_BASE = "/partner";
const TRAINER_PATHS = ["/signin", "/my-class", "/my-profile", "/trainer/apply"];

const matches = (pathname: string, base: string) => pathname === base || pathname.startsWith(base + "/");

export function middleware(req: NextRequest) {
  const site = siteKindOf(req.headers.get("host") ?? req.nextUrl.hostname);
  const { pathname } = req.nextUrl;
  if (site === "any") return NextResponse.next();

  const isPartnerPath = matches(pathname, PARTNER_BASE);
  if (site === "partner") {
    if (!isPartnerPath) {
      return NextResponse.redirect(new URL(`${PARTNER_BASE}/signin`, req.url));
    }
    return NextResponse.next();
  }

  const isTrainerPath = TRAINER_PATHS.some((p) => matches(pathname, p));

  if (site === "cms") {
    if (pathname === "/" || isTrainerPath || isPartnerPath) {
      return NextResponse.redirect(new URL("/admin-signin", req.url));
    }
    return NextResponse.next();
  }

  // teacher: 강사 화면 + 이메일 로그인(이메일 가입 강사용)만 허용
  if (pathname === "/" || !(isTrainerPath || matches(pathname, "/admin-signin"))) {
    return NextResponse.redirect(new URL("/signin", req.url));
  }
  return NextResponse.next();
}

export const config = {
  // API·정적 파일·Next 내부 리소스는 제외
  matcher: ["/((?!api|_next|.*\\..*).*)"],
};
