// 엔터사 파트너 포털 + 오디션 합격 — 계약: docs/partner-portal-api-contract.md
import { AuditionProfileType } from "@/types/audition";

export type ApprovalStatus = "PENDING" | "APPROVED" | "REJECTED";

export type IntroBlockType =
  | "HEADING"
  | "TEXT"
  | "IMAGE"
  | "GALLERY"
  | "YOUTUBE"
  | "SCHEDULE"
  | "LIST"
  | "HIGHLIGHT"
  | "DIVIDER";

export interface IntroBlockItem {
  label: string;
  value?: string | null;
}

export interface IntroImage {
  id: number;
  url: string;
}

/** 요청은 imageIds, 응답은 imageIds + images(url) */
export interface IntroBlock {
  type: IntroBlockType;
  title?: string | null;
  text?: string | null;
  imageIds?: number[];
  images?: IntroImage[];
  url?: string | null;
  items?: IntroBlockItem[];
  align?: "left" | "center" | null;
}

export const INTRO_MAX_BLOCKS = 40;
export const INTRO_MAX_GALLERY = 10;

export interface AuditionUpsert {
  title: string;
  company?: string;
  qualification?: string | null;
  thumbnailId: number;
  startDate: string; // yyyy-MM-dd
  endDate: string;
  isAlwaysOn?: boolean;
  themeColor?: string | null;
  introBlocks?: IntroBlock[];
}

/** 엔터사/관리자 공용 오디션 응답 (기존 AuditionResponseDto + 신규 필드) */
export interface PartnerAudition {
  id: number;
  title: string;
  company: string;
  qualification: string | null;
  thumbnail: { imageKey: string; onClickUrl?: string | null; id?: number | null } | null;
  /** 계약 밖(선택): 서버가 썸네일 contentId 를 내려주면 수정 시 재업로드 없이 재사용 */
  thumbnailId?: number | null;
  likeCount: number;
  scrapCount: number;
  startDate: string;
  endDate: string;
  applicationCount: number;
  isAlwaysOn: boolean;
  feedbackFinalizedAt: string | null;
  themeColor: string | null;
  introBlocks: IntroBlock[];
  approvalStatus: ApprovalStatus;
  rejectReason: string | null;
  partnerUserId: number | null;
  partnerCompanyName: string | null;
  passFinalizedAt: string | null;
  passCandidateCount: number;
  passedCount: number;
  createdAt: string;
}

/** 지원서 응답 — 합격 관련 필드 추가 */
export type PassApplicant = AuditionProfileType & {
  passCandidate: boolean;
  passedAt: string | null;
  contactHidden: boolean;
};

export interface PartnerApplication {
  id: number;
  userId: number;
  email: string | null;
  companyName: string;
  managerName: string;
  managerPhone: string;
  businessNumber: string | null;
  introduction: string | null;
  logoUrl: string | null;
  status: ApprovalStatus;
  rejectReason: string | null;
  createdAt: string;
}

export interface PartnerApplyRequest {
  email: string;
  password: string;
  passwordConfirm: string;
  companyName: string;
  managerName: string;
  managerPhone: string;
  businessNumber?: string;
  introduction?: string;
  logoImageId?: number;
}

export interface PartnerSummary {
  userId: number;
  companyName: string;
  managerName: string;
  email: string | null;
  logoUrl: string | null;
  status: ApprovalStatus;
  auditionCount: number;
  pendingAuditionCount: number;
  applicantCount: number;
  passedCount: number;
  createdAt: string;
}

export interface PartnerPass {
  applicationId: number;
  applicantUserId: number;
  applicantName: string;
  contactInfo: string | null;
  instagramId: string | null;
  desiredPosition: string | null;
  auditionId: number;
  auditionTitle: string;
  partnerUserId: number | null;
  partnerCompanyName: string | null;
  passedAt: string;
}

export interface PassFinalizeResult {
  passedCount: number;
  notifiedUserCount: number;
  finalizedAt: string;
}

export type PassFilter = "all" | "candidate" | "passed";
