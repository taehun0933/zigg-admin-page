import { AuditionInfoType } from "@/types/audition";
import apiClient from "@/utils/apiClient";
import { handleApiError } from "@/utils/apiError";
import { AuditionDetailType } from "@/types/audition";
import type { IntroBlock } from "@/types/partner";

export const getAuditions = async () => {
  try {
    const response = await apiClient.get("/auditions");

    return response.data;
  } catch (error) {
    throw handleApiError(error);
  }
};

export const postNewAudition = async (body: {
  title: string;
  company: string;
  qualification: string;
  thumbnailId: number;
  startDate: string;
  endDate: string;
  isAlwaysOn?: boolean;
  themeColor?: string | null;
  introBlocks?: IntroBlock[];
}) => {
  try {
    const response = await apiClient.post("/auditions", body);
    return response.data;
  } catch (error) {
    throw handleApiError(error);
  }
};

export type AuditionFilterType = "all" | "scrap" | "like" | "acceptFeedback" | "passCandidate" | "passed";

export const getAuditionInfo = async (body: {
  auditionId: number;
  pageNum: number;
  filter: AuditionFilterType;
  name?: string;
  desiredPosition?: string;
  size?: number;
}): Promise<AuditionInfoType> => {
  try {
    const params: Record<string, any> = {
      page: body.pageNum,
      size: body.size ?? 10,
    };

    if (body.filter === "scrap") {
      params.scrap = true;
    } else if (body.filter === "like") {
      params.like = true;
    } else if (body.filter === "acceptFeedback") {
      params.acceptFeedback = true;
    } else if (body.filter === "passCandidate") {
      params.passCandidate = true;
    } else if (body.filter === "passed") {
      params.passed = true;
    }

    if (body.name) {
      params.name = body.name;
    }

    if (body.desiredPosition) {
      params.desiredPosition = body.desiredPosition;
    }

    const response = await apiClient.get<AuditionInfoType>(
      `/auditions/${body.auditionId}/applications`,
      {
        params,
      }
    );

    return response.data;
  } catch (error) {
    throw handleApiError(error);
  }
};

export const scrapApplicant = async (body: {
  applicationId: number;
  auditionId: number;
}) => {
  try {
    const response = await apiClient.post(
      `/auditions/${body.auditionId}/applications/${body.applicationId}/scrap`
    );

    return response.status;
  } catch (error) {
    throw handleApiError(error);
  }
};

export const deleteScrapApplicant = async (body: {
  applicationId: number;
  auditionId: number;
}) => {
  try {
    const response = await apiClient.delete(
      `/auditions/${body.auditionId}/applications/${body.applicationId}/scrap`
    );

    return response.status;
  } catch (error) {
    throw handleApiError(error);
  }
};

export const likeApplicant = async (body: {
  applicationId: number;
  auditionId: number;
}) => {
  try {
    const response = await apiClient.post(
      `/auditions/${body.auditionId}/applications/${body.applicationId}/like`
    );

    return response.status;
  } catch (error) {
    throw handleApiError(error);
  }
};

export const deleteLikeApplicant = async (body: {
  applicationId: number;
  auditionId: number;
}) => {
  try {
    const response = await apiClient.delete(
      `/auditions/${body.auditionId}/applications/${body.applicationId}/like`
    );

    return response.status;
  } catch (error) {
    throw handleApiError(error);
  }
};

// 단일 상세
export const getAuditionDetail = async (auditionId: number): Promise<AuditionDetailType> => {
  try {
    const res = await apiClient.get<AuditionDetailType>(`/auditions/${auditionId}`);
    return res.data;
  } catch (error) {
    throw handleApiError(error);
  }
};


export const deleteAudition = async (auditionId: number): Promise<AuditionDetailType> => {
  try {
    const res = await apiClient.delete<AuditionDetailType>(`/auditions/${auditionId}`);
    return res.data;
  } catch(error){
    throw handleApiError(error);
  }
}