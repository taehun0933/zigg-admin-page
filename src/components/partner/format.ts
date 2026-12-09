// 서버 LocalDateTime 은 UTC 벽시계 → "Z" 붙여 파싱 후 KST 로 표시
export function parseUtc(s: string | null | undefined): Date | null {
  if (!s) return null;
  const iso = /[zZ]|[+-]\d{2}:?\d{2}$/.test(s) ? s : `${s}Z`;
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? null : d;
}

export function fmtDateTime(s: string | null | undefined): string {
  const d = parseUtc(s);
  if (!d) return "-";
  const parts = new Intl.DateTimeFormat("ko-KR", {
    timeZone: "Asia/Seoul",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(d);
  const get = (t: Intl.DateTimeFormatPartTypes) => parts.find((p) => p.type === t)?.value ?? "";
  return `${get("year")}.${get("month")}.${get("day")} ${get("hour")}:${get("minute")}`;
}

export function fmtDate(s: string | null | undefined): string {
  return fmtDateTime(s).slice(0, 10);
}

/** 오디션 기간 표시 (yyyy-MM-dd 날짜 문자열) */
export function periodText(a: { startDate: string; endDate: string; isAlwaysOn?: boolean }): string {
  const d = (x: string) => (x ?? "").slice(0, 10).replace(/-/g, ".");
  if (a.isAlwaysOn) return `${d(a.startDate)} ~ 상시 모집`;
  return `${d(a.startDate)} ~ ${d(a.endDate)}`;
}

export const nfmt = (n: number | null | undefined) => (n ?? 0).toLocaleString("ko-KR");
