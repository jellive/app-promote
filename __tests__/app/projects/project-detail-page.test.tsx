import { render, screen, within } from "@testing-library/react";
import ProjectDetailPage, {
  dynamicParams,
  generateMetadata,
  generateStaticParams,
} from "@/app/projects/[id]/page";
import { getProjectById, projectsData, type Project } from "@/data/projects";
import { getShop, shopsOnFloor } from "@/data/shops";

jest.mock("next/navigation", () => ({ notFound: jest.fn() }));
// 구조 그림은 브라우저가 그린다. 여기서는 원문이 건네지는지만 본다
jest.mock("@/components/mermaid-diagram-wrapper", () => ({
  MermaidDiagramWrapper: ({ source }: { source: string }) => (
    <pre data-testid="diagram">{source}</pre>
  ),
}));

const paramsOf = (id: string) => ({ params: Promise.resolve({ id }) });
const show = async (id: string) =>
  render(await ProjectDetailPage(paramsOf(id)));

/** 화면에 나와야 하는 글. 이름표만 있고 내용이 빠지는 일을 막는다 */
function textsOf(project: Project): string[] {
  const { features, achievements, techStack, architecture } = project;
  return [
    project.name,
    project.shortDescription,
    project.description,
    project.role,
    ...features.flatMap(({ title, description }) => [title, description]),
    ...(achievements ?? []).flatMap(({ title, description }) => [
      title,
      description,
    ]),
    ...Object.values(techStack).flat(),
    ...(architecture
      ? [architecture.summary, ...(architecture.decisions ?? [])]
      : []),
  ];
}

describe("프로젝트 상세 화면", () => {
  it("모든 프로젝트의 주소를 만들고, 그 밖의 주소는 404 다", () => {
    expect(generateStaticParams()).toEqual(
      projectsData.map(({ id }) => ({ id })),
    );
    expect(dynamicParams).toBe(false);
  });

  it.each(projectsData.map((project) => [project.id, project] as const))(
    "%s 의 설명, 역할, 기술, 성과, 구조가 모두 나온다",
    async (id, project) => {
      await show(id);
      // JSON-LD 에도 같은 글이 있어 화면 부분만 본다
      const shown = screen.getByRole("main");
      expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(
        getShop(id)!.name,
      );
      for (const text of textsOf(project)) {
        expect(shown).toHaveTextContent(text.replace(/\s+/g, " ").trim());
      }
      for (const { alt } of project.screenshots ?? []) {
        expect(screen.getByAltText(alt)).toBeInTheDocument();
      }
      const { diagram } = project.architecture ?? {};
      expect(screen.queryByTestId("diagram")?.textContent).toBe(
        diagram ?? undefined,
      );
      for (const lines of Object.values(project.codeStats ?? {})) {
        expect(shown).toHaveTextContent(`${lines.toLocaleString("ko-KR")}줄`);
      }
    },
  );

  it("비공개 저장소는 주소 대신 비공개라고 알린다", async () => {
    await show("cookting");
    expect(screen.getByTestId("private-repo-badge")).toBeInTheDocument();
    const links = within(screen.getByTestId("project-links-section"));
    expect(
      links.getAllByRole("link").map((link) => link.getAttribute("href")),
    ).not.toContainEqual(expect.stringContaining("github.com"));
  });

  it("공개 저장소는 GitHub 링크를 새 탭으로 연다", async () => {
    await show("dev-utils-hub");
    const links = within(screen.getByTestId("project-links-section"));
    const github = links.getByRole("link", { name: "GitHub" });
    expect(github).toHaveAttribute(
      "href",
      "https://github.com/jellive/dev-utils-hub",
    );
    expect(github).toHaveAttribute("target", "_blank");
    expect(screen.queryByTestId("private-repo-badge")).toBeNull();
  });

  it("이 사이트 안의 화면은 같은 탭에서 연다", async () => {
    await show("model-lab");
    const links = within(screen.getByTestId("project-links-section"));
    const lab = links
      .getAllByRole("link")
      .find((link) => link.getAttribute("href") === "/lab/floorplan");
    expect(lab).toBeDefined();
    expect(lab).not.toHaveAttribute("target");
  });

  // 열고 닫는 것과 초점은 브라우저의 dialog 가 한다. e2e/projects.spec.ts 가 본다
  it("Jell Arcade 는 누르기 전에는 게임을 불러오지 않는다", async () => {
    await show("jell-arcade");
    expect(
      screen.getByRole("button", { name: "여기서 해 보기" }),
    ).toBeInTheDocument();
    expect(document.querySelector("iframe")).toBeNull();
  });

  it("같은 층의 다른 가게와 건물로 갈 수 있다", async () => {
    await show("azflow");
    const nav = within(screen.getByRole("navigation", { name: "같은 층" }));
    expect(
      nav.getAllByRole("link").map((link) => link.getAttribute("href")),
    ).toEqual(
      shopsOnFloor(3)
        .filter(({ id }) => id !== "azflow")
        .map(({ id }) => `/projects/${id}`),
    );
    expect(
      screen.getByRole("link", { name: "건물로 돌아가기" }),
    ).toHaveAttribute("href", "/#projects");
  });

  it("제목, 설명, 정식 주소가 그 프로젝트의 것이다", async () => {
    const metadata = await generateMetadata(paramsOf("azflow"));
    expect(metadata.title).toBe("AZFlow");
    expect(metadata.description).toBe(
      getProjectById("azflow")!.shortDescription,
    );
    expect(metadata.alternates?.canonical).toBe("/projects/azflow");
  });
});
