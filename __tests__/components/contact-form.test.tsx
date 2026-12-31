import { render, screen } from "@testing-library/react";
import { userEvent } from "@testing-library/user-event";
import { ContactForm } from "@/components/building/contact-form";

const request = jest.fn();

beforeEach(() => {
  request.mockReset();
  global.fetch = request;
});

const reply = (ok: boolean, body: object) => ({ ok, json: async () => body });
const field = (name: string) => screen.getByLabelText(name);
async function send() {
  await userEvent.type(field("이름"), "홍길동");
  await userEvent.type(field("이메일"), "hong@example.com");
  await userEvent.type(field("메시지"), "안녕하세요");
  await userEvent.click(screen.getByRole("button", { name: "보내기" }));
}

describe("문의 양식", () => {
  it("세 칸을 모두 채워야 보낸다", async () => {
    render(<ContactForm />);
    await userEvent.click(screen.getByRole("button", { name: "보내기" }));
    expect(request).not.toHaveBeenCalled();
    for (const name of ["이름", "이메일", "메시지"]) {
      expect(field(name)).toBeRequired();
    }
    await userEvent.type(field("이메일"), "주소가 아님");
    expect(field("이메일")).toBeInvalid();
  });

  it("적은 것을 /api/contact 로 보내고, 되면 칸을 비운다", async () => {
    request.mockResolvedValue(reply(true, { success: true }));
    render(<ContactForm />);
    await send();

    const [url, init] = request.mock.calls[0];
    expect(url).toBe("/api/contact");
    expect(init.method).toBe("POST");
    expect(JSON.parse(init.body)).toEqual({
      name: "홍길동",
      email: "hong@example.com",
      message: "안녕하세요",
    });
    expect(screen.getByRole("status")).toHaveTextContent(
      "메시지가 전송되었습니다",
    );
    expect(field("메시지")).toHaveValue("");
  });

  it.each([
    [
      "거절되면",
      () => request.mockResolvedValue(reply(false, { error: "전송 실패" })),
    ],
    ["끊기면", () => request.mockRejectedValue(new Error("offline"))],
  ])("%s 메일 주소를 알려 주고 적은 것을 남긴다", async (_, fail) => {
    fail();
    render(<ContactForm />);
    await send();
    expect(screen.getByRole("status")).toHaveTextContent(
      "jellive7@gmail.com으로 직접 연락해주세요",
    );
    expect(field("메시지")).toHaveValue("안녕하세요");
  });

  it("서버가 보내지 못하는 상태면 쓴 글을 담은 메일 링크를 준다", async () => {
    request.mockResolvedValue(reply(true, { fallback: true }));
    render(<ContactForm />);
    await userEvent.type(field("이름"), "홍길동 & 친구");
    await userEvent.type(field("이메일"), "hong@example.com");
    await userEvent.type(field("메시지"), "100% 됩니까?{Enter}둘째 줄");
    await userEvent.click(screen.getByRole("button", { name: "보내기" }));

    const status = screen.getByRole("status");
    expect(status).toHaveTextContent("아직 보내지 않았습니다");
    expect(status).not.toHaveTextContent("전송되었습니다");
    expect(field("메시지")).toHaveValue("100% 됩니까?\n둘째 줄");

    const { protocol, pathname, searchParams } = new URL(
      screen.getByRole<HTMLAnchorElement>("link", { name: "메일로 보내기" })
        .href,
    );
    expect(protocol + pathname).toBe("mailto:jellive7@gmail.com");
    expect(searchParams.get("subject")).toContain("홍길동 & 친구");
    expect(searchParams.get("body")).toContain("hong@example.com");
    expect(searchParams.get("body")).toContain("100% 됩니까?\r\n둘째 줄");
  });

  it("보내는 동안에는 칸을 고칠 수 없다", async () => {
    let finish!: (response: object) => void;
    request.mockReturnValue(new Promise((resolve) => (finish = resolve)));
    render(<ContactForm />);
    await send();
    await userEvent.type(field("메시지"), " 덧붙임");
    expect(field("메시지")).toHaveValue("안녕하세요");

    finish(reply(false, {}));
    await screen.findByText(/전송에 실패했습니다/);
    await userEvent.type(field("메시지"), " 덧붙임");
    expect(field("메시지")).toHaveValue("안녕하세요 덧붙임");
  });

  it("스크립트가 돌기 전에 보내도 쓴 글이 주소에 붙지 않는다", () => {
    render(<ContactForm />);
    expect(screen.getByTestId("contact-form")).toHaveAttribute(
      "method",
      "post",
    );
  });
});
