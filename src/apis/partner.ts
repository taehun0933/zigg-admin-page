// 엔터사 파트너 포털 API (가입 = 비로그인, 나머지 = ENTERTAINMENT)
// apiClient baseURL 이 이미 /admin/v0 → 경로에 /admin/v0 붙이지 않는다.
import apiClient from "@/utils/apiClient";
import { getApiBaseUrl } from "@/utils/apiConfig";
import { handleApiError } from "@/utils/apiError";
import { getFileExtension, getImageDimensions } from "@/utils/media";
import { putFileToPresignedUrl } from "@/apis/media";
import { PageResponse } from "@/types/common";
import {
  AuditionUpsert,
  PartnerApplication,
  PartnerApplyRequest,
  PartnerAudition,
  PassApplicant,
  PassFilter,
  PassFinalizeResult,
} from "@/types/partner";

// 관리자용 /admin/v0/contents 는 @AdminOnly → 엔터사는 앱 공용 /api/v0/contents 사용
const appApiBaseUrl = () => getApiBaseUrl().replace(/\/admin\/v0\/?$/, "/api/v0");

/* ===== 가입 (비로그인) ===== */

/** 로고 업로드 → contentId */
export async function uploadPartnerLogo(file: File): Promise<number> {
  try {
    const { width, height } = await getImageDimensions(file);
    const { data } = await apiClient.post<{ contentId: number; url: string }>(
      "/partner/logo-images",
      { extension: getFileExtension(file), width, height }
    );
    await putFileToPresignedUrl(data.url, file);
    return data.contentId;
  } catch (error) {
    throw handleApiError(error);
  }
}

export async function applyPartner(req: PartnerApplyRequest): Promise<PartnerApplication> {
  try {
    const { data } = await apiClient.post<PartnerApplication>("/partner/apply", req);
    return data;
  } catch (error) {
    throw handleApiError(error);
  }
}

/* ===== 엔터사 포털 ===== */

export async function getPartnerMe(): Promise<PartnerApplication> {
  try {
    const { data } = await apiClient.get<PartnerApplication>("/partner/me");
    return data;
  } catch (error) {
    throw handleApiError(error);
  }
}

export async function getPartnerAuditions(): Promise<PartnerAudition[]> {
  try {
    const { data } = await apiClient.get<PartnerAudition[]>("/partner/auditions");
    return data ?? [];
  } catch (error) {
    throw handleApiError(error);
  }
}

export async function getPartnerAudition(id: number): Promise<PartnerAudition> {
  try {
    const { data } = await apiClient.get<PartnerAudition>(`/partner/auditions/${id}`);
    return data;
  } catch (error) {
    throw handleApiError(error);
  }
}

export async function createPartnerAudition(req: AuditionUpsert): Promise<PartnerAudition> {
  try {
    const { data } = await apiClient.post<PartnerAudition>("/partner/auditions", req);
    return data;
  } catch (error) {
    throw handleApiError(error);
  }
}

/** PENDING/REJECTED 만 수정 가능 → 수정하면 PENDING 으로 재심사 */
export async function updatePartnerAudition(id: number, req: AuditionUpsert): Promise<PartnerAudition> {
  try {
    const { data } = await apiClient.put<PartnerAudition>(`/partner/auditions/${id}`, req);
    return data;
  } catch (error) {
    throw handleApiError(error);
  }
}

/** 오디션 썸네일·소개 이미지 업로드 (앱 공용 contents) → { id, url(로컬 미리보기) } */
export async function uploadPartnerAuditionImage(
  file: File,
  purpose: "AUDITION_THUMBNAIL" | "AUDITION_IMAGE"
): Promise<{ id: number; url: string }> {
  try {
    const { width, height } = await getImageDimensions(file);
    const { data } = await apiClient.post<{ contentId: number; url: string }>(
      "/contents/image",
      { extension: getFileExtension(file), width, height },
      { baseURL: appApiBaseUrl(), params: { purpose } }
    );
    await putFileToPresignedUrl(data.url, file);
    return { id: data.contentId, url: URL.createObjectURL(file) };
  } catch (error) {
    throw handleApiError(error);
  }
}

export async function getPartnerApplicants(params: {
  auditionId: number;
  page: number;
  size?: number;
  name?: string;
  desiredPosition?: string;
  filter: PassFilter;
}): Promise<PageResponse<PassApplicant>> {
  try {
    const q: Record<string, string | number | boolean> = { page: params.page, size: params.size ?? 12 };
    if (params.name) q.name = params.name;
    if (params.desiredPosition) q.desiredPosition = params.desiredPosition;
    if (params.filter === "candidate") q.passCandidate = true;
    if (params.filter === "passed") q.passed = true;
    const { data } = await apiClient.get<PageResponse<PassApplicant>>(
      `/partner/auditions/${params.auditionId}/applications`,
      { params: q }
    );
    return data;
  } catch (error) {
    throw handleApiError(error);
  }
}

export async function setPartnerPassCandidate(
  auditionId: number,
  applicationId: number,
  on: boolean
): Promise<PassApplicant> {
  try {
    const url = `/partner/auditions/${auditionId}/applications/${applicationId}/pass-candidate`;
    const { data } = on ? await apiClient.post<PassApplicant>(url) : await apiClient.delete<PassApplicant>(url);
    return data;
  } catch (error) {
    throw handleApiError(error);
  }
}

/** 오디션 마무리(합격 확정) — 되돌릴 수 없음 */
export async function finalizePartnerPass(auditionId: number): Promise<PassFinalizeResult> {
  try {
    const { data } = await apiClient.post<PassFinalizeResult>(`/partner/auditions/${auditionId}/pass/finalize`);
    return data;
  } catch (error) {
    throw handleApiError(error);
  }
}
