import type { CSSProperties } from "react";
import Link from "next/link";
import { cn } from "@/lib/utils";

const SIGNS = [
  { href: "/resume", label: "이력서", bg: "#0a3a8c", fg: "#ffffff" },
  {
    href: "https://blog.jell.kr",
    label: "블로그",
    bg: "#0b7a3e",
    fg: "#ffffff",
    id: "blog",
  },
  { href: "/#contact", label: "연락", bg: "#ffe14a", fg: "#15191c" },
];

/** 돌출간판. 옆에 자리가 있으면 건물 밖으로 세워 걸고, 없으면 한 줄로 눕힌다 */
export function SideSigns({
  isUpright = false,
  className,
}: {
  isUpright?: boolean;
  className?: string;
}) {
  return (
    <nav aria-label="바로 가기" className={cn("flex gap-2.5", className)}>
      {SIGNS.map(({ href, label, bg, fg, id }) => (
        <Link
          key={href}
          id={id}
          href={href}
          prefetch={false}
          style={
            { background: bg, color: fg, "--sign-bg": bg } as CSSProperties
          }
          className={cn(
            "grid min-h-11 flex-1 place-items-center border-4 border-white px-4 pt-2.5 pb-2 text-center font-roof text-[1.4375rem] leading-none whitespace-nowrap shadow-[0_6px_0_var(--shade),0_0_calc(var(--lit)*30px)_var(--sign-bg)]",
            // 세로쓰기에서는 px 가 위아래, py 가 양옆이다
            isUpright &&
              "wide:border-6 wide:px-4 wide:py-3 wide:text-[1.9375rem] wide:[text-orientation:upright] wide:[writing-mode:vertical-rl]",
          )}
        >
          {label}
        </Link>
      ))}
    </nav>
  );
}
