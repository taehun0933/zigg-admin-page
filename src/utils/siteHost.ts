// 같은 배포가 두 도메인으로 서비스된다.
//  - cms.achoom-zigg.com     : 관리자 전용 (ADMIN 만)
//  - teacher.achoom-zigg.com : 강사 전용 (TRAINER 만)
//  - partner.achoom-zigg.com : 엔터사 전용 (ENTERTAINMENT 만)
// localhost·Vercel 프리뷰 등 그 외 호스트는 모두 허용 (개발용)
export type SiteKind = "cms" | "teacher" | "partner" | "any";

export const TEACHER_ORIGIN = "https://teacher.achoom-zigg.com";
export const PARTNER_ORIGIN = "https://partner.achoom-zigg.com";

export function siteKindOf(hostname: string): SiteKind {
  const h = hostname.toLowerCase().split(":")[0];
  if (h.startsWith("cms.")) return "cms";
  if (h.startsWith("teacher.")) return "teacher";
  if (h.startsWith("partner.")) return "partner";
  return "any";
}

export function currentSiteKind(): SiteKind {
  if (typeof window === "undefined") return "any";
  return siteKindOf(window.location.hostname);
}

/** 이 도메인에서 로그인 가능한 role 인지 */
export function isRoleAllowedOnSite(role: string, site: SiteKind = currentSiteKind()): boolean {
  if (site === "cms") return role === "ADMIN";
  if (site === "teacher") return role === "TRAINER";
  if (site === "partner") return role === "ENTERTAINMENT";
  return role === "ADMIN" || role === "TRAINER" || role === "ENTERTAINMENT";
}

export function roleDeniedMessage(site: SiteKind = currentSiteKind()): string {
  if (site === "cms") return "관리자 계정만 로그인할 수 있어요. 강사는 teacher.achoom-zigg.com 에서 로그인해 주세요.";
  if (site === "teacher") return "강사 계정만 로그인할 수 있어요.";
  if (site === "partner") return "엔터사 파트너 계정만 로그인할 수 있어요.";
  return "관리자 페이지 이용 권한이 없는 계정입니다.";
}
