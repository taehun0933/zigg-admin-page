import apiClient from "@/utils/apiClient";
import { handleApiError } from "@/utils/apiError";

export interface AdminBroadcastNotificationRequest {
  title: string;
  body: string;
  data?: Record<string, string>;
  /** 첨부 이미지 contentId 목록 (최대 5장) — 백엔드가 CDN URL 로 변환해 data.imageUrls 로 발송 */
  imageIds?: number[];
}

/** 전체 유저 대상 알림(FCM push + 인앱 기록) 발송 */
export const broadcastNotification = async (
  payload: AdminBroadcastNotificationRequest
): Promise<void> => {
  try {
    await apiClient.post("/notifications/broadcast", payload);
  } catch (error) {
    throw handleApiError(error);
  }
};

/**
 * 특정 오디션 알림(AUDITION_REMINDER) 전체 유저에게 발송.
 * title/body 미지정(or 빈 문자열) 시 백엔드가 오디션 정보로 자동 생성.
 */
export const sendAuditionNotification = async (
  auditionId: number,
  payload?: { title?: string; body?: string }
): Promise<void> => {
  try {
    await apiClient.post(
      `/auditions/${auditionId}/notifications`,
      payload ?? {}
    );
  } catch (error) {
    throw handleApiError(error);
  }
};

/**
 * 문의하기 안내(INQUIRY_PROMPT) 전체 유저에게 발송.
 * 클라이언트에서 클릭 시 마이프로필 > 문의하기 화면으로 이동.
 */
export const broadcastInquiryPromptNotification = async (payload: {
  title: string;
  body: string;
}): Promise<void> => {
  try {
    await apiClient.post("/notifications/broadcast/inquiry-prompt", payload);
  } catch (error) {
    throw handleApiError(error);
  }
};

export interface AdminDirectNotificationRequest {
  /** 발송 대상 유저 id 목록 (1개 이상, 최대 500명) */
  userIds: number[];
  title: string;
  body: string;
  /** 첨부 이미지 contentId 목록 (최대 5장) — 백엔드가 CDN URL 로 변환해 data.imageUrls 로 발송 */
  imageIds?: number[];
}

export interface AdminDirectNotificationResponse {
  /** 요청한 userIds 개수 */
  requestedCount: number;
  /** 실제 인앱 알림이 생성된(=발송된) 유저 수 */
  sentCount: number;
  /** 존재하지 않아 제외된 userId 목록 */
  notFoundUserIds: number[];
}

/**
 * 선택한 유저들에게만 알림(FCM push + 인앱 기록) 발송.
 * 동기 처리라 응답으로 실제 발송 결과를 돌려받는다.
 */
export const sendDirectNotification = async (
  payload: AdminDirectNotificationRequest
): Promise<AdminDirectNotificationResponse> => {
  try {
    const res = await apiClient.post<AdminDirectNotificationResponse>(
      "/notifications/direct",
      payload
    );
    return res.data;
  } catch (error) {
    throw handleApiError(error);
  }
};

export type AdminNotificationSendType = "BROADCAST" | "INQUIRY_PROMPT" | "AUDITION" | "DIRECT" | "TRAINER_LECTURE";

/** 관리자 알림 발송 기록 1건 */
export interface AdminNotificationLog {
  id: number;
  sendType: AdminNotificationSendType;
  title: string;
  body: string | null;
  imageUrls: string[];
  /** 개인 발송 대상 userId (전체 발송이면 빈 배열) */
  targetUserIds: number[];
  /** 개인 발송만 값이 있음 */
  requestedCount: number | null;
  sentCount: number | null;
  auditionId: number | null;
  senderUserId: number | null;
  senderName: string | null;
  /** 강사 → 수강생 발송이면 클래스 id / 제목 */
  lectureId?: number | null;
  lectureTitle?: string | null;
  /** UTC LocalDateTime ("Z" 없음) */
  createdAt: string;
}

export interface AdminNotificationLogPage {
  items: AdminNotificationLog[];
  page: number;
  size: number;
  totalCount: number;
  totalPages: number;
}

/** 관리자 알림 발송 기록 (최신순, page 0-base) */
export const getNotificationHistory = async (
  page = 0,
  size = 10,
  sendType?: AdminNotificationSendType
): Promise<AdminNotificationLogPage> => {
  try {
    const res = await apiClient.get<AdminNotificationLogPage>("/notifications/history", {
      params: { page, size, ...(sendType ? { sendType } : {}) },
    });
    return res.data;
  } catch (error) {
    throw handleApiError(error);
  }
};

// ---------- 강사가 받은 알림 전체 (관리자 조회) ----------

export interface AdminTrainerNotification {
  id: number;
  type: "TRAINER_APPROVED" | "LECTURE_APPROVED" | "LECTURE_REJECTED" | "LECTURE_SUBMISSION";
  title: string;
  body: string | null;
  data: Record<string, string>;
  isRead: boolean;
  trainerUserId: number;
  trainerName: string | null;
  /** UTC LocalDateTime ("Z" 없음) */
  createdAt: string;
}

export interface AdminTrainerNotificationPage {
  items: AdminTrainerNotification[];
  page: number;
  size: number;
  totalCount: number;
  totalPages: number;
}

export const getTrainerInboxNotifications = async (
  page = 0,
  size = 10
): Promise<AdminTrainerNotificationPage> => {
  try {
    const res = await apiClient.get<AdminTrainerNotificationPage>("/notifications/trainer-inbox", {
      params: { page, size },
    });
    return res.data;
  } catch (error) {
    throw handleApiError(error);
  }
};
