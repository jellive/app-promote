import { act, fireEvent, render, screen, within } from "@testing-library/react";
import FloorplanLabPage from "@/app/lab/floorplan/page";
import { readLabData } from "@/lib/lab-data";
import { fixture } from "../../lib/lab-fixture";

jest.mock("@/lib/lab-data", () => ({ readLabData: jest.fn() }));
jest.mock("next/navigation", () => ({
  notFound: () => {
    throw new Error("NEXT_NOT_FOUND");
  },
}));

const frames = () => document.querySelectorAll("iframe");
const press = (group: string, name: RegExp | string) =>
  fireEvent.click(
    within(screen.getByRole("group", { name: group })).getByRole("button", {
      name,
    }),
  );
const openFrame = () => {
  fireEvent.click(screen.getByRole("button", { name: "3D 로 걸어 보기" }));
  return frames()[0];
};
const say = (frame: HTMLIFrameElement, data: unknown, source?: Window) =>
  act(() => {
    window.dispatchEvent(
      new MessageEvent("message", {
        data,
        source: source ?? frame.contentWindow,
      }),
    );
  });
const fallback = () => screen.queryByTestId("viewer-fallback");

beforeEach(() => {
  jest.mocked(readLabData).mockReturnValue(fixture());
});

describe("/lab/floorplan", () => {
  it("문제와 채점기를 누가 만들었는지와 막은 방법을 밝힌다", () => {
    render(<FloorplanLabPage />);

    expect(
      screen.getByText(/문제와 채점기를 만든 것도 Opus 5\.6 입니다/),
    ).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /고정한 커밋/ })).toHaveAttribute(
      "href",
      expect.stringContaining("0d43081b"),
    );
  });

  it("결과 문장을 데이터에서 만든다", () => {
    render(<FloorplanLabPage />);

    const result = screen.getByTestId("verdict");
    expect(result).toHaveTextContent("Opus 5.6 91.5%");
    expect(result).toHaveTextContent("Opus 5.5 81.0%");
  });

  it("참고 모델에 참고 표시를 한다", () => {
    render(<FloorplanLabPage />);

    const summary = screen.getByRole("table", { name: "모델별 요약" });
    const head = (name: RegExp) =>
      within(summary).getByRole("columnheader", { name });
    expect(head(/GPT-6\.3 Astra/)).toHaveTextContent("참고");
    expect(head(/Gemini 4 Neon/)).toHaveTextContent("참고");
    expect(head(/Opus 5\.6/)).not.toHaveTextContent("참고");
  });

  it("실패한 회차도 이유와 함께 표에 남는다", () => {
    render(<FloorplanLabPage />);

    const table = screen.getByRole("table", { name: "모든 회차" });
    expect(within(table).getAllByRole("row")).toHaveLength(1 + 24);
    expect(table).toHaveTextContent("코드 실행 실패");
    expect(table).toHaveTextContent("<b>no roof</b>");
    expect(table).toHaveTextContent("답을 못 받음");
    expect(table.querySelector("b")).toBeNull();
  });

  it("도면 그림을 보여 준다", () => {
    render(<FloorplanLabPage />);

    expect(screen.getByAltText("도면 1 평면도")).toHaveAttribute(
      "src",
      "/lab-static/floorplan/plans/a.png",
    );
  });

  it("데이터가 없으면 페이지를 내지 않는다", () => {
    jest.mocked(readLabData).mockReturnValue(null);

    expect(() => FloorplanLabPage()).toThrow("NEXT_NOT_FOUND");
  });
});

describe("3D 로 걸어 보기", () => {
  afterEach(() => jest.useRealTimers());

  it("누르기 전에는 iframe 을 만들지 않는다", () => {
    render(<FloorplanLabPage />);

    expect(frames()).toHaveLength(0);
  });

  it("누르면 격리된 iframe 하나를 열고, 모델을 바꿔도 하나뿐이다", () => {
    render(<FloorplanLabPage />);
    const frame = openFrame();

    expect(frame).toHaveAttribute("sandbox", "allow-scripts");
    expect(frame).toHaveAttribute(
      "src",
      "/lab-static/floorplan/viewer.html?run=a/opus-5-6/1",
    );

    press("모델", /GPT-6\.3 Astra/);
    expect(frames()).toHaveLength(1);
    expect(frames()[0]).toHaveAttribute(
      "src",
      "/lab-static/floorplan/viewer.html?run=a/gpt-6-3-astra/1",
    );

    press("모델", "정답");
    expect(frames()).toHaveLength(1);
    expect(frames()[0]).toHaveAttribute(
      "src",
      "/lab-static/floorplan/viewer.html?run=a/truth/1",
    );
  });

  it("실패한 회차는 열지 않고 이유를 보인다", () => {
    render(<FloorplanLabPage />);
    openFrame();

    press("모델", /Opus 5\.5/);

    expect(frames()).toHaveLength(0);
    expect(fallback()).toHaveTextContent("<b>no roof</b>");
  });

  it("error 를 받으면 위에서 본 그림과 이유를 글자로 보인다", () => {
    render(<FloorplanLabPage />);
    const frame = openFrame();

    say(frame, { type: "error", reason: "<img src=x> 터졌다" });

    expect(frames()).toHaveLength(0);
    expect(fallback()).toHaveTextContent("<img src=x> 터졌다");
    expect(fallback()!.querySelectorAll("img")).toHaveLength(1);
    expect(fallback()!.querySelector("img")).toHaveAttribute(
      "src",
      "/lab-static/floorplan/runs/a/opus-5-6/1/top.png",
    );
  });

  it("다른 창이 보낸 메시지는 듣지 않는다", () => {
    render(<FloorplanLabPage />);
    const frame = openFrame();

    say(frame, { type: "error", reason: "가짜" }, window);

    expect(frames()).toHaveLength(1);
  });

  it("ready 가 10초 안에 안 오면 열리지 않는다고 알린다", () => {
    jest.useFakeTimers();
    render(<FloorplanLabPage />);
    openFrame();

    act(() => jest.advanceTimersByTime(9_999));
    expect(frames()).toHaveLength(1);
    act(() => jest.advanceTimersByTime(1));

    expect(frames()).toHaveLength(0);
    expect(fallback()).toHaveTextContent("열리지 않아요");
  });

  it("ready 를 받은 뒤에만 단추의 메시지를 보낸다", () => {
    jest.useFakeTimers();
    render(<FloorplanLabPage />);
    const frame = openFrame();
    const sent = jest.spyOn(frame.contentWindow!, "postMessage");
    const overlay = screen.getByRole("button", { name: "정답 선" });

    expect(overlay).toBeDisabled();
    expect(sent).not.toHaveBeenCalled();
    say(frame, { type: "ready" });
    fireEvent.click(overlay);
    fireEvent.click(screen.getByRole("button", { name: "위에서 보기" }));

    expect(sent).toHaveBeenCalledWith({ type: "overlay", on: true }, "*");
    expect(sent).toHaveBeenCalledWith({ type: "view", mode: "top" }, "*");
    act(() => jest.advanceTimersByTime(20_000));
    expect(frames()).toHaveLength(1);
  });
});
