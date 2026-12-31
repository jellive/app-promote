import type { CSSProperties } from "react";
import type { SignFont, SignLook } from "@/data/shops";
import { cn } from "@/lib/utils";

const FONT: Record<SignFont, string> = {
  roof: "font-roof",
  sign: "font-sign",
  jua: "font-jua",
  yeon: "font-yeon",
  bagel: "font-bagel",
  gugi: "font-gugi",
  song: "font-song",
  kirang: "font-kirang",
};

export function signVars({ bg, fg, size, grow, glow }: SignLook) {
  return {
    "--sign-bg": bg,
    "--sign-fg": fg,
    "--sign-size": size,
    ...(grow && { "--sign-grow": grow }),
    ...(glow && { "--sign-glow": glow }),
  } as CSSProperties;
}

export const signFont = ({ font }: SignLook) => FONT[font];

/** 꺼 둔 가게에 붙는 종이 */
export function ForRent({ className }: { className?: string }) {
  return (
    <span
      className={cn(
        "-rotate-5 bg-white px-[.41em] py-[.24em] font-roof text-[1.375rem] leading-none text-[#d9001b] shadow-[0_2px_0_#0005] desk:text-[clamp(1.375rem,3cqi,2.125rem)]",
        className,
      )}
    >
      임대
    </span>
  );
}
