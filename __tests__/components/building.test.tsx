import {
  createEvent,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";
import { userEvent } from "@testing-library/user-event";
import { useRouter } from "next/navigation";
import HomePage from "@/app/page";
import { Building } from "@/components/building/building";
import { shops } from "@/data/shops";
import { floorsForHome } from "@/lib/building";

const replace = jest.fn();
jest.mock("next/navigation", () => ({ useRouter: jest.fn() }));

beforeEach(() => {
  replace.mockClear();
  jest.mocked(useRouter).mockReturnValue({ replace } as never);
  window.location.hash = "";
  Element.prototype.scrollIntoView = jest.fn();
});

const show = () => render(<Building floors={floorsForHome()} />);
const sign = (name: RegExp) => screen.getByRole("link", { name });
const notice = (name: string) =>
  screen.queryByRole("region", { name: `${name} 안내문` });

describe("첫 화면의 건물", () => {
  it("모든 가게가 상세 화면으로 가는 진짜 링크다", () => {
    show();
    for (const { id } of shops) {
      const link = document.getElementById(`shop-${id}`);
      expect(link?.tagName).toBe("A");
      expect(link).toHaveAttribute("href", `/projects/${id}`);
    }
  });

  it("층은 4층부터 1층 차례로 놓인다", () => {
    show();
    const titles = screen
      .getAllByRole("heading", { level: 2 })
      .map(({ textContent }) => textContent);
    expect(titles.map((title) => title?.slice(0, 2))).toEqual([
      "4층",
      "3층",
      "2층",
      "1층",
    ]);
  });

  it("간판을 누르면 화면을 옮기지 않고 안내문을 편다", async () => {
    show();
    const cookting = sign(/^쿡팅/);
    expect(cookting).toHaveAttribute("aria-expanded", "false");

    const click = createEvent.click(cookting);
    fireEvent(cookting, click);

    expect(click.defaultPrevented).toBe(true);
    expect(cookting).toHaveAttribute("aria-expanded", "true");
    const paper = within(notice("쿡팅")!);
    expect(
      paper.getByRole("link", { name: "쿡팅 자세히 읽기" }),
    ).toHaveAttribute("href", "/projects/cookting");
    expect(paper.getByRole("link", { name: "쿡팅 열기" })).toHaveAttribute(
      "target",
      "_blank",
    );
  });

  it("창을 눌러도 안내문이 열리고, 앞서 연 것은 닫힌다", async () => {
    show();
    await userEvent.click(sign(/^쿡팅/));
    await userEvent.click(sign(/^Dev Utils Hub/));
    expect(notice("쿡팅")).toBeNull();
    expect(notice("Dev Utils Hub")).toBeInTheDocument();
  });

  it.each(["metaKey", "ctrlKey", "shiftKey"])(
    "%s 를 누른 채 누르면 브라우저에 맡긴다",
    (key) => {
      show();
      const cookting = sign(/^쿡팅/);
      const click = createEvent.click(cookting, { [key]: true });
      // jsdom 은 링크를 따라가지 못해 경고를 낸다. 막은 것이 우리 코드인지는 그 전에 적어 둔다
      let isStopped: boolean | undefined;
      window.addEventListener(
        "click",
        (event) => {
          isStopped = event.defaultPrevented;
          event.preventDefault();
        },
        { once: true },
      );
      fireEvent(cookting, click);
      expect(isStopped).toBe(false);
      expect(notice("쿡팅")).toBeNull();
    },
  );

  it("Esc 로 닫으면 초점이 그 간판으로 돌아온다", async () => {
    show();
    const cookting = sign(/^쿡팅/);
    await userEvent.click(cookting);
    screen.getByRole("link", { name: "쿡팅 자세히 읽기" }).focus();
    await userEvent.keyboard("{Escape}");
    expect(notice("쿡팅")).toBeNull();
    expect(cookting).toHaveFocus();
  });

  it("건물 밖에서 누른 Esc 는 안내문을 닫지도 초점을 옮기지도 않는다", async () => {
    render(<HomePage />);
    await userEvent.click(sign(/^쿡팅/));
    const message = screen.getByLabelText("메시지");
    await userEvent.click(message);
    await userEvent.keyboard("{Escape}");
    expect(message).toHaveFocus();
    expect(notice("쿡팅")).toBeInTheDocument();
  });

  it("초점을 받은 곳이 없을 때도 Esc 로 닫힌다", async () => {
    show();
    const cookting = sign(/^쿡팅/);
    await userEvent.click(cookting);
    cookting.blur();
    expect(document.body).toHaveFocus();
    await userEvent.keyboard("{Escape}");
    expect(notice("쿡팅")).toBeNull();
    expect(cookting).toHaveFocus();
  });

  it("진열창을 누르면 이름이 있는 간판이 초점을 받는다", async () => {
    show();
    const cookting = sign(/^쿡팅/);
    const pane = document.querySelector<HTMLElement>(
      'a[aria-hidden="true"][href="/projects/cookting"]',
    )!;
    await userEvent.click(pane);
    expect(notice("쿡팅")).toBeInTheDocument();
    expect(cookting).toHaveFocus();
  });

  it("닫기 단추도 닫고 초점을 돌려준다", async () => {
    show();
    const cookting = sign(/^쿡팅/);
    await userEvent.click(cookting);
    await userEvent.click(screen.getByRole("button", { name: "닫기" }));
    expect(notice("쿡팅")).toBeNull();
    expect(cookting).toHaveFocus();
  });

  it("안내문은 누른 간판 바로 다음에 읽힌다", async () => {
    show();
    const jellhub = sign(/^JellHub/);
    await userEvent.click(jellhub);
    await userEvent.tab();
    expect(notice("JellHub")).toContainElement(
      document.activeElement as HTMLElement,
    );
  });

  it("LAST BOSS 안내문에는 해 볼 수 있다는 링크가 없다", async () => {
    show();
    await userEvent.click(sign(/^LAST BOSS/));
    expect(
      within(notice("LAST BOSS")!)
        .getAllByRole("link")
        .map((link) => link.getAttribute("href")),
    ).toEqual(["/projects/last-boss"]);
  });

  it.each([
    ["#about", "/resume#about"],
    ["#skills", "/resume#skills"],
    ["#stats", "/resume#numbers"],
    ["#timeline", "/resume#experience"],
  ])("없어진 구역의 옛 주소 %s 는 %s 로 보낸다", (from, to) => {
    window.location.hash = from;
    show();
    expect(replace).toHaveBeenCalledWith(to);
  });

  it.each(["projects", "contact", "blog"])(
    "옛 주소 #%s 가 닿을 자리가 한 곳 있다",
    (id) => {
      render(<HomePage />);
      expect(document.querySelectorAll(`#${id}`)).toHaveLength(1);
      expect(replace).not.toHaveBeenCalled();
    },
  );

  it("돌출간판은 이력서, 블로그, 연락으로 간다", () => {
    render(<HomePage />);
    const nav = within(screen.getByRole("navigation", { name: "바로 가기" }));
    expect(
      nav.getAllByRole("link").map((link) => link.getAttribute("href")),
    ).toEqual(["/resume", "https://blog.jell.kr", "/#contact"]);
  });

  it("길에는 문의 양식과 이 사이트의 저장소가 있다", () => {
    render(<HomePage />);
    const road = within(screen.getByRole("contentinfo"));
    expect(road.getByTestId("contact-form")).toBeInTheDocument();
    expect(
      road.getByRole("link", { name: "이 사이트의 저장소" }),
    ).toHaveAttribute("href", "https://github.com/jellive/app-promote");
    expect(road.getByRole("link", { name: "메일 보내기" })).toHaveAttribute(
      "href",
      "mailto:jellive7@gmail.com",
    );
  });
});
