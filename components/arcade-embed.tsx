"use client";

import { useEffect, useRef, useState } from "react";
import { BUTTON } from "@/components/building/styles";

/**
 * arcade.jell.kr 을 이 화면 위에 띄운다.
 * 그쪽 서버의 CSP frame-ancestors 가 app.jell.kr 을 허용해야 열린다.
 */
export function ArcadeEmbed() {
  const [isPlaying, setPlaying] = useState(false);
  const play = useRef<HTMLButtonElement>(null);
  const dialog = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    if (isPlaying) dialog.current?.showModal();
  }, [isPlaying]);

  const end = () => {
    setPlaying(false);
    // 사파리는 누른 단추에 초점을 주지 않아, dialog 가 초점을 돌려줄 곳을 모른다
    play.current?.focus();
  };

  return (
    <>
      <button
        ref={play}
        type="button"
        onClick={() => setPlaying(true)}
        className={`${BUTTON} bg-red text-white`}
      >
        여기서 해 보기
      </button>
      {isPlaying && (
        <dialog
          ref={dialog}
          aria-label="Jell Arcade"
          onClose={end}
          className="fixed inset-2 m-0 flex h-auto max-h-none w-auto max-w-none flex-col border-4 border-white bg-coal text-white [--focus:var(--color-yellow)] backdrop:bg-black/80 desk:inset-4"
        >
          <div className="flex items-center justify-between py-2 pr-2 pl-4">
            <span className="font-sign text-[1.375rem]">Jell Arcade</span>
            <button
              type="button"
              onClick={() => dialog.current?.close()}
              className="min-h-11 bg-white px-4 font-bold text-coal"
            >
              닫기
            </button>
          </div>
          <iframe
            src="https://arcade.jell.kr/"
            title="Jell Arcade"
            className="flex-1 border-0"
            allow="autoplay; gamepad; fullscreen"
          />
        </dialog>
      )}
    </>
  );
}
