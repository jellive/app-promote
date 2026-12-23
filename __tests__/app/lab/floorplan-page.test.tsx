import { act, fireEvent, render, screen, within } from "@testing-library/react";
import FloorplanLabPage, { metadata } from "@/app/lab/floorplan/page";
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

  it("검토 기록은 main 의 것을, 지시문은 고정한 커밋의 것을 가리킨다", () => {
    render(<FloorplanLabPage />);

    const hrefs = (name: string) =>
      screen
        .getAllByRole("link", { name })
        .map((link) => link.getAttribute("href"));
    const review =
      "https://github.com/jellive/app-promote/blob/main/lab/floorplan/REVIEW.md";
    expect([...hrefs("그 기록"), ...hrefs("검토 기록")]).toEqual([
      review,
      review,
    ]);
    expect(hrefs("모델에게 준 지시문")[0]).toContain(
      "/blob/0d43081b6bdc7179d7800f602e4973ec41f1f089/",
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
    expect(table).toHaveTextContent("코드를 못 얻음");
    expect(table.querySelector("b")).toBeNull();
  });

  it("도면 그림을 보여 준다", () => {
    render(<FloorplanLabPage />);

    expect(screen.getByAltText("도면 1 평면도")).toHaveAttribute(
      "src",
      "/lab-static/floorplan/plans/a.png",
    );
  });

  it("벽 말고 다른 항목을 결과 칸에 적는다", () => {
    render(<FloorplanLabPage />);

    const others = screen.getByTestId("differences");
    expect(others).toHaveTextContent("성공한 회차는 Opus 5.5 5/6, Opus 5.6 6/6");
    expect(others).toHaveTextContent("맞힌 가구 자리는");
  });

  it("다른 항목이 모두 같으면 한 줄로 적는다", () => {
    const data = fixture();
    for (const run of data.runs) {
      run.status = "ok";
      run.score = fixture().runs[0].score;
    }
    jest.mocked(readLabData).mockReturnValue(data);
    render(<FloorplanLabPage />);

    expect(screen.getByTestId("differences")).toHaveTextContent(
      "문·창, 가구 자리, 걸어서 닿는 방의 수도 같았어요",
    );
  });

  it("다시 부른 회차가 없으면 재시도 없이 불렀다고 쓴다", () => {
    render(<FloorplanLabPage />);

    expect(
      screen.getByText(/재시도 없이 한 번씩 불렀어요. 실패한 회차도 남겼어요/),
    ).toBeInTheDocument();
    expect(screen.queryByText("다시 부름")).toBeNull();
  });

  it("실패한 회차가 없으면 남겼다고 쓰지 않는다", () => {
    const data = fixture();
    data.runs.forEach((run) => (run.status = "ok"));
    jest.mocked(readLabData).mockReturnValue(data);
    render(<FloorplanLabPage />);

    expect(screen.queryByText(/실패한 회차도 남겼어요/)).toBeNull();
  });

  it("다시 부른 회차의 수와 이유를 데이터에서 적고 표에 표시한다", () => {
    const data = fixture();
    data.runs[0].rerun = "사용 한도";
    data.runs[1].rerun = "사용 한도";
    jest.mocked(readLabData).mockReturnValue(data);
    render(<FloorplanLabPage />);

    expect(
      screen.getByText(/사용 한도 때문에 답을 못 받은 2번만 다시 불렀어요/),
    ).toBeInTheDocument();
    expect(screen.queryByText(/재시도 없이/)).toBeNull();
    expect(screen.getAllByText("다시 부름")).toHaveLength(2);
  });

  it("회차 표는 도면, 모델, 회차 순서다", () => {
    const data = fixture();
    data.runs.reverse();
    jest.mocked(readLabData).mockReturnValue(data);
    render(<FloorplanLabPage />);

    const rows = within(screen.getByRole("table", { name: "모든 회차" }))
      .getAllByRole("rowheader")
      .map((cell) => cell.textContent);
    expect(rows.slice(0, 3)).toEqual([
      "Opus 5.6도면 1 · 1회",
      "Opus 5.6도면 1 · 2회",
      "Opus 5.5도면 1 · 1회",
    ]);
    expect(rows.at(-1)).toBe("Gemini 4 Neon도면 3 · 2회");
  });

  it("채점의 뜻과 조건을 적는다", () => {
    render(<FloorplanLabPage />);
    const page = document.body;

    expect(page).toHaveTextContent("평균 거리");
    expect(page).toHaveTextContent("50cm 에서 잘라요");
    expect(page).toHaveTextContent("벽이 벗어난 거리 (가운데 값)");
    expect(page).toHaveTextContent("높이와 벽 두께는 따로 적어 줬어요");
    expect(page).toHaveTextContent("2.25m 보다 얼마나 더 높은지는 안 봐요");
    expect(page).toHaveTextContent("추론 강도는 모두 high");
    expect(page).toHaveTextContent("3D 화면을 한 번 누른 뒤 WASD 로 걸어요");
  });

  it("추론 강도가 다르면 모델별로 적는다", () => {
    const data = fixture();
    data.models[2].effort = "medium";
    jest.mocked(readLabData).mockReturnValue(data);
    render(<FloorplanLabPage />);

    expect(document.body).toHaveTextContent("GPT-6.3 Astra medium");
    expect(document.body).not.toHaveTextContent("추론 강도는 모두");
  });

  it("시험한 날을 한국 시각으로 적고, 날을 넘기면 둘 다 적는다", () => {
    const { unmount } = render(<FloorplanLabPage />);
    expect(document.body).toHaveTextContent("시험한 날은 2026-12-24(");
    unmount();

    const data = fixture();
    data.lastRanAt = "2026-12-24T16:00:00.000Z";
    jest.mocked(readLabData).mockReturnValue(data);
    render(<FloorplanLabPage />);
    expect(document.body).toHaveTextContent(
      "시험한 날은 2026-12-24 ~ 2026-12-25(",
    );
  });

  it("공유 카드에 그림과 이 페이지의 제목을 넣는다", () => {
    const image = expect.objectContaining({ url: "/opengraph-image" });

    expect(metadata.openGraph?.images).toEqual([image]);
    expect(metadata.twitter).toMatchObject({
      card: "summary_large_image",
      title: "평면도 한 장으로 3D 방 만들기 | 모델 시험실",
      images: [image],
    });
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

    expect(frame).toHaveAttribute(
      "sandbox",
      "allow-scripts allow-pointer-lock",
    );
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
