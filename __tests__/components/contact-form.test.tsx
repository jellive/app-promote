import { render, screen } from "@testing-library/react";
import { userEvent } from "@testing-library/user-event";
import { ContactForm } from "@/components/building/contact-form";

const request = jest.fn();

beforeEach(() => {
  request.mockReset();
  global.fetch = request;
});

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
    request.mockResolvedValue({ ok: true });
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
    ["거절되면", () => request.mockResolvedValue({ ok: false })],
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
});
