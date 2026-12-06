import { handleApiError } from "@/utils/apiError";
import { getApiBaseUrl } from "@/utils/apiConfig";
import axios from "axios";
import { isRoleAllowedOnSite, roleDeniedMessage } from "@/utils/siteHost";

// JWT payload 의 auth 클레임 (ADMIN / TRAINER)
const getRoleFromToken = (token: string): string => {
  try {
    const payload = token.replace(/^Bearer\s+/i, "").split(".")[1];
    const json = atob(payload.replace(/-/g, "+").replace(/_/g, "/"));
    return JSON.parse(json).auth ?? "";
  } catch {
    return "";
  }
};

export const authService = {
  register: async (email: string, password: string) => {
    try {
      const response = await axios.post(`${getApiBaseUrl()}/register`, {
        email,
        password,
      });
      return response.data;
    } catch (error) {
      throw handleApiError(error);
    }
  },

  login: async (email: string, password: string) => {
    try {
      const response = await axios.post(`${getApiBaseUrl()}/login`, {
        email,
        password,
      });

      const tokenValue = response.headers["authorization"];
      if (!tokenValue) {
        throw new Error("로그인 응답에 토큰이 없습니다.");
      }

      const role = getRoleFromToken(tokenValue);
      if (!isRoleAllowedOnSite(role)) {
        // 이 도메인에서 허용되지 않는 role 이면 토큰을 저장하지 않는다 (cms=ADMIN, teacher=TRAINER)
        throw { status: 403, message: roleDeniedMessage() };
      }
      localStorage.setItem("token", tokenValue);
      localStorage.setItem("role", role);
    } catch (error) {
      if ((error as { status?: number })?.status === 403 && !(error as { response?: unknown }).response) {
        throw error;
      }
      throw handleApiError(error);
    }
  },

  // 카카오·애플·구글 로그인. TRAINER 만 바로 로그인 처리(ADMIN 은 토큰 버림),
  // 아직 강사가 아니면 토큰을 sessionStorage 에만 두고(관리자 화면 진입 차단) 전환 신청에 사용한다.
  oauthLogin: async (
    payload:
      | { platform: "KAKAO"; code: string; redirectUri: string }
      | { platform: "APPLE"; idToken: string }
      | { platform: "GOOGLE"; idToken: string }
  ): Promise<OAuthLoginResult> => {
    try {
      const response = await axios.post<OAuthLoginResult>(
        `${getApiBaseUrl()}/trainer/oauth/login`,
        payload
      );
      const result = response.data;
      if (result.signupRequired) {
        // ZIGG 계정이 없는 소셜 계정 → 토큰 없이 가입 토큰만 받는다. 강사 가입(oauthSignup)으로 이어감
        sessionStorage.removeItem(TRAINER_APPLY_TOKEN_KEY);
        if (result.signupToken) sessionStorage.setItem(TRAINER_SIGNUP_TOKEN_KEY, result.signupToken);
        return result;
      }
      return storeOAuthResult(result, response.headers["authorization"]);
    } catch (error) {
      throw handleApiError(error);
    }
  },

  // 강사 웹 가입 — 앱 계정이 없을 때 ZIGG 계정을 만든다(닉네임·국가는 나중에 앱 가입 때).
  // 가입 후엔 로그인과 같게 처리 → 아직 강사가 아니므로 전환 신청 토큰으로 보관된다.
  oauthSignup: async (name: string): Promise<OAuthLoginResult> => {
    const signupToken = sessionStorage.getItem(TRAINER_SIGNUP_TOKEN_KEY);
    if (!signupToken) {
      throw new Error("가입 정보가 만료됐어요. 다시 로그인해 주세요.");
    }
    try {
      const response = await axios.post<OAuthLoginResult>(`${getApiBaseUrl()}/trainer/oauth/signup`, {
        signupToken,
        name,
      });
      sessionStorage.removeItem(TRAINER_SIGNUP_TOKEN_KEY);
      return storeOAuthResult(response.data, response.headers["authorization"]);
    } catch (error) {
      throw handleApiError(error);
    }
  },
};

/** 소셜 로그인·가입 결과 토큰 보관 — TRAINER 만 로그인, 강사 아니면 전환 신청용으로 sessionStorage */
function storeOAuthResult(result: OAuthLoginResult, tokenValue: string | undefined): OAuthLoginResult {
  if (!tokenValue) {
    throw new Error("로그인 응답에 토큰이 없습니다.");
  }
  if (result.role === "TRAINER") {
    // 소셜 로그인은 강사 권한만 통과 (관리자는 이메일 로그인 전용)
    localStorage.setItem("token", tokenValue);
    localStorage.setItem("role", result.role);
    sessionStorage.removeItem(TRAINER_APPLY_TOKEN_KEY);
  } else if (result.role === "ADMIN") {
    sessionStorage.removeItem(TRAINER_APPLY_TOKEN_KEY);
  } else {
    sessionStorage.setItem(TRAINER_APPLY_TOKEN_KEY, tokenValue);
  }
  return result;
}

// 소셜 로그인했지만 아직 강사가 아닌 유저의 토큰 (전환 신청 전용)
export const TRAINER_APPLY_TOKEN_KEY = "trainerApplyToken";
// ZIGG 계정이 없는 소셜 계정의 강사 가입 토큰 (30분, 가입 1회용)
export const TRAINER_SIGNUP_TOKEN_KEY = "trainerSignupToken";

export interface OAuthLoginResult {
  /** signupRequired=true 면 null */
  role: "USER" | "ADMIN" | "TRAINER" | "GUEST" | null;
  trainerStatus: "PENDING" | "APPROVED" | "REJECTED" | null;
  rejectReason: string | null;
  /** ZIGG 계정이 없음 → 강사 가입으로 이어간다 (구버전 서버는 필드 없음) */
  signupRequired?: boolean;
  signupToken?: string | null;
}

