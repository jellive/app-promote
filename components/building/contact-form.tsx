"use client";

import { useState, type ChangeEvent, type SyntheticEvent } from "react";
import { BUTTON } from "@/components/building/styles";

const TO = "jellive7@gmail.com";
const EMPTY = { name: "", email: "", message: "" };
const LABEL = "mb-1 block font-bold";
const FIELD =
  "block w-full border-2 border-[#6b7278] bg-white px-3.5 py-2.5 text-coal placeholder:text-[#646b71]";

/** 쓴 글을 담아 메일 앱을 여는 주소 */
function mailTo({ name, email, message }: typeof EMPTY) {
  const subject = `[포트폴리오 문의] ${name}님의 메시지`;
  const text = `보낸 사람: ${name}\n이메일: ${email}\n\n${message}`;
  // mailto 의 줄바꿈은 CRLF 다
  const body = text.replace(/\r?\n/g, "\r\n");
  return `mailto:${TO}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}

export function ContactForm() {
  const [form, setForm] = useState(EMPTY);
  const [status, setStatus] = useState<
    "idle" | "sending" | "sent" | "unsent" | "failed"
  >("idle");
  const isSending = status === "sending";

  const change = ({
    target: { name, value },
  }: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
    setForm((prev) => ({ ...prev, [name]: value }));

  const submit = async (event: SyntheticEvent<HTMLFormElement>) => {
    event.preventDefault();
    setStatus("sending");
    try {
      const response = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const { success, fallback } = await response.json();
      if (success) setForm(EMPTY);
      setStatus(success ? "sent" : fallback ? "unsent" : "failed");
    } catch {
      setStatus("failed");
    }
  };

  return (
    <form
      data-testid="contact-form"
      // 스크립트가 돌기 전에 보내도 쓴 글이 주소에 붙지 않는다
      method="post"
      onSubmit={submit}
      className="leaflet grid gap-4 p-4 desk:grid-cols-2 desk:p-6"
    >
      <div>
        <label htmlFor="name" className={LABEL}>
          이름
        </label>
        <input
          type="text"
          id="name"
          name="name"
          autoComplete="name"
          value={form.name}
          onChange={change}
          readOnly={isSending}
          required
          placeholder="홍길동"
          className={FIELD}
        />
      </div>
      <div>
        <label htmlFor="email" className={LABEL}>
          이메일
        </label>
        <input
          type="email"
          id="email"
          name="email"
          autoComplete="email"
          value={form.email}
          onChange={change}
          readOnly={isSending}
          required
          placeholder="example@email.com"
          className={FIELD}
        />
      </div>
      <div className="desk:col-span-2">
        <label htmlFor="message" className={LABEL}>
          메시지
        </label>
        <textarea
          id="message"
          name="message"
          value={form.message}
          onChange={change}
          readOnly={isSending}
          required
          rows={5}
          placeholder="문의 내용을 입력해 주세요"
          className={FIELD}
        />
      </div>
      <div className="desk:col-span-2">
        <button
          type="submit"
          disabled={isSending}
          className={`${BUTTON} bg-red text-white disabled:bg-[#646b71]`}
        >
          {isSending ? "보내는 중" : "보내기"}
        </button>
        <p role="status" className="font-bold not-empty:mt-3">
          {status === "sent" &&
            "메시지가 전송되었습니다. 24시간 내 회신 드리겠습니다."}
          {status === "unsent" &&
            "아직 보내지 않았습니다. 아래를 누르면 쓴 글이 담긴 메일이 열립니다."}
          {status === "failed" && (
            <span className="text-[#b80022]">
              전송에 실패했습니다. {TO}으로 직접 연락해주세요.
            </span>
          )}
        </p>
        {status === "unsent" && (
          <a
            href={mailTo(form)}
            className={`${BUTTON} mt-3 bg-navy text-white`}
          >
            메일로 보내기
          </a>
        )}
      </div>
    </form>
  );
}
