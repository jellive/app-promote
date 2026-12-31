import {
  getProjectById,
  type Links,
  type Project,
  type Screenshot,
} from "@/data/projects";
import { FLOORS, shopsOnFloor, type FloorNo, type Shop } from "@/data/shops";

/** 안내문에 적는 것 */
export interface Leaflet {
  text: string;
  /** 언제, 누가 */
  facts: string;
  made?: string;
  image?: Screenshot;
  go?: { href: string; label: string };
}

export interface ShopView {
  shop: Shop;
  leaflet: Leaflet;
}

export interface FloorView {
  no: FloorNo;
  title: string;
  shops: ShopView[];
}

/** "2024.08 - 현재" → "2024.08부터", "2021.09 - 2024.08" → "2021.09 ~ 2024.08" */
export function formatPeriod(period: string): string {
  const [from, to] = period.split(" - ");
  if (!to) return period;
  return to === "현재" ? `${from}부터` : `${from} ~ ${to}`;
}

export function isInside(href: string): boolean {
  return href.startsWith("/");
}

/** 밖에 내보내는 주소. 비공개 저장소와 지금 404 인 곳은 뺀다 */
export function linkTo(project: Project, key: keyof Links) {
  if (key === "github" && project.private) return undefined;
  if (project.deadLinks?.includes(key)) return undefined;
  return project.links[key];
}

function leafletOf(shop: Shop, project: Project): Leaflet {
  const { go, note, made } = shop;
  const href = go && linkTo(project, go.to);
  return {
    text: note ?? project.shortDescription,
    facts: `${formatPeriod(project.period)}, ${project.role}`,
    made,
    image: project.screenshots?.[0],
    go: go && href ? { href, label: go.label } : undefined,
  };
}

/** 위층부터 */
export function floorsForHome(): FloorView[] {
  return FLOORS.map(({ no, title }) => ({
    no,
    title,
    shops: shopsOnFloor(no).map((shop) => ({
      shop,
      leaflet: leafletOf(shop, getProjectById(shop.id)!),
    })),
  }));
}

const LINK_LABEL: Record<keyof Links, string> = {
  live: "열어 보기",
  appStore: "App Store",
  playStore: "Google Play",
  chromeWebStore: "크롬 웹 스토어",
  npm: "npm",
  github: "GitHub",
};

/** 상세 화면의 바깥 링크 */
export function outsideLinks(project: Project, shop?: Shop) {
  return (Object.keys(LINK_LABEL) as (keyof Links)[]).flatMap((key) => {
    const href = linkTo(project, key);
    if (!href) return [];
    const label =
      key === "live" && shop?.go?.to === "live"
        ? shop.go.label
        : LINK_LABEL[key];
    return [{ key, href, label }];
  });
}
