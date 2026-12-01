import apiClient from "@/utils/apiClient";
import { handleApiError } from "@/utils/apiError";

/** 한도 도달 시 IAM 차단 정책 자동 적용(AWS 예산 조치) 상태 */
export interface BudgetAutoBlock {
  /** STANDBY=대기, EXECUTION_SUCCESS 등=차단 적용됨 */
  status: string;
  thresholdPercent: number;
  users: string[];
}

/** 비용 알림 설정 (AWS Budgets) — 금액은 모두 USD */
export interface BudgetAlertSetting {
  /** AWS 에 예산이 있는지. false 면 나머지 값은 비어 있음 */
  configured: boolean;
  budgetName: string;
  limitUsd: number | null;
  /** 알림 간격 (= 첫 알림 금액) */
  stepUsd: number | null;
  /** 메일이 발송되는 금액들 (오름차순) */
  thresholdsUsd: number[];
  emails: string[];
  actualSpendUsd: number | null;
  forecastedSpendUsd: number | null;
  autoBlock: BudgetAutoBlock | null;
  /** AWS 가 사용액을 마지막으로 집계한 시각 (UTC ISO). 구버전 서버면 없음 */
  spendUpdatedAt?: string | null;
  /** 서버가 AWS 에서 읽어온 시각 (UTC ISO, 하루 1회 캐시) */
  fetchedAt?: string | null;
}

/**
 * 사용액이 어느 기간 금액인지. AWS 예산은 매월 1일 00:00 UTC 에 초기화되고 사용액은 하루 몇 번만 갱신돼서,
 * 월초엔 아직 지난달 금액이 보일 수 있다 → AWS 집계 시각이 속한 달의 1일 ~ 집계일(UTC)로 기간을 표시한다.
 * 집계 시각이 없으면(구버전 서버) 몇 월 금액인지 알 수 없으므로 null — 현재 시각으로 추측하지 않는다.
 */
export function budgetSpendPeriod(s: BudgetAlertSetting | null | undefined) {
  if (!s?.spendUpdatedAt) return null;
  const base = new Date(s.spendUpdatedAt);
  if (Number.isNaN(base.getTime())) return null;
  const y = base.getUTCFullYear();
  const m = base.getUTCMonth();
  const pad = (n: number) => String(n).padStart(2, "0");
  const lastDay = new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
  const now = new Date();
  const isCurrentMonth = now.getUTCFullYear() === y && now.getUTCMonth() === m;
  const kst = (iso?: string | null) => {
    if (!iso) return null;
    const d = new Date(new Date(iso).getTime() + 9 * 3600 * 1000);
    return `${pad(d.getUTCMonth() + 1)}/${pad(d.getUTCDate())} ${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}`;
  };
  return {
    /** 예: "11월" */
    monthLabel: `${m + 1}월`,
    /** 그다음 달 (예: "12월") — 월초 "12월 금액은 집계 후 표시" 안내용 */
    nextMonthLabel: `${((m + 1) % 12) + 1}월`,
    /** 예: "11/01 ~ 11/30" (UTC 날짜, 월 전체 범위) */
    range: `${pad(m + 1)}/01 ~ ${pad(m + 1)}/${pad(lastDay)}`,
    /** 지금 달 금액인지 (false = 월초라 아직 지난달 금액) */
    isCurrentMonth,
    /** AWS 집계 시각 (KST, "12/01 03:00") */
    updatedKst: kst(s.spendUpdatedAt),
  };
}

export interface BudgetAlertSettingRequest {
  limitUsd: number;
  stepUsd: number;
  emails: string[];
}

export const getBudgetSetting = async (): Promise<BudgetAlertSetting> => {
  try {
    const res = await apiClient.get<BudgetAlertSetting>("/cost/budget");
    return res.data;
  } catch (error) {
    throw handleApiError(error);
  }
};

/** 한도·알림 간격·수신 메일을 AWS Budgets 에 반영하고, 반영된 설정을 돌려받는다 */
export const updateBudgetSetting = async (
  payload: BudgetAlertSettingRequest
): Promise<BudgetAlertSetting> => {
  try {
    const res = await apiClient.put<BudgetAlertSetting>("/cost/budget", payload);
    return res.data;
  } catch (error) {
    throw handleApiError(error);
  }
};
