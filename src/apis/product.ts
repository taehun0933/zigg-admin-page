import apiClient from "@/utils/apiClient";
import { handleApiError } from "@/utils/apiError";
import type { TicketType } from "@/apis/ticket";

/** 티켓 상품 (대시보드 추정 매출 계산용 USD 가격 포함) */
export interface TicketProduct {
  id: number;
  name: string;
  storeId: string;
  amount: number;
  ticketType: TicketType;
  priceUsd: number | null;
}

/** GET /products — 실패 시 null */
export async function fetchProducts(): Promise<TicketProduct[] | null> {
  try {
    const res = await apiClient.get<TicketProduct[]>("/products");
    return Array.isArray(res.data) ? res.data : null;
  } catch (e) {
    handleApiError(e);
    return null;
  }
}

/** PUT /products/{id}/price — 실패 시 서버 메시지로 throw */
export async function updateProductPrice(id: number, priceUsd: number | null): Promise<TicketProduct> {
  try {
    const res = await apiClient.put<TicketProduct>(`/products/${id}/price`, { priceUsd });
    return res.data;
  } catch (e) {
    throw new Error(handleApiError(e).message);
  }
}
