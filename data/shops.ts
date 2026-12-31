import type { Links } from "@/data/projects";

/**
 * 상가 건물의 정본. 어느 층에 어떤 간판을 거는지는 여기서만 정한다.
 * 프로젝트의 내용(기간, 설명, 링크)은 data/projects.ts 에 있고 id 로 잇는다.
 */

export type FloorNo = 1 | 2 | 3 | 4;

export type SignFont =
  | "roof" // Black Han Sans
  | "sign" // Do Hyeon
  | "jua"
  | "yeon"
  | "bagel"
  | "gugi"
  | "song"
  | "kirang";

/** 간판의 생김새. 크기가 곧 중요도다. */
export interface SignLook {
  bg: string;
  fg: string;
  font: SignFont;
  /** 데스크톱에서 이름의 글자 크기(px). 휴대폰에서는 비례해 줄어든다. */
  size: number;
  /** 한 줄에서 차지하는 비율. 적지 않으면 1 */
  grow?: number;
  /** 휴대폰에서 한 줄을 다 쓴다 */
  wide?: boolean;
  /** 밤에 번지는 빛. 적지 않으면 바탕색 */
  glow?: string;
}

interface ShopBase {
  /** data/projects.ts 의 id */
  id: string;
  floor: FloorNo;
  /** 간판에 적는 이름 */
  name: string;
  /** 이름 아래 한 줄 */
  tagline: string;
  /** 안내문. 적지 않으면 프로젝트의 짧은 설명 */
  note?: string;
  /** 안내문의 "무엇으로" */
  made?: string;
  /** 안내문의 바깥 링크. 실제로 열리는 것만 적는다 */
  go?: { to: keyof Links; label: string };
}

/** front: 진열창이 딸린 1층 가게, sign: 간판 */
export interface SignShop extends ShopBase {
  kind: "front" | "sign";
  look: SignLook;
  /** 꺼 두었다. '임대'가 붙는다 */
  isOff?: boolean;
}

/** 창에 붙인 시트지 글자 */
export interface WindowShop extends ShopBase {
  kind: "window";
  size: "big" | "small";
  /** 밤에 불이 켜지는 창 */
  isLit?: boolean;
}

export type Shop = SignShop | WindowShop;

export const FLOORS: { no: FloorNo; title: string }[] = [
  { no: 4, title: "4층, 프리랜서로 만든 것과 꺼 둔 것" },
  { no: 3, title: "3층, 회사에서 만든 것" },
  { no: 2, title: "2층, 공개 도구와 개인 앱" },
  { no: 1, title: "1층, 대표작" },
];

const OFF: SignLook = { bg: "#8f9396", fg: "#1f2427", font: "sign", size: 30 };

export const shops: Shop[] = [
  // 1층
  {
    id: "cookting",
    floor: 1,
    kind: "front",
    name: "쿡팅",
    tagline: "질문 세 개면 장보기부터 첫 요리까지",
    note: "질문 세 개에 답하면 장볼 재료와 예상 가격, 그걸로 만들 요리까지 골라 준다. 산 것은 바로 냉장고에 들어간다.",
    made: "Next.js, NestJS, Flutter",
    go: { to: "live", label: "쿡팅 열기" },
    look: { bg: "#e4002b", fg: "#ffffff", font: "roof", size: 78 },
  },
  {
    id: "model-lab",
    floor: 1,
    kind: "front",
    name: "모델 시험실",
    tagline: "AI가 지은 집, 걸어서 구경",
    note: "평면도 한 장을 주고 AI에게 집을 짓게 한 뒤 걸어서 확인한다. Opus 5.6과 5.5는 비겼다.",
    made: "three.js, 채점 스크립트",
    go: { to: "live", label: "지은 집 걸어 보기" },
    look: { bg: "#ffe14a", fg: "#0a3a8c", font: "sign", size: 52 },
  },
  {
    id: "last-boss",
    floor: 1,
    kind: "front",
    name: "LAST BOSS",
    tagline: "들키지 않게 져 주는 오락",
    note: "용사에게 들키지 않게 져 줘야 하는 최종 보스 액션. Steam용 Unity 판을 만드는 중.",
    made: "Unity",
    look: { bg: "#3a1457", fg: "#ffd23e", font: "kirang", size: 56 },
  },

  // 2층 간판
  {
    id: "note-takeback",
    floor: 2,
    kind: "sign",
    name: "note-takeback",
    tagline: "AI가 고친 노트, 한 건만 무르기",
    note: "AI가 통째로 다시 쓴 노트에서 바뀐 것을 한 건씩 보고, 하나만 무른다. 그 사이 내가 고친 글은 그대로 남는다.",
    made: "TypeScript, React",
    go: { to: "live", label: "직접 무르기" },
    look: {
      bg: "#c93b0b",
      fg: "#ffffff",
      font: "jua",
      size: 44,
      grow: 1.35,
      wide: true,
    },
  },
  {
    id: "false-green",
    floor: 2,
    kind: "sign",
    name: "false-green",
    tagline: "다 됐다는 거짓말 막아 드립니다",
    note: "시험이 돌지도 않은 코드를 두고 다 됐다고 말하는 AI를 막는다. 거짓 완료가 세 번 중 세 번에서 0번이 됐다.",
    made: "Claude Code 훅",
    go: { to: "github", label: "GitHub에서 보기" },
    look: {
      bg: "#00843d",
      fg: "#ffffff",
      font: "bagel",
      size: 40,
      grow: 1.25,
      wide: true,
    },
  },
  {
    id: "couple-planner",
    floor: 2,
    kind: "sign",
    name: "커플 플래너",
    tagline: "일정과 기념일 공유",
    go: { to: "live", label: "커플 플래너 열기" },
    look: {
      bg: "#ff7fa8",
      fg: "#5c0a26",
      font: "yeon",
      size: 44,
      wide: true,
    },
  },

  // 2층 큰 창
  {
    id: "time-letter",
    floor: 2,
    kind: "window",
    size: "big",
    isLit: true,
    name: "시간의 편지",
    tagline: "미래의 나에게 쓰는 일기",
    go: { to: "live", label: "편지 쓰러 가기" },
  },
  {
    id: "dev-utils-hub",
    floor: 2,
    kind: "window",
    size: "big",
    name: "Dev Utils Hub",
    tagline: "개발자 도구 모음",
    go: { to: "live", label: "도구 열기" },
  },
  {
    id: "wecanner",
    floor: 2,
    kind: "window",
    size: "big",
    isLit: true,
    name: "Wecanner",
    tagline: "주간 할 일 위젯",
  },
  {
    id: "jellmodoro",
    floor: 2,
    kind: "window",
    size: "big",
    name: "Jellmodoro",
    tagline: "포모도로 타이머",
  },
  {
    id: "jellhub",
    floor: 2,
    kind: "window",
    size: "big",
    name: "JellHub",
    tagline: "집 서버 관제",
    go: { to: "live", label: "JellHub 열기" },
  },
  {
    id: "jell-portfolio-3d",
    floor: 2,
    kind: "window",
    size: "big",
    isLit: true,
    name: "Jell World",
    tagline: "걸어 다니는 3D 포트폴리오",
    go: { to: "live", label: "3D로 걸어 다니기" },
  },
  {
    id: "sober-streak",
    floor: 2,
    kind: "window",
    size: "big",
    name: "금주 스트릭",
    tagline: "한 번 눌러 기록",
    go: { to: "live", label: "금주 스트릭 열기" },
  },
  {
    id: "noir-witness",
    floor: 2,
    kind: "window",
    size: "big",
    isLit: true,
    name: "noir-witness",
    tagline: "거짓말하는 목격자 추리",
    go: { to: "live", label: "목격자 심문하기" },
  },

  // 2층 작은 창
  {
    id: "jell-arcade",
    floor: 2,
    kind: "window",
    size: "small",
    name: "Jell Arcade",
    tagline: "브라우저 게임 모음",
    go: { to: "live", label: "게임 하러 가기" },
  },
  {
    id: "ai-pulse",
    floor: 2,
    kind: "window",
    size: "small",
    isLit: true,
    name: "ai-pulse",
    tagline: "매일 묶는 AI 뉴스",
    go: { to: "live", label: "오늘 뉴스 보기" },
  },
  {
    id: "wind-down",
    floor: 2,
    kind: "window",
    size: "small",
    name: "wind-down",
    tagline: "멍때림과 호흡 안내",
    go: { to: "live", label: "멍때리러 가기" },
  },
  {
    id: "jell-short",
    floor: 2,
    kind: "window",
    size: "small",
    isLit: true,
    name: "jell-short",
    tagline: "짧은 주소",
    go: { to: "live", label: "jell-short 열기" },
  },
  {
    id: "hanwha-score",
    floor: 2,
    kind: "window",
    size: "small",
    name: "한화 스코어",
    tagline: "크롬 뱃지 야구 점수",
    go: { to: "github", label: "GitHub에서 보기" },
  },
  {
    id: "namu-arca-linker",
    floor: 2,
    kind: "window",
    size: "small",
    isLit: true,
    name: "나무위키 링커",
    tagline: "실검 옆 링크 확장",
    go: { to: "chromeWebStore", label: "크롬 웹 스토어에서 보기" },
  },
  {
    id: "jellscan",
    floor: 2,
    kind: "window",
    size: "small",
    name: "JellScan",
    tagline: "3D 스캔 앱",
  },
  {
    id: "chzzk-obs",
    floor: 2,
    kind: "window",
    size: "small",
    isLit: true,
    name: "Chzzk OBS",
    tagline: "치지직 방송 연동",
  },
  {
    id: "cert-sync-manager",
    floor: 2,
    kind: "window",
    size: "small",
    name: "Cert Sync",
    tagline: "인증서 자동 동기화",
  },
  {
    id: "jell-utils",
    floor: 2,
    kind: "window",
    size: "small",
    isLit: true,
    name: "jell-utils",
    tagline: "JS 함수 모음",
    go: { to: "npm", label: "npm에서 보기" },
  },

  // 3층
  {
    id: "finiroom",
    floor: 3,
    kind: "sign",
    name: "finiroom",
    tagline: "아이폰으로 방을 스캔해 도면까지",
    note: "아이폰의 LiDAR 센서로 방을 스캔해 도면과 3D 모델로 바꾸고, 가구를 놓아 보는 앱.",
    made: "Swift, ARKit",
    go: { to: "appStore", label: "App Store에서 보기" },
    look: {
      bg: "#ffb400",
      fg: "#1b1b1b",
      font: "roof",
      size: 58,
      grow: 1.5,
      wide: true,
    },
  },
  {
    id: "azflow",
    floor: 3,
    kind: "sign",
    name: "AZFlow",
    tagline: "스타트업 투자 관리",
    look: { bg: "#0a3a8c", fg: "#ffffff", font: "gugi", size: 44 },
  },
  {
    id: "learning-portal",
    floor: 3,
    kind: "sign",
    name: "러닝포털",
    tagline: "어학 학습 웹과 앱",
    look: {
      bg: "#ffffff",
      fg: "#c4001f",
      font: "song",
      size: 48,
      glow: "#fff6d0",
    },
  },
  {
    id: "glinda-aimi",
    floor: 3,
    kind: "window",
    size: "big",
    name: "glinda AIMI",
    tagline: "WebGL 3D 쇼룸",
  },
  {
    id: "gotalk",
    floor: 3,
    kind: "window",
    size: "big",
    isLit: true,
    name: "Gotalk",
    tagline: "1:1 화상 수업",
  },
  {
    id: "knowrecorder",
    floor: 3,
    kind: "window",
    size: "big",
    name: "KnowRecorder",
    tagline: "강의 녹화 앱",
  },
  {
    id: "knowlounge",
    floor: 3,
    kind: "window",
    size: "big",
    isLit: true,
    name: "KnowLounge",
    tagline: "실시간 화이트보드",
  },

  // 4층
  {
    id: "vinjari",
    floor: 4,
    kind: "sign",
    name: "빈자리",
    tagline: "캠핑장 예약 앱",
    look: {
      bg: "#0b7a3e",
      fg: "#ffffff",
      font: "jua",
      size: 44,
      wide: true,
    },
  },
  {
    id: "threat-crawler",
    floor: 4,
    kind: "sign",
    name: "threat-crawler",
    tagline: "보안 위협 수집",
    note: "보안 위협 정보를 모으던 곳. 지금은 꺼 두었다.",
    isOff: true,
    look: { ...OFF, wide: true },
  },
  {
    id: "abroad-crawler",
    floor: 4,
    kind: "sign",
    name: "abroad-crawler",
    tagline: "유학 정보 수집",
    note: "유학 정보를 모으던 곳. 지금은 꺼 두었다.",
    isOff: true,
    look: { ...OFF, wide: true },
  },
];

export function getShop(id: string): Shop | undefined {
  return shops.find((shop) => shop.id === id);
}

export function shopsOnFloor(floor: FloorNo): Shop[] {
  return shops.filter((shop) => shop.floor === floor);
}
