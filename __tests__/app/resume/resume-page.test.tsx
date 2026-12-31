import { render, screen, within } from "@testing-library/react";
import ResumePage from "@/app/resume/page";

describe("Resume Page", () => {
  describe("Page Rendering", () => {
    it("should render the resume page without crashing", () => {
      render(<ResumePage />);
      expect(document.body).toBeTruthy();
    });

    it("should render name 유한군", () => {
      render(<ResumePage />);
      const elements = screen.getAllByText(/유한군/);
      expect(elements.length).toBeGreaterThan(0);
    });

    it("should render name Jell", () => {
      render(<ResumePage />);
      const elements = screen.getAllByText(/Jell/);
      expect(elements.length).toBeGreaterThan(0);
    });
  });

  describe("Resume Download Link", () => {
    it("should have resume download link", () => {
      render(<ResumePage />);
      const downloadLink = document.querySelector(
        'a[href="/이력서_유한군.pdf"]',
      );
      expect(downloadLink).toBeInTheDocument();
    });

    it("should have download attribute on resume link", () => {
      render(<ResumePage />);
      const downloadLink = document.querySelector(
        'a[href="/이력서_유한군.pdf"]',
      );
      expect(downloadLink).toHaveAttribute("download");
    });
  });

  describe("Main Sections", () => {
    it("should render experience section", () => {
      render(<ResumePage />);
      expect(screen.getByTestId("experience-section")).toBeInTheDocument();
    });

    it("should render skills section", () => {
      render(<ResumePage />);
      expect(screen.getByTestId("skills-section")).toBeInTheDocument();
    });

    it("should render projects section", () => {
      render(<ResumePage />);
      expect(screen.getByTestId("projects-section")).toBeInTheDocument();
    });
  });

  describe("Experience Content", () => {
    it("should show AZFlow experience", () => {
      render(<ResumePage />);
      const elements = screen.getAllByText(/AZFlow|애즈플로우/);
      expect(elements.length).toBeGreaterThan(0);
    });

    it("should show 비주얼신 experience", () => {
      render(<ResumePage />);
      const elements = screen.getAllByText(/비주얼신/);
      expect(elements.length).toBeGreaterThan(0);
    });

    it("should show 청담어학원 or 크레버스 experience", () => {
      render(<ResumePage />);
      const elements = screen.getAllByText(/청담어학원|크레버스/);
      expect(elements.length).toBeGreaterThan(0);
    });

    it("should show 케이라운지 experience", () => {
      render(<ResumePage />);
      expect(screen.getByText(/케이라운지/)).toBeInTheDocument();
    });
  });

  describe("첫 화면에서 옮겨 온 것", () => {
    it.each(["about", "skills", "numbers", "experience"])(
      "옛 주소가 닿을 #%s 자리가 있다",
      (id) => {
        render(<ResumePage />);
        expect(document.getElementById(id)).toBeInTheDocument();
      },
    );

    it.each([
      ["React", "능숙"],
      ["Vue.js", "능숙"],
      ["GitHub Actions", "능숙"],
      ["React Native", "익숙"],
      ["LangChain", "익숙"],
      ["Flutter Desktop", "익숙"],
      ["Android (Kotlin)", "써 봄"],
      ["GCP", "써 봄"],
    ])("%s 의 숙련도는 %s", (skill, level) => {
      render(<ResumePage />);
      const line = within(screen.getByTestId("skills-section"))
        .getAllByText((text) =>
          text.split(", ").some((name) => name.startsWith(skill)),
        )
        .map((element) => element.textContent);
      expect(line).toContainEqual(expect.stringMatching(`^${level}`));
    });

    it.each(["100,000줄+", "4,000개+", "96.8%"])("숫자 %s", (value) => {
      render(<ResumePage />);
      expect(
        within(screen.getByTestId("numbers-section")).getByText(value),
      ).toBeInTheDocument();
    });

    it.each(["문제 해결", "사용자 중심", "지속적 학습", "품질 우선"])(
      "개발 철학 %s",
      (title) => {
        render(<ResumePage />);
        expect(
          within(screen.getByTestId("principles-section")).getByText(title),
        ).toBeInTheDocument();
      },
    );

    it.each([
      "0.1초 이내",
      "AZFlow SaaS 플랫폼 개발 리드",
      "finiroom, glinda AIMI 프로젝트 리드",
      "테스트 1,156개",
    ])("경력의 %s", (fact) => {
      render(<ResumePage />);
      expect(screen.getByTestId("experience-section")).toHaveTextContent(fact);
    });
  });

  describe("Projects Content", () => {
    it("should show AZFlow project", () => {
      render(<ResumePage />);
      const elements = screen.getAllByText(/AZFlow/);
      expect(elements.length).toBeGreaterThan(0);
    });

    it("should show 빈자리 or Vinjari project", () => {
      render(<ResumePage />);
      // 프리랜서 경력 설명에도 같은 이름이 나오므로 프로젝트 섹션으로 범위를 좁힌다.
      // 개수 단언으로 넘기면 프로젝트 섹션이 통째로 사라져도 통과한다.
      const section = screen.getByTestId("projects-section");
      expect(within(section).getByText(/빈자리|Vinjari/)).toBeInTheDocument();
    });

    it("should show finiroom project", () => {
      render(<ResumePage />);
      const elements = screen.getAllByText(/finiroom/);
      expect(elements.length).toBeGreaterThan(0);
    });
  });

  describe("Navigation", () => {
    it("should have a link back to home", () => {
      render(<ResumePage />);
      const homeLink = document.querySelector('a[href="/"]');
      expect(homeLink).toBeInTheDocument();
    });
  });

  describe("Summary Section", () => {
    it("should render summary section", () => {
      render(<ResumePage />);
      expect(screen.getByTestId("summary-section")).toBeInTheDocument();
    });

    it("should mention 8년 or 8+ years experience", () => {
      render(<ResumePage />);
      expect(screen.getByText(/8년|8\+/)).toBeInTheDocument();
    });
  });

  describe("Contact Information", () => {
    it("should render contact info section", () => {
      render(<ResumePage />);
      expect(screen.getByTestId("contact-section")).toBeInTheDocument();
    });

    it("should show email address", () => {
      render(<ResumePage />);
      expect(screen.getByText(/jellive7@gmail\.com/)).toBeInTheDocument();
    });

    it("should show GitHub link", () => {
      render(<ResumePage />);
      const githubLink = document.querySelector(
        'a[href*="github.com/jellive"]',
      );
      expect(githubLink).toBeInTheDocument();
    });
  });
});
