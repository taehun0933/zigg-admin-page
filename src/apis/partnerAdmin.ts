// ZIGG 관리자 — 엔터사 가입·오디션 심사·모니터링 + 일반 오디션 합격 확정 (@AdminOnly)
// apiClient baseURL 이 이미 /admin/v0 → 경로에 /admin/v0 붙이지 않는다.
import apiClient from "@/utils/apiClient";
import { handleApiError } from "@/utils/apiError";
import { getImageDimensions, getFileExtension } from "@/utils/media";
import { putFileToPresignedUrl } from "@/apis/media";
import {
  ApprovalStatus,
  PartnerApplication,
  PartnerAudition,
  PartnerPass,
  PartnerSummary,
  PassApplicant,
  PassFinalizeResult,
} from "@/types/partner";

/* ===== 엔터사 가입 신청 ===== */

export async function getPartnerApplications(status?: ApprovalStatus): Promise<PartnerApplication[]> {
  try {
    const { data } = await apiClient.get<PartnerApplication[]>("/partner-applications", {
      params: status ? { status } : undefined,
    });
    return data ?? [];
  } catch (error) {
    throw handleApiError(error);
  }
}

export async function approvePartnerApplication(id: number): Promise<PartnerApplication> {
  try {
    const { data } = await apiClient.post<PartnerApplication>(`/partner-applications/${id}/approve`);
    return data;
  } catch (error) {
    throw handleApiError(error);
  }
}

export async function rejectPartnerApplication(id: number, reason?: string): Promise<PartnerApplication> {
  try {
    const { data } = await apiClient.post<PartnerApplication>(`/partner-applications/${id}/reject`, {
      reason: reason || undefined,
    });
    return data;
  } catch (error) {
    throw handleApiError(error);
  }
}

/* ===== 엔터사 오디션 심사 ===== */

export async function getPartnerAuditionsForReview(status?: ApprovalStatus): Promise<PartnerAudition[]> {
  try {
    const { data } = await apiClient.get<PartnerAudition[]>("/partner-auditions", {
      params: status ? { status } : undefined,
    });
    return data ?? [];
  } catch (error) {
    throw handleApiError(error);
  }
}

export async function approvePartnerAudition(id: number): Promise<PartnerAudition> {
  try {
    const { data } = await apiClient.post<PartnerAudition>(`/partner-auditions/${id}/approve`);
    return data;
  } catch (error) {
    throw handleApiError(error);
  }
}

export async function rejectPartnerAudition(id: number, reason?: string): Promise<PartnerAudition> {
  try {
    const { data } = await apiClient.post<PartnerAudition>(`/partner-auditions/${id}/reject`, {
      reason: reason || undefined,
    });
    return data;
  } catch (error) {
    throw handleApiError(error);
  }
}

/* ===== 모니터링 ===== */

export async function getPartners(): Promise<PartnerSummary[]> {
  try {
    const { data } = await apiClient.get<PartnerSummary[]>("/partners");
    return data ?? [];
  } catch (error) {
    throw handleApiError(error);
  }
}

/** partnerUserId 생략 시 ZIGG 오디션 합격자까지 전부 */
export async function getPartnerPasses(partnerUserId?: number): Promise<PartnerPass[]> {
  try {
    const { data } = await apiClient.get<PartnerPass[]>("/partner-passes", {
      params: partnerUserId != null ? { partnerUserId } : undefined,
    });
    return data ?? [];
  } catch (error) {
    throw handleApiError(error);
  }
}

/* ===== 일반(ZIGG) 오디션 합격 ===== */

export async function setAdminPassCandidate(
  auditionId: number,
  applicationId: number,
  on: boolean
): Promise<PassApplicant> {
  try {
    const url = `/auditions/${auditionId}/applications/${applicationId}/pass-candidate`;
    const { data } = on ? await apiClient.post<PassApplicant>(url) : await apiClient.delete<PassApplicant>(url);
    return data;
  } catch (error) {
    throw handleApiError(error);
  }
}

export async function finalizeAdminAuditionPass(auditionId: number): Promise<PassFinalizeResult> {
  try {
    const { data } = await apiClient.post<PassFinalizeResult>(`/auditions/${auditionId}/pass/finalize`);
    return data;
  } catch (error) {
    throw handleApiError(error);
  }
}

/** 관리자 오디션 소개 이미지 업로드 (관리자 contents) → { id, url(로컬 미리보기) } */
export async function uploadAdminAuditionImage(
  file: File,
  purpose: "AUDITION_THUMBNAIL" | "AUDITION_IMAGE"
): Promise<{ id: number; url: string }> {
  try {
    const { width, height } = await getImageDimensions(file);
    const { data } = await apiClient.post<{ contentId: number; url: string }>(
      "/contents/image",
      { extension: getFileExtension(file), width, height },
      { params: { purpose } }
    );
    await putFileToPresignedUrl(data.url, file);
    return { id: data.contentId, url: URL.createObjectURL(file) };
  } catch (error) {
    throw handleApiError(error);
  }
}
