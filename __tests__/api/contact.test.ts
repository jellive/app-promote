import { NextRequest } from "next/server";
import { POST } from "@/app/api/contact/route";

const send = jest.fn();
jest.mock("next/server", () => ({
  NextResponse: {
    json: (body: unknown, init?: { status: number }) => ({
      status: init?.status ?? 200,
      json: async () => body,
    }),
  },
}));
jest.mock("resend", () => ({
  Resend: jest.fn(() => ({ emails: { send } })),
}));

const LETTER = {
  name: "홍길동",
  email: "hong@example.com",
  message: "안녕하세요",
};
const post = () => POST({ json: async () => LETTER } as NextRequest);

beforeEach(() => {
  send.mockReset();
  process.env.RESEND_API_KEY = "test";
  jest.spyOn(console, "error").mockImplementation(() => {});
});
afterEach(() => {
  delete process.env.RESEND_API_KEY;
  jest.restoreAllMocks();
});

describe("문의 보내기", () => {
  it("키가 없으면 보내지 않았다고 답한다", async () => {
    delete process.env.RESEND_API_KEY;
    const response = await post();
    expect(send).not.toHaveBeenCalled();
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      fallback: true,
      email: "jellive7@gmail.com",
    });
  });

  it("Resend 가 오류를 돌려주면 500 이다", async () => {
    send.mockResolvedValue({
      data: null,
      error: { name: "validation_error", message: "거절" },
    });
    const response = await post();
    expect(response.status).toBe(500);
    expect(await response.json()).not.toHaveProperty("success");
  });

  it("보냈으면 success 다", async () => {
    send.mockResolvedValue({ data: { id: "1" }, error: null });
    const response = await post();
    expect(send).toHaveBeenCalledWith(
      expect.objectContaining({
        to: "jellive7@gmail.com",
        replyTo: LETTER.email,
        text: expect.stringContaining(LETTER.message),
      }),
    );
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ success: true });
  });
});
