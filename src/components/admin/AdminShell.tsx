"use client";

import React, { useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { useAuth } from "@/contexts/AuthContext";
import AdminIcon from "./AdminIcon";
import ServerToggle from "./ServerToggle";
import TrainerNotificationBell from "./TrainerNotificationBell";
import { useUnansweredInquiryCount } from "./useUnansweredInquiryCount";
import { usePendingTrainerCount } from "./usePendingTrainerCount";
import { usePendingLectureCount } from "./usePendingLectureCount";
import { useIsMobile } from "./useIsMobile";
import { getStoredRole, homePathOf } from "./useAdminAuthGuard";
import { TRAINER_PROFILE_UPDATED_EVENT, TrainerProfile, getMyTrainerProfile } from "@/apis/trainer";

interface NavItem {
  id: string;
  label: string;
  icon: string;
  /** RN 디자인시스템에 _activated 변형이 있는 아이콘만 사용 */
  activeIcon?: string;
  path: string;
}

const NAV: NavItem[] = [
  { id: "dashboard", label: "대시보드", icon: "home", path: "/dashboard" },
  { id: "auditions", label: "오디션 관리", icon: "star", path: "/audition" },
  { id: "entertainment", label: "엔터사 관리", icon: "flag", path: "/entertainment" },
  { id: "challenges", label: "챌린지 관리", icon: "award", path: "/challenge" },
  { id: "boards", label: "게시판 관리", icon: "community", path: "/board" },
  { id: "notices", label: "공지사항", icon: "speaker", path: "/notice" },
  { id: "notify", label: "알림 발송", icon: "bell", path: "/notification" },
  { id: "tickets", label: "티켓 관리", icon: "nav_ticket", path: "/ticket" },
  { id: "voices", label: "고객 목소리함", icon: "mail", path: "/customerInquiry" },
  { id: "trainers", label: "트레이너 관리", icon: "people", path: "/trainer" },
  { id: "lectures", label: "클래스 관리", icon: "video", path: "/class" },
  { id: "finance", label: "비용 관리", icon: "wallet", path: "/finance" },
  { id: "assets", label: "자산관리", icon: "document", path: "/asset" },
];

// 사이드바 하단 고정 메뉴 (관리자 전용)
const SYSTEM_NAV: NavItem[] = [
  { id: "monitoring", label: "시스템 모니터링", icon: "gear", path: "/monitoring" },
];

// 트레이너 로그인 시 메뉴 (관리자 메뉴는 노출하지 않음)
const TRAINER_NAV: NavItem[] = [
  { id: "myLectures", label: "내 클래스", icon: "video", path: "/my-class" },
  { id: "myProfile", label: "내 정보", icon: "person", activeIcon: "person_activated", path: "/my-profile" },
];

const SIDEBAR_KEY = "admin_sidebar_collapsed";

interface AdminShellProps {
  children: React.ReactNode;
}

const AdminShell: React.FC<AdminShellProps> = ({ children }) => {
  const router = useRouter();
  const pathname = usePathname() ?? "";
  const { setIsLoggedIn } = useAuth();

  const [collapsed, setCollapsed] = useState(false);
  const isMobile = useIsMobile();
  const [drawerOpen, setDrawerOpen] = useState(false);
  // AdminShell 은 가드 통과 후(클라이언트)에만 렌더되므로 localStorage 직접 접근 가능
  const [role] = useState(getStoredRole);
  const isTrainer = role === "TRAINER";
  const nav = isTrainer ? TRAINER_NAV : NAV;
  const systemNav = isTrainer ? [] : SYSTEM_NAV;
  // 뱃지용 관리자 API 는 트레이너에게 403 이라 호출하지 않음
  const unansweredCount = useUnansweredInquiryCount(!isTrainer);
  const trainerPendingCount = usePendingTrainerCount(!isTrainer);
  const lecturePendingCount = usePendingLectureCount(!isTrainer);

  // 로그인한 실제 계정 정보 (JWT 클레임에서 role/email 추출)
  const [account, setAccount] = useState<{ email: string; role: string }>({
    email: "",
    role: "",
  });

  useEffect(() => {
    const stored = localStorage.getItem(SIDEBAR_KEY);
    if (stored === "1") setCollapsed(true);
  }, []);

  useEffect(() => {
    try {
      const raw = localStorage.getItem("token");
      if (!raw) return;
      const jwt = raw.replace(/^Bearer\s+/i, "");
      const part = jwt.split(".")[1];
      if (!part) return;
      const json = decodeURIComponent(
        atob(part.replace(/-/g, "+").replace(/_/g, "/"))
          .split("")
          .map((c) => "%" + c.charCodeAt(0).toString(16).padStart(2, "0"))
          .join("")
      );
      const payload = JSON.parse(json);
      setAccount({
        email: payload.email ?? payload.sub ?? "",
        role: payload.auth ?? "",
      });
    } catch {
      // 토큰 파싱 실패 시 표시 안 함
    }
  }, []);

  // 트레이너: 사이드바에 JWT sub(소셜 ID 숫자) 대신 닉네임·대표 사진 표시. 내 정보 저장 시 이벤트로 갱신
  const [trainerProfile, setTrainerProfile] = useState<TrainerProfile | null>(null);
  useEffect(() => {
    if (!isTrainer) return;
    let alive = true;
    getMyTrainerProfile()
      .then((p) => alive && setTrainerProfile(p))
      .catch(() => {});
    const onUpdated = (e: Event) => setTrainerProfile((e as CustomEvent<TrainerProfile>).detail);
    window.addEventListener(TRAINER_PROFILE_UPDATED_EVENT, onUpdated);
    return () => {
      alive = false;
      window.removeEventListener(TRAINER_PROFILE_UPDATED_EVENT, onUpdated);
    };
  }, [isTrainer]);

  const ROLE_LABEL: Record<string, string> = {
    ADMIN: "관리자",
    TRAINER: "트레이너",
    USER: "일반 사용자",
    GUEST: "게스트",
  };
  const roleText = account.role
    ? ROLE_LABEL[account.role] ?? account.role
    : "계정";
  const avatarText = (trainerProfile?.nickname || account.email || "AD").slice(0, 2).toUpperCase();
  const avatarImage = trainerProfile?.profileImages[0]?.url ?? null;
  const accountSub = isTrainer
    ? trainerProfile?.nickname || trainerProfile?.accountEmail || account.email
    : account.email;

  // 라우트 이동 시 모바일 드로어 닫기
  useEffect(() => {
    setDrawerOpen(false);
  }, [pathname]);

  // 데스크탑 복귀 시 드로어 상태 정리
  useEffect(() => {
    if (!isMobile) setDrawerOpen(false);
  }, [isMobile]);

  const toggleCollapsed = () => {
    setCollapsed((c) => {
      const next = !c;
      try {
        localStorage.setItem(SIDEBAR_KEY, next ? "1" : "0");
      } catch {}
      return next;
    });
  };

  const handleLogout = () => {
    const signinPath = getStoredRole() === "TRAINER" ? "/signin" : "/admin-signin";
    localStorage.removeItem("token");
    localStorage.removeItem("role");
    setIsLoggedIn(false);
    router.push(signinPath);
  };

  const current =
    [...nav, ...systemNav].find(
      (n) => pathname === n.path || pathname.startsWith(n.path + "/")
    ) ?? nav[0];

  // 모바일에서는 드로어로 동작하므로 항상 펼친(레이블 보이는) 상태로 렌더
  const sidebarCollapsed = collapsed && !isMobile;
  const w = collapsed ? "var(--admin-sidebar-collapsed)" : "var(--admin-sidebar-w)";

  const renderNavItem = (item: NavItem) => {
    const active = item.id === current.id;
    const badgeCount =
      item.id === "voices"
        ? unansweredCount
        : item.id === "trainers"
        ? trainerPendingCount
        : item.id === "lectures"
        ? lecturePendingCount
        : 0;
    const badgeTitle =
      item.id === "voices" ? `미응답 ${badgeCount}건` : `승인 대기 ${badgeCount}건`;
    return (
      <button
        key={item.id}
        onClick={() => router.push(item.path)}
        title={sidebarCollapsed ? item.label : ""}
        style={{
          display: "flex",
          alignItems: "center",
          gap: 12,
          padding: sidebarCollapsed ? "12px 0" : "11px 12px",
          borderRadius: 10,
          justifyContent: sidebarCollapsed ? "center" : "flex-start",
          background: active ? "var(--admin-blue-tint)" : "transparent",
          color: active ? "var(--admin-blue)" : "var(--admin-ink)",
          fontWeight: active ? 600 : 500,
          fontSize: 14,
          position: "relative",
          transition: "background .15s",
        }}
        onMouseEnter={(e) => {
          if (!active) e.currentTarget.style.background = "#f4f5f8";
        }}
        onMouseLeave={(e) => {
          if (!active) e.currentTarget.style.background = "transparent";
        }}
      >
        {active && !sidebarCollapsed && (
          <span
            style={{
              position: "absolute",
              left: -10,
              top: 8,
              bottom: 8,
              width: 3,
              borderRadius: 4,
              background: "var(--admin-blue)",
            }}
          />
        )}
        <span style={{ position: "relative", display: "grid", placeItems: "center" }}>
          {/* 아이콘 파일마다 색이 제각각이라 모양(mask)만 쓰고 색은 하나로 칠한다 → 밝기·명도 통일 */}
          <span
            aria-hidden
            style={{
              width: 20,
              height: 20,
              display: "block",
              backgroundColor: active ? "var(--admin-blue)" : "var(--admin-ink-2)",
              WebkitMask: `url(/icons/admin/${item.icon}.svg) center / contain no-repeat`,
              mask: `url(/icons/admin/${item.icon}.svg) center / contain no-repeat`,
            }}
          />
          {badgeCount > 0 && sidebarCollapsed && (
            <span
              title={badgeTitle}
              style={{
                position: "absolute",
                top: -3,
                right: -4,
                minWidth: 14,
                height: 14,
                padding: "0 4px",
                borderRadius: 999,
                background: "#ff453a",
                color: "#fff",
                fontSize: 9,
                fontWeight: 700,
                display: "grid",
                placeItems: "center",
                border: "1.5px solid #fff",
                fontVariantNumeric: "tabular-nums",
                lineHeight: 1,
              }}
            >
              {badgeCount > 99 ? "99+" : badgeCount}
            </span>
          )}
        </span>
        {!sidebarCollapsed && (
          <>
            <span>{item.label}</span>
            {badgeCount > 0 && (
              <span
                title={badgeTitle}
                style={{
                  marginLeft: "auto",
                  minWidth: 20,
                  height: 18,
                  padding: "0 6px",
                  borderRadius: 999,
                  background: "#ff453a",
                  color: "#fff",
                  fontSize: 11,
                  fontWeight: 700,
                  display: "inline-flex",
                  alignItems: "center",
                  justifyContent: "center",
                  fontVariantNumeric: "tabular-nums",
                  lineHeight: 1,
                }}
              >
                {badgeCount > 99 ? "99+" : badgeCount}
              </span>
            )}
          </>
        )}
      </button>
    );
  };

  return (
    <div
      style={{
        minHeight: "100vh",
        display: "grid",
        gridTemplateColumns: isMobile ? "1fr" : `${w} 1fr`,
        transition: "grid-template-columns .25s ease",
        background: "var(--admin-bg)",
      }}
    >
      {/* 모바일 드로어 백드롭 */}
      {isMobile && drawerOpen && (
        <div
          onClick={() => setDrawerOpen(false)}
          style={{
            position: "fixed",
            inset: 0,
            zIndex: 40,
            background: "rgba(0,0,0,.4)",
          }}
        />
      )}
      <aside
        style={{
          background: "#fff",
          borderRight: "1px solid var(--admin-border)",
          display: "flex",
          flexDirection: "column",
          ...(isMobile
            ? {
                position: "fixed",
                top: 0,
                left: 0,
                width: "var(--admin-sidebar-w)",
                maxWidth: "82vw",
                height: "100vh",
                zIndex: 50,
                transform: drawerOpen ? "translateX(0)" : "translateX(-100%)",
                transition: "transform .25s ease",
                boxShadow: drawerOpen ? "0 0 40px rgba(0,0,0,.18)" : "none",
              }
            : {
                position: "sticky",
                top: 0,
                height: "100vh",
              }),
        }}
      >
        {/* Logo (click → dashboard) */}
        <button
          type="button"
          onClick={() => router.push(homePathOf(role))}
          title={isTrainer ? "내 클래스로 이동" : "대시보드로 이동"}
          style={{
            height: "var(--admin-topbar-h)",
            display: "flex",
            alignItems: "center",
            padding: sidebarCollapsed ? 0 : "0 18px",
            justifyContent: sidebarCollapsed ? "center" : "flex-start",
            gap: 10,
            borderBottom: "1px solid var(--admin-border)",
            background: "transparent",
            textAlign: "left",
            width: "100%",
            transition: "background .15s",
          }}
          onMouseEnter={(e) => (e.currentTarget.style.background = "#f4f5f8")}
          onMouseLeave={(e) => (e.currentTarget.style.background = "transparent")}
        >
          <img
            src="/zigg-logo.png"
            alt="ZIGG"
            width={32}
            height={32}
            style={{
              width: 32,
              height: 32,
              borderRadius: 9,
              objectFit: "cover",
              boxShadow: "0 1px 2px rgba(0,0,0,.08)",
              flexShrink: 0,
            }}
          />
          {!sidebarCollapsed && (
            <div style={{ display: "flex", flexDirection: "column", lineHeight: 1.15 }}>
              <span style={{ fontWeight: 700, fontSize: 14, color: "var(--admin-ink)" }}>
                ZIGG Admin
              </span>
              <span
                style={{ fontSize: 11, color: "var(--admin-ink-3)", fontWeight: 500 }}
              >
                X GODITION
              </span>
            </div>
          )}
        </button>

        {/* Nav */}
        <nav
          style={{
            padding: "14px 10px",
            display: "flex",
            flexDirection: "column",
            gap: 2,
            flex: 1,
            overflowY: "auto",
          }}
        >
          {!sidebarCollapsed && (
            <div
              style={{
                padding: "6px 12px",
                fontSize: 11,
                color: "var(--admin-ink-3)",
                fontWeight: 600,
                letterSpacing: 0.4,
                textTransform: "uppercase",
              }}
            >
              운영 메뉴
            </div>
          )}
          {nav.map(renderNavItem)}
        </nav>

        {/* 하단 고정 메뉴 (시스템) */}
        {systemNav.length > 0 && (
          <div
            style={{
              borderTop: "1px solid var(--admin-border)",
              padding: "10px 10px",
              display: "flex",
              flexDirection: "column",
              gap: 2,
            }}
          >
            {systemNav.map(renderNavItem)}
          </div>
        )}

        {/* Footer (user info only — logout moved to topbar) */}
        {!sidebarCollapsed && (
          <div
            style={{
              borderTop: "1px solid var(--admin-border)",
              padding: "12px 14px",
              display: "flex",
              alignItems: "center",
              gap: 10,
            }}
          >
            <div
              style={{
                width: 30,
                height: 30,
                borderRadius: "50%",
                background: "#e8e8ee",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                fontWeight: 600,
                fontSize: 12,
                flexShrink: 0,
                overflow: "hidden",
              }}
            >
              {avatarImage ? (
                 
                <img src={avatarImage} alt="" style={{ width: "100%", height: "100%", objectFit: "cover" }} />
              ) : (
                avatarText
              )}
            </div>
            <div style={{ display: "flex", flexDirection: "column", lineHeight: 1.2, minWidth: 0 }}>
              <span style={{ fontSize: 13, fontWeight: 600 }}>{roleText}</span>
              <span
                style={{
                  fontSize: 11,
                  color: "var(--admin-ink-3)",
                  overflow: "hidden",
                  textOverflow: "ellipsis",
                  whiteSpace: "nowrap",
                }}
                title={accountSub || undefined}
              >
                {accountSub || "-"}
              </span>
            </div>
          </div>
        )}
      </aside>

      <div style={{ minWidth: 0, display: "flex", flexDirection: "column" }}>
        <header
          style={{
            height: "var(--admin-topbar-h)",
            background: "#fff",
            borderBottom: "1px solid var(--admin-border)",
            display: "flex",
            alignItems: "center",
            padding: isMobile ? "0 12px" : "0 24px",
            gap: isMobile ? 8 : 16,
            position: "sticky",
            top: 0,
            zIndex: 20,
          }}
        >
          <button
            onClick={isMobile ? () => setDrawerOpen(true) : toggleCollapsed}
            title={isMobile ? "메뉴 열기" : "메뉴 접기"}
            style={{
              width: 36,
              height: 36,
              borderRadius: 8,
              display: "grid",
              placeItems: "center",
              flexShrink: 0,
            }}
            onMouseEnter={(e) => (e.currentTarget.style.background = "#f4f5f8")}
            onMouseLeave={(e) => (e.currentTarget.style.background = "transparent")}
          >
            <AdminIcon name="hamburger" size={18} />
          </button>

          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: 8,
              fontSize: 14,
              minWidth: 0,
              overflow: "hidden",
            }}
          >
            {!isMobile && (
              <>
                <span style={{ color: "var(--admin-ink-3)" }}>운영</span>
                <span style={{ color: "var(--admin-ink-3)" }}>›</span>
              </>
            )}
            <span
              style={{
                fontWeight: 600,
                whiteSpace: "nowrap",
                overflow: "hidden",
                textOverflow: "ellipsis",
              }}
            >
              {current.label}
            </span>
          </div>

          <div style={{ flex: 1 }} />

          {isTrainer && <TrainerNotificationBell compact={isMobile} />}

          <ServerToggle compact={isMobile} />

          <button
            onClick={handleLogout}
            title="로그아웃"
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: 6,
              height: 34,
              padding: isMobile ? "0 9px" : "0 12px",
              borderRadius: 8,
              border: "1px solid var(--admin-border)",
              background: "#fff",
              color: "var(--admin-ink-2)",
              fontWeight: 600,
              fontSize: 13,
              flexShrink: 0,
              transition: "background .15s, border-color .15s",
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.background = "#f4f5f8";
              e.currentTarget.style.borderColor = "#d0d0d8";
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.background = "#fff";
              e.currentTarget.style.borderColor = "var(--admin-border)";
            }}
          >
            <AdminIcon name="logout" size={16} />
            {!isMobile && "로그아웃"}
          </button>
        </header>

        <main
          style={{ minHeight: "calc(100vh - var(--admin-topbar-h))", minWidth: 0 }}
        >
          {children}
        </main>
      </div>
    </div>
  );
};

export default AdminShell;
