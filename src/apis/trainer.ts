import apiClient from "@/utils/apiClient";
import { handleApiError } from "@/utils/apiError";
import { getApiBaseUrl } from "@/utils/apiConfig";
import { getFileExtension, getImageDimensions } from "@/utils/media";
import axios from "axios";
import { TRAINER_APPLY_TOKEN_KEY } from "@/apis/login";

// 백엔드 trainer 모듈 응답 (TrainerApplicationResponseDto)
export type TrainerApplicationStatus = "PENDING" | "APPROVED" | "REJECTED";

export interface TrainerApplication {
  trainerApplicationId: number;
  userId: number;
  email: string | null;
  status: TrainerApplicationStatus;
  rejectReason: string | null;
  profileImageUrls: string[];
  createAt: string;
}

export interface TrainerApplyRequest {
  email: string;
  password: string;
  passwordConfirm: string;
  profileImageIds: number[];
}

/* ===== 공개(비로그인) — 신청 ===== */

// 프로필 이미지 presigned PUT 발급 + 업로드 → contentId 반환 (0~5장, 선택)
export async function uploadTrainerProfileImage(file: File): Promise<number> {
  try {
    const { width, height } = await getImageDimensions(file);
    const body = { extension: getFileExtension(file), width, height };
    // @Public 엔드포인트라 토큰 없이 호출 (apiClient 는 토큰 있으면만 첨부)
    const { data } = await axios.post<{ contentId: number; url: string }>(
      `${getApiBaseUrl()}/trainer/profile-images`,
      body
    );
    const put = await fetch(data.url, {
      method: "PUT",
      headers: { "Content-Type": file.type || "application/octet-stream" },
      body: file,
    });
    if (!put.ok) throw new Error(`이미지 업로드 실패: ${put.status}`);
    return data.contentId;
  } catch (error) {
    throw handleApiError(error);
  }
}

export async function applyTrainer(
  req: TrainerApplyRequest
): Promise<TrainerApplication> {
  try {
    const { data } = await axios.post<TrainerApplication>(
      `${getApiBaseUrl()}/trainer/apply`,
      req
    );
    return data;
  } catch (error) {
    throw handleApiError(error);
  }
}

/* ===== 소셜 로그인 유저 — 기존 ZIGG 계정으로 강사 전환 신청 ===== */

// /admin/v0 → 서버 루트 (/api/v1 호출용)
const apiRootUrl = () => getApiBaseUrl().replace(/\/admin\/v0\/?$/, "");

// 계정 이메일(accountEmail) — 결과 수신 이메일 기본값. 소셜 계정은 null 일 수 있음
export async function getMyAccountEmail(): Promise<string | null> {
  const token = sessionStorage.getItem(TRAINER_APPLY_TOKEN_KEY);
  if (!token) return null;
  try {
    const { data } = await axios.get<{ accountEmail?: string | null }>(
      `${apiRootUrl()}/api/v1/trainer-applications/me`,
      { headers: { Authorization: token } }
    );
    return data.accountEmail ?? null;
  } catch {
    return null;
  }
}

// contactEmail: 승인·반려 결과를 받을 이메일 (계정에 이메일이 없으면 필수)
export async function applyTrainerAsUser(
  profileImageIds: number[],
  contactEmail: string
): Promise<TrainerApplication> {
  const token = sessionStorage.getItem(TRAINER_APPLY_TOKEN_KEY);
  if (!token) throw new Error("로그인 정보가 만료됐어요. 다시 로그인해주세요.");
  try {
    const { data } = await axios.post<TrainerApplication>(
      `${apiRootUrl()}/api/v1/trainer-applications`,
      { profileImageIds, contactEmail: contactEmail.trim() },
      { headers: { Authorization: token } }
    );
    return data;
  } catch (error) {
    throw handleApiError(error);
  }
}

/* ===== 관리자 — 트레이너 관리 ===== */

export async function getTrainerApplications(
  status?: TrainerApplicationStatus
): Promise<TrainerApplication[]> {
  try {
    const { data } = await apiClient.get<TrainerApplication[]>(
      "/trainer-applications",
      { params: status ? { status } : {} }
    );
    return data;
  } catch (error) {
    throw handleApiError(error);
  }
}

export async function approveTrainerApplication(
  applicationId: number
): Promise<TrainerApplication> {
  try {
    const { data } = await apiClient.post<TrainerApplication>(
      `/trainer-applications/${applicationId}/approve`
    );
    return data;
  } catch (error) {
    throw handleApiError(error);
  }
}

export async function rejectTrainerApplication(
  applicationId: number,
  reason?: string
): Promise<TrainerApplication> {
  try {
    const { data } = await apiClient.post<TrainerApplication>(
      `/trainer-applications/${applicationId}/reject`,
      { reason }
    );
    return data;
  } catch (error) {
    throw handleApiError(error);
  }
}

/* ===== 강사 — 내 정보 ===== */

export interface TrainerProfileImage {
  imageId: number;
  url: string;
}

export interface TrainerProfile {
  userId: number;
  nickname: string | null; // 앱 닉네임 (앱 가입 전이면 null)
  accountEmail: string | null; // 로그인 계정 이메일 (소셜은 null 일 수 있음)
  contactEmail: string | null; // 안내 메일 받을 주소
  intro: string | null;
  profileImages: TrainerProfileImage[]; // 첫 번째가 대표
}

// 안내 이메일(contactEmail)은 여기서 못 바꾼다 — sendTrainerEmailCode → verifyTrainerEmailCode
export interface TrainerProfileUpdateRequest {
  intro: string | null;
  profileImageIds: number[];
}

export const MAX_TRAINER_PROFILE_IMAGES = 5;
export const MAX_TRAINER_INTRO = 2000;

// 사이드바 등에 저장 완료를 알리는 이벤트
export const TRAINER_PROFILE_UPDATED_EVENT = "trainer-profile-updated";

export async function getMyTrainerProfile(): Promise<TrainerProfile> {
  try {
    const { data } = await apiClient.get<TrainerProfile>("/trainer/me");
    return data;
  } catch (error) {
    throw handleApiError(error);
  }
}

export async function updateMyTrainerProfile(req: TrainerProfileUpdateRequest): Promise<TrainerProfile> {
  try {
    const { data } = await apiClient.patch<TrainerProfile>("/trainer/me", req);
    if (typeof window !== "undefined") {
      window.dispatchEvent(new CustomEvent(TRAINER_PROFILE_UPDATED_EVENT, { detail: data }));
    }
    return data;
  } catch (error) {
    throw handleApiError(error);
  }
}

// ---------- 안내 이메일 변경 (인증번호) ----------

export interface TrainerEmailCodeResponse {
  expiresInSeconds: number;
  resendAfterSeconds: number;
}

const notifyProfileUpdated = (data: TrainerProfile) => {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent(TRAINER_PROFILE_UPDATED_EVENT, { detail: data }));
  }
};

/** 새 주소로 6자리 인증번호 발송 (60초에 한 번) */
export async function sendTrainerEmailCode(email: string): Promise<TrainerEmailCodeResponse> {
  try {
    const { data } = await apiClient.post<TrainerEmailCodeResponse>("/trainer/me/email/code", { email });
    return data;
  } catch (error) {
    throw handleApiError(error);
  }
}

/** 같은 주소 + 같은 번호면 안내 이메일 변경 */
export async function verifyTrainerEmailCode(email: string, code: string): Promise<TrainerProfile> {
  try {
    const { data } = await apiClient.post<TrainerProfile>("/trainer/me/email/verify", { email, code });
    notifyProfileUpdated(data);
    return data;
  } catch (error) {
    throw handleApiError(error);
  }
}

/** 로그인 계정 이메일로 되돌리기 */
export async function resetTrainerContactEmail(): Promise<TrainerProfile> {
  try {
    const { data } = await apiClient.delete<TrainerProfile>("/trainer/me/email");
    notifyProfileUpdated(data);
    return data;
  } catch (error) {
    throw handleApiError(error);
  }
}

// ---------- 강사 알림함 ----------

export type TrainerNotificationType =
  | "TRAINER_APPROVED"
  | "LECTURE_APPROVED"
  | "LECTURE_REJECTED"
  | "LECTURE_SUBMISSION";

export interface TrainerNotification {
  id: number;
  type: TrainerNotificationType;
  title: string;
  body: string | null;
  data: Record<string, string>;
  isRead: boolean;
  createdAt: string; // UTC (Z 없음)
}

export async function getTrainerNotifications(page = 0): Promise<TrainerNotification[]> {
  try {
    const { data } = await apiClient.get<TrainerNotification[]>("/trainer/notifications", { params: { page } });
    return data;
  } catch (error) {
    throw handleApiError(error);
  }
}

export async function getTrainerUnreadCount(): Promise<number> {
  try {
    const { data } = await apiClient.get<{ count: number }>("/trainer/notifications/unread-count");
    return data.count ?? 0;
  } catch (error) {
    throw handleApiError(error);
  }
}

export async function markTrainerNotificationRead(id: number): Promise<void> {
  try {
    await apiClient.patch(`/trainer/notifications/${id}/read`);
  } catch (error) {
    throw handleApiError(error);
  }
}

export async function markAllTrainerNotificationsRead(): Promise<void> {
  try {
    await apiClient.patch("/trainer/notifications/read-all");
  } catch (error) {
    throw handleApiError(error);
  }
}

/** 알림을 눌렀을 때 이동할 강사 화면 */
export function trainerNotificationPath(n: TrainerNotification): string {
  const lectureId = n.data.lectureId;
  if (n.type === "LECTURE_SUBMISSION" && lectureId) {
    const submissionId = n.data.submissionId;
    return submissionId
      ? `/my-class/submission?id=${lectureId}&sid=${submissionId}`
      : `/my-class/weeks?id=${lectureId}&tab=SUBMISSIONS`;
  }
  return "/my-class";
}
