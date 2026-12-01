import apiClient from "@/utils/apiClient";
import { handleApiError } from "@/utils/apiError";

export interface PlatformStats {
  statDate: string;
  totalUsers: number;
  totalAuditions: number;
  totalApplications: number;
  countryBreakdown: Record<string, number> | null;
}

export async function fetchStatsOverview(): Promise<PlatformStats | null> {
  try {
    const res = await apiClient.get<PlatformStats>("/stats/overview");
    if (!res.data || typeof res.data !== "object") return null;
    return res.data;
  } catch (e) {
    handleApiError(e);
    return null;
  }
}

export async function fetchStatsTimeseries(
  from: string,
  to: string,
): Promise<PlatformStats[]> {
  try {
    const res = await apiClient.get<PlatformStats[]>(
      "/stats/timeseries",
      { params: { from, to } },
    );
    return res.data ?? [];
  } catch (e) {
    handleApiError(e);
    return [];
  }
}

/** 오늘(KST) 지표 — GET /stats/today */
export interface TodayStats {
  date: string;
  newUsers: number;
  activeUsers: number;
  reels: number;
  challengeReels: number;
  reelViews: number;
  reelViewers: number;
  posts: number;
  comments: number;
  applications: number;
  chatMessages: number;
  paidPurchases: number;
  revenueUsd: number;
  unpricedPurchases: number;
  ongoingAuditions: number;
  ongoingChallenges: number;
}

export interface DailyRevenue {
  date: string;
  purchases: number;
  revenueUsd: number;
  unpricedPurchases: number;
  iosPurchases: number;
  androidPurchases: number;
  unknownPlatformPurchases: number;
}

export interface MonthlyRevenue {
  month: string; // yyyy-MM
  purchases: number;
  revenueUsd: number;
  unpricedPurchases: number;
}

/** 실패 시 null (대시보드 카드는 "—" 표시) */
export async function fetchTodayStats(): Promise<TodayStats | null> {
  try {
    const res = await apiClient.get<TodayStats>("/stats/today");
    if (!res.data || typeof res.data !== "object") return null;
    return res.data;
  } catch (e) {
    handleApiError(e);
    return null;
  }
}

/** 구간 지표 — GET /stats/range (KST 날짜, 양끝 포함, 최대 366일) */
export interface RangeStats {
  from: string;
  to: string;
  days: number;
  newUsers: number;
  activeUsers: number;
  reels: number;
  challengeReels: number;
  reelViews: number;
  reelViewers: number;
  posts: number;
  comments: number;
  applications: number;
  chatMessages: number;
  paidPurchases: number;
  revenueUsd: number;
  unpricedPurchases: number;
  iosPurchases: number;
  androidPurchases: number;
}

/** 실패 시 null */
export async function fetchRangeStats(from: string, to: string): Promise<RangeStats | null> {
  try {
    const res = await apiClient.get<RangeStats>("/stats/range", { params: { from, to } });
    if (!res.data || typeof res.data !== "object") return null;
    return res.data;
  } catch (e) {
    handleApiError(e);
    return null;
  }
}

/** from/to: yyyy-MM-dd (생략 시 서버 기본 = KST 오늘까지 최근 30일). 실패 시 null */
export async function fetchDailyRevenue(from?: string, to?: string): Promise<DailyRevenue[] | null> {
  try {
    const res = await apiClient.get<DailyRevenue[]>("/stats/revenue/daily", {
      params: { from, to },
    });
    return Array.isArray(res.data) ? res.data : null;
  } catch (e) {
    handleApiError(e);
    return null;
  }
}

/** months: 1~36. 실패 시 null */
export async function fetchMonthlyRevenue(months = 12): Promise<MonthlyRevenue[] | null> {
  try {
    const res = await apiClient.get<MonthlyRevenue[]>("/stats/revenue/monthly", {
      params: { months },
    });
    return Array.isArray(res.data) ? res.data : null;
  } catch (e) {
    handleApiError(e);
    return null;
  }
}
