"use client";

import React, { createContext, useContext, useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { useAuth } from "@/contexts/AuthContext";
import ServerToggle from "@/components/admin/ServerToggle";
import { getPartnerMe } from "@/apis/partner";
import { PartnerApplication } from "@/types/partner";
import s from "./partner.module.css";

export const partnerStyles = s;

const PartnerMeContext = createContext<PartnerApplication | null>(null);
/** 로그인한 엔터사 회사 정보 (불러오기 전엔 null) */
export const usePartnerMe = () => useContext(PartnerMeContext);

const NAV = [
  { label: "대시보드", path: "/partner" },
  { label: "새 오디션", path: "/partner/auditions/new" },
];

/** 엔터사 포털 공용 틀 — 글래스 상단바 + 회사 정보 컨텍스트. useAdminAuthGuard("ENTERTAINMENT") 통과 후 렌더 */
export default function PartnerShell({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname() ?? "";
  const { setIsLoggedIn } = useAuth();
  const [me, setMe] = useState<PartnerApplication | null>(null);

  useEffect(() => {
    let alive = true;
    getPartnerMe()
      .then((m) => alive && setMe(m))
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);

  const logout = () => {
    localStorage.removeItem("token");
    localStorage.removeItem("role");
    setIsLoggedIn(false);
    router.push("/partner/signin");
  };

  const activePath =
    pathname === "/partner/auditions/new" ? "/partner/auditions/new" : "/partner";

  return (
    <PartnerMeContext.Provider value={me}>
      <div className={s.shell}>
        <header className={s.topbar}>
          <button type="button" className={s.brand} onClick={() => router.push("/partner")} title="대시보드로">
            <img src="/auth/zigg-icon.webp" alt="ZIGG" />
            <b>ZIGG</b>
            <span className={s.brandTag}>PARTNERS</span>
          </button>
          <nav className={s.nav}>
            {NAV.map((n) => (
              <button
                key={n.path}
                type="button"
                className={`${s.navItem} ${activePath === n.path ? s.navActive : ""}`}
                onClick={() => router.push(n.path)}
              >
                {n.label}
              </button>
            ))}
          </nav>
          <div className={s.spacer} />
          <ServerToggle compact />
          <div className={s.company} title={me?.companyName ?? ""}>
            <CompanyLogo url={me?.logoUrl ?? null} name={me?.companyName ?? ""} size={30} />
            <span className={s.companyName}>{me?.companyName ?? " "}</span>
          </div>
          <button type="button" className={s.logout} onClick={logout}>
            로그아웃
          </button>
        </header>
        <main className={s.main}>{children}</main>
      </div>
    </PartnerMeContext.Provider>
  );
}

/** 회사 로고 (없으면 이니셜 그라데이션) */
export function CompanyLogo({ url, name, size = 40, radius }: { url: string | null; name: string; size?: number; radius?: number }) {
  const r = radius ?? Math.round(size * 0.28);
  if (url) {
    return (
      <img
        src={url}
        alt=""
        loading="lazy"
        style={{ width: size, height: size, borderRadius: r, objectFit: "cover", background: "#fff", flexShrink: 0 }}
      />
    );
  }
  return (
    <span
      aria-hidden
      style={{
        width: size,
        height: size,
        borderRadius: r,
        flexShrink: 0,
        display: "grid",
        placeItems: "center",
        background: "linear-gradient(140deg, #8a38f5, #5b5cf6 55%, #2f8cf0)",
        color: "#fff",
        fontWeight: 800,
        fontSize: Math.round(size * 0.42),
      }}
    >
      {(name || "·").slice(0, 1)}
    </span>
  );
}
