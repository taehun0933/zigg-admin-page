"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/contexts/AuthContext";
import { isRoleAllowedOnSite } from "@/utils/siteHost";

export type AdminRole = "ADMIN" | "TRAINER" | "ENTERTAINMENT";

// 로그인 시 저장한 JWT auth 클레임. 값이 없으면(구버전 로그인) ADMIN 으로 취급 — 실제 권한은 백엔드가 막는다.
export function getStoredRole(): AdminRole {
  if (typeof window === "undefined") return "ADMIN";
  const raw = localStorage.getItem("role");
  if (raw === "TRAINER" || raw === "ENTERTAINMENT") return raw;
  return "ADMIN";
}

// role 별 로그인 화면
export const signinPathOf = (role: AdminRole) =>
  role === "ADMIN" ? "/admin-signin" : role === "ENTERTAINMENT" ? "/partner/signin" : "/signin";

// role 별 첫 화면
export const homePathOf = (role: AdminRole) =>
  role === "TRAINER" ? "/my-class" : role === "ENTERTAINMENT" ? "/partner" : "/dashboard";

/**
 * SSR/CSR hydration mismatch를 피하면서 로그인 + role 가드.
 * 다른 role 의 페이지에 들어오면 그 role 의 첫 화면으로 보낸다.
 * 반환값으로 `ready`가 true가 되면 페이지 컨텐츠를 렌더해도 안전.
 */
export function useAdminAuthGuard(allow: AdminRole = "ADMIN") {
  const router = useRouter();
  const { isLoggedIn, setIsLoggedIn } = useAuth();
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const signinPath = signinPathOf(allow);
    if (!isLoggedIn) {
      router.replace(signinPath);
      return;
    }
    // 이 도메인에서 허용되지 않는 role(cms=ADMIN, teacher=TRAINER, partner=ENTERTAINMENT)이면 로그아웃 처리
    const rawRole = localStorage.getItem("role");
    if (rawRole && !isRoleAllowedOnSite(rawRole)) {
      localStorage.removeItem("token");
      localStorage.removeItem("role");
      setIsLoggedIn(false);
      router.replace(signinPath);
      return;
    }
    const role = getStoredRole();
    if (role !== allow) {
      router.replace(homePathOf(role));
      return;
    }
    setReady(true);
  }, [isLoggedIn, setIsLoggedIn, router, allow]);

  return ready;
}
