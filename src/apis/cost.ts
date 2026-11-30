import apiClient from "@/utils/apiClient";
import { handleApiError } from "@/utils/apiError";

/** 한도 도달 시 IAM 차단 정책 자동 적용(AWS 예산 조치) 상태 */
export interface BudgetAutoBlock {
  /** STANDBY=대기, EXECUTION_SUCCESS 등=차단 적용됨 */
  status: string;
  thresholdPercent: number;
  users: string[];
}

/** 비용 알림 설정 (AWS Budgets) */
export interface BudgetAlertSetting {
  /** AWS 에 예산이 있는지. false 면 나머지 값은 비어 있음 */
  configured: boolean;
  budgetName: string;
  limitKrw: number | null;
  limitUsd: number | null;
  stepKrw: number | null;
  /** 메일이 발송되는 금액들 (원, 오름차순) */
  thresholdsKrw: number[];
  emails: string[];
  actualSpendUsd: number | null;
  actualSpendKrw: number | null;
  forecastedSpendUsd: number | null;
  forecastedSpendKrw: number | null;
  /** USD→KRW 환산 환율 (최근 확정 인보이스) */
  exchangeRate: number;
  autoBlock: BudgetAutoBlock | null;
}

export interface BudgetAlertSettingRequest {
  limitKrw: number;
  stepKrw: number;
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
