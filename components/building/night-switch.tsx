"use client";

import { useTheme } from "next-themes";
import { cn } from "@/lib/utils";

/** 이름은 CSS 가 고른다. 서버는 지금이 밤인지 모른다 */
export function NightSwitch({ className }: { className?: string }) {
  const { resolvedTheme, setTheme } = useTheme();
  return (
    <button
      type="button"
      onClick={() => setTheme(resolvedTheme === "dark" ? "light" : "dark")}
      className={cn(
        "min-h-11 border-4 border-white bg-coal px-4 pt-3 pb-2.5 font-sign text-[1.3125rem] leading-none text-white shadow-[0_5px_0_#0006] print:hidden",
        className,
      )}
    >
      <span className="dark:hidden">해 지기</span>
      <span className="hidden dark:inline">해 뜨기</span>
    </button>
  );
}
