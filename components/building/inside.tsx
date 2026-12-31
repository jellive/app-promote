import type { ReactNode } from "react";
import { NightSwitch } from "@/components/building/night-switch";
import { RoofLink } from "@/components/building/roof-sign";
import { BackRoad } from "@/components/building/road";
import { SideSigns } from "@/components/building/side-signs";
import { cn } from "@/lib/utils";

/** 가게 안쪽 화면의 틀. 간판을 걸고 그 아래에 종이를 붙인다 */
export function Inside({
  sign,
  isQuiet = false,
  after,
  children,
}: {
  sign: ReactNode;
  /** 벽돌 대신 민 벽 */
  isQuiet?: boolean;
  /** 종이 아래 */
  after?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="flex min-h-dvh flex-col">
      <header className="mx-auto flex w-full max-w-295 flex-wrap items-center gap-3 px-3.5 pt-4 pb-5 desk:gap-5 desk:px-6 print:hidden">
        <RoofLink />
        <SideSigns className="order-last grow sm:order-none sm:ml-auto sm:grow-0" />
        {/* 글을 가리지 않게, 옆에 자리가 있을 때만 화면에 붙여 둔다 */}
        <NightSwitch className="ml-auto sm:ml-0 wide:fixed wide:right-4.5 wide:bottom-4.5 wide:z-20" />
      </header>
      <div className="mx-auto w-full max-w-295 px-3.5 desk:px-6 print:max-w-none print:p-0">
        <main
          className={cn(
            "building-frame @container px-2.5 pt-3 pb-9 desk:px-4 desk:pt-4 print:p-0 print:shadow-none",
            isQuiet ? "bg-conc [--lit:0] print:bg-transparent" : "brick",
          )}
        >
          {sign}
          <div className="mt-4 bg-paper px-4 py-6 wrap-anywhere text-ink shadow-[0_6px_0_var(--shade)] [--focus:var(--link)] desk:px-12 desk:py-11 print:mt-6 print:p-0 print:shadow-none">
            {children}
          </div>
          {after}
        </main>
      </div>
      <BackRoad />
    </div>
  );
}
