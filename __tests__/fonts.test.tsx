import type { ReactElement } from "react";
import { render } from "@testing-library/react";
import { useRouter } from "next/navigation";
import FloorplanLabPage from "@/app/lab/floorplan/page";
import charsets from "@/app/fonts/charsets.json";
import NotFound from "@/app/not-found";
import HomePage from "@/app/page";
import PrivacyPage from "@/app/privacy/page";
import ProjectDetailPage from "@/app/projects/[id]/page";
import ResumePage from "@/app/resume/page";
import { projectsData } from "@/data/projects";

jest.mock("next/navigation", () => ({
  useRouter: jest.fn(),
  notFound: jest.fn(),
}));

jest.mock("@/components/mermaid-diagram-wrapper", () => ({
  MermaidDiagramWrapper: ({ source }: { source: string }) => <p>{source}</p>,
}));

type Face =
  "sign" | "roof" | "jua" | "yeon" | "bagel" | "gugi" | "song" | "kirang";
const FACES: Face[] = [
  "sign",
  "roof",
  "jua",
  "yeon",
  "bagel",
  "gugi",
  "song",
  "kirang",
];

/** 이 글이 그려지는 글꼴. app/globals.css 의 정한 것과 같다 */
function faceOf(element: Element | null): Face | "body-500" | "mono" {
  for (let at = element; at; at = at.parentElement) {
    const { classList, tagName } = at;
    if (classList.contains("font-mono")) return "mono";
    if (classList.contains("font-body")) return "body-500";
    const face = FACES.find((name) => classList.contains(`font-${name}`));
    if (face) return face;
    if (/^H[1-3]$/.test(tagName)) return "sign";
  }
  return "body-500";
}

const pages: [string, () => ReactElement | Promise<ReactElement>][] = [
  ["첫 화면", () => <HomePage />],
  ["이력서", () => <ResumePage />],
  ["개인정보 처리방침", () => <PrivacyPage />],
  ["모델 시험실", () => <FloorplanLabPage />],
  ["404", () => <NotFound />],
  ...projectsData.map(({ id }): (typeof pages)[number] => [
    id,
    () => ProjectDetailPage({ params: Promise.resolve({ id }) }),
  ]),
];

// 글꼴 파일에는 쓰는 글자만 있다. 빠진 글자는 다른 글꼴로 나와 눈에 띈다.
it.each(pages)("%s: 글꼴 파일에 없는 글자가 없다", async (_, page) => {
  jest.mocked(useRouter).mockReturnValue({ replace: jest.fn() } as never);
  const { container } = render(await page());
  const missing = new Set<string>();
  const walker = document.createTreeWalker(container, NodeFilter.SHOW_TEXT);
  while (walker.nextNode()) {
    const { parentElement, data } = walker.currentNode as Text;
    const face = faceOf(parentElement);
    if (parentElement?.closest("script, .sr-only") || face === "mono") continue;
    for (const char of data) {
      if (char >= " " && !charsets[face].includes(char)) {
        missing.add(`${face} ${char}`);
      }
    }
  }
  expect([...missing]).toEqual([]);
});
