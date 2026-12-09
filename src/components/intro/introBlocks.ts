// 오디션 소개 페이지 블록 — 편집기 상태 모델·템플릿·변환 헬퍼 (엔터사/관리자 공용)
import { INTRO_MAX_GALLERY, IntroBlock, IntroBlockItem, IntroBlockType, IntroImage } from "@/types/partner";

/** 편집기 내부 블록 — 안정 key(재정렬해도 리마운트 X) + 미리보기용 images(url) */
export interface EditorBlock {
  key: string;
  type: IntroBlockType;
  title: string;
  text: string;
  images: IntroImage[];
  url: string;
  items: IntroBlockItem[];
  align: "left" | "center";
}

export interface IntroValue {
  themeColor: string;
  blocks: EditorBlock[];
}

export const DEFAULT_THEME = "#8A38F5";

export const THEME_PRESETS: { color: string; name: string }[] = [
  { color: "#8A38F5", name: "바이올렛" },
  { color: "#5B5CF6", name: "인디고" },
  { color: "#2F8CF0", name: "블루" },
  { color: "#12A594", name: "민트" },
  { color: "#F2416B", name: "로즈" },
  { color: "#FF7A1A", name: "오렌지" },
  { color: "#1A1A1F", name: "블랙" },
];

export const BLOCK_META: Record<IntroBlockType, { label: string; desc: string; glyph: string }> = {
  HEADING: { label: "제목", desc: "섹션 제목", glyph: "H" },
  TEXT: { label: "본문", desc: "여러 줄 설명", glyph: "¶" },
  IMAGE: { label: "이미지", desc: "큰 이미지 1장", glyph: "▣" },
  GALLERY: { label: "갤러리", desc: `최대 ${INTRO_MAX_GALLERY}장 슬라이드`, glyph: "▤" },
  YOUTUBE: { label: "유튜브", desc: "영상 링크", glyph: "▶" },
  SCHEDULE: { label: "일정", desc: "날짜·단계 타임라인", glyph: "◷" },
  LIST: { label: "목록", desc: "자격·혜택 리스트", glyph: "≡" },
  HIGHLIGHT: { label: "강조", desc: "테마 색 강조 박스", glyph: "★" },
  DIVIDER: { label: "구분선", desc: "섹션 나누기", glyph: "—" },
};

export const BLOCK_ORDER: IntroBlockType[] = [
  "HEADING",
  "TEXT",
  "IMAGE",
  "GALLERY",
  "YOUTUBE",
  "SCHEDULE",
  "LIST",
  "HIGHLIGHT",
  "DIVIDER",
];

let seq = 0;
const newKey = () => `b${Date.now().toString(36)}${(seq++).toString(36)}`;

export function newBlock(type: IntroBlockType, init: Partial<Omit<EditorBlock, "key" | "type">> = {}): EditorBlock {
  const defaults: Partial<EditorBlock> =
    type === "SCHEDULE"
      ? { items: [{ label: "", value: "" }] }
      : type === "LIST"
      ? { items: [{ label: "" }] }
      : {};
  return {
    key: newKey(),
    type,
    title: "",
    text: "",
    images: [],
    url: "",
    items: [],
    align: "left",
    ...defaults,
    ...init,
  };
}

/** 서버 응답 블록 → 편집기 블록 */
export function fromIntroBlocks(blocks: IntroBlock[] | null | undefined): EditorBlock[] {
  return (blocks ?? []).map((b) =>
    newBlock(b.type, {
      title: b.title ?? "",
      text: b.text ?? "",
      images:
        b.images && b.images.length > 0
          ? b.images
          : (b.imageIds ?? []).map((id) => ({ id, url: "" })),
      url: b.url ?? "",
      items: (b.items ?? []).map((it) => ({ label: it.label ?? "", value: it.value ?? "" })),
      align: b.align === "center" ? "center" : "left",
    })
  );
}

/** 편집기 블록 → 요청 블록 (빈 줄·빈 이미지 블록 정리) */
export function toIntroBlocks(blocks: EditorBlock[]): IntroBlock[] {
  const out: IntroBlock[] = [];
  for (const b of blocks) {
    const title = b.title.trim() || null;
    const text = b.text.trim() ? b.text : null;
    switch (b.type) {
      case "HEADING":
        if (title) out.push({ type: b.type, title, align: b.align });
        break;
      case "TEXT":
      case "HIGHLIGHT":
        if (text || title) out.push({ type: b.type, title, text, align: b.align });
        break;
      case "IMAGE":
      case "GALLERY": {
        const ids = b.images.map((i) => i.id).slice(0, b.type === "IMAGE" ? 1 : INTRO_MAX_GALLERY);
        if (ids.length > 0) out.push({ type: b.type, title, text, imageIds: ids });
        break;
      }
      case "YOUTUBE":
        if (b.url.trim()) out.push({ type: b.type, title, url: b.url.trim() });
        break;
      case "SCHEDULE":
      case "LIST": {
        const items = b.items
          .filter((it) => it.label.trim())
          .map((it) => ({ label: it.label.trim(), value: (it.value ?? "").trim() || null }));
        if (items.length > 0) out.push({ type: b.type, title, items });
        break;
      }
      case "DIVIDER":
        out.push({ type: b.type });
        break;
    }
  }
  return out;
}

export function isHexColor(v: string): boolean {
  return /^#[0-9a-fA-F]{6}$/.test(v);
}

/** 유튜브 링크 → 영상 ID (watch?v=, youtu.be/, shorts/, embed/) */
export function youtubeIdOf(url: string): string | null {
  const u = url.trim();
  if (!u) return null;
  const m =
    u.match(/[?&]v=([\w-]{11})/) ||
    u.match(/youtu\.be\/([\w-]{11})/) ||
    u.match(/youtube\.com\/(?:shorts|embed|live)\/([\w-]{11})/);
  return m ? m[1] : null;
}

/** #RRGGBB + 알파 → rgba() */
export function hexA(hex: string, alpha: number): string {
  const h = isHexColor(hex) ? hex : DEFAULT_THEME;
  const r = parseInt(h.slice(1, 3), 16);
  const g = parseInt(h.slice(3, 5), 16);
  const b = parseInt(h.slice(5, 7), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

/* ===== 프리셋 템플릿 ===== */

export interface IntroTemplate {
  id: string;
  name: string;
  desc: string;
  themeColor: string;
  build: (company: string) => EditorBlock[];
}

export const INTRO_TEMPLATES: IntroTemplate[] = [
  {
    id: "kpop",
    name: "K-POP 신인 개발팀",
    desc: "보이·걸그룹 연습생 공개 모집",
    themeColor: "#8A38F5",
    build: (company) => [
      newBlock("HIGHLIGHT", {
        title: `${company || "우리 회사"} 신인 개발팀 공개 오디션`,
        text: "무대 위에서 빛날 다음 주인공을 찾습니다.\n경력·소속 무관, 가능성만 있다면 누구나 지원하세요.",
        align: "center",
      }),
      newBlock("IMAGE", { text: "" }),
      newBlock("HEADING", { title: "모집 분야" }),
      newBlock("LIST", {
        items: [{ label: "보컬" }, { label: "댄스" }, { label: "랩" }, { label: "비주얼" }],
      }),
      newBlock("HEADING", { title: "지원 자격" }),
      newBlock("LIST", {
        items: [{ label: "2006년 ~ 2012년생 남녀" }, { label: "타 기획사와 계약 관계가 없는 분" }],
      }),
      newBlock("DIVIDER"),
      newBlock("HEADING", { title: "전형 일정" }),
      newBlock("SCHEDULE", {
        items: [
          { label: "1차", value: "ZIGG 앱 영상 서류 심사" },
          { label: "2차", value: "대면 오디션 (개별 연락)" },
          { label: "최종", value: "합격자 개별 연락 · 연습생 계약" },
        ],
      }),
      newBlock("TEXT", { text: "합격자에게는 ZIGG 앱 알림으로 결과를 알려드려요." }),
    ],
  },
  {
    id: "dance",
    name: "댄서 크루 모집",
    desc: "퍼포먼스·백업 댄서 크루",
    themeColor: "#F2416B",
    build: (company) => [
      newBlock("HEADING", { title: `${company || "우리"} 댄스 크루 멤버 모집`, align: "center" }),
      newBlock("TEXT", {
        text: "아티스트 투어·뮤직비디오·방송 무대를 함께할 댄서를 찾습니다.",
        align: "center",
      }),
      newBlock("GALLERY"),
      newBlock("YOUTUBE", { title: "크루 퍼포먼스 영상" }),
      newBlock("HEADING", { title: "이런 분을 찾아요" }),
      newBlock("LIST", {
        items: [
          { label: "힙합·코레오·걸리쉬 등 장르 무관" },
          { label: "단체 안무 경험이 있는 분 우대" },
          { label: "주 3회 이상 연습 참여 가능" },
        ],
      }),
      newBlock("HIGHLIGHT", { title: "지원 TIP", text: "1분 이내 프리스타일 영상 + 안무 커버 영상을 함께 올려주세요." }),
    ],
  },
  {
    id: "vocal",
    name: "보컬 트레이니",
    desc: "보컬 연습생·싱어 발굴",
    themeColor: "#2F8CF0",
    build: (company) => [
      newBlock("IMAGE"),
      newBlock("HEADING", { title: "보컬 트레이니 상시 모집" }),
      newBlock("TEXT", {
        text: `${company || "우리 회사"}와 함께 목소리로 이야기할 트레이니를 찾습니다.\n장르 제한 없이 자신 있는 곡으로 지원해 주세요.`,
      }),
      newBlock("HEADING", { title: "트레이니 혜택" }),
      newBlock("LIST", {
        items: [{ label: "전문 보컬 디렉터 1:1 레슨" }, { label: "녹음실·연습실 무상 지원" }, { label: "정기 월말 평가" }],
      }),
      newBlock("DIVIDER"),
      newBlock("SCHEDULE", {
        title: "진행 순서",
        items: [
          { label: "STEP 1", value: "앱으로 보컬 영상 지원" },
          { label: "STEP 2", value: "실무진 심사" },
          { label: "STEP 3", value: "합격 연락" },
        ],
      }),
    ],
  },
  {
    id: "blank",
    name: "빈 페이지",
    desc: "처음부터 자유롭게",
    themeColor: DEFAULT_THEME,
    build: () => [newBlock("HEADING"), newBlock("TEXT")],
  },
];
