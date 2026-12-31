import Link from "next/link";
import { signFont, signVars } from "@/components/building/sign";
import { shopsOnFloor, type FloorNo } from "@/data/shops";
import { cn } from "@/lib/utils";

/** 한 층의 가게들로 가는 간판 묶음. 지금 있는 가게는 뺀다 */
export function SameFloor({
  floor,
  currentId,
  title = "같은 층",
}: {
  floor: FloorNo;
  currentId?: string;
  title?: string;
}) {
  return (
    <nav aria-labelledby="same-floor" className="mt-9">
      <h2 id="same-floor" className="text-[1.75rem] text-white">
        {title}
      </h2>
      <ul className="mt-3 flex flex-wrap gap-2.25">
        {shopsOnFloor(floor)
          .filter(({ id }) => id !== currentId)
          .map((shop) => {
            const isWindow = shop.kind === "window";
            return (
              <li key={shop.id} className="flex">
                <Link
                  href={`/projects/${shop.id}`}
                  prefetch={false}
                  style={isWindow ? undefined : signVars(shop.look)}
                  className={cn(
                    "inline-flex min-h-12 items-center px-4 pt-2.5 pb-2 text-[1.375rem] leading-none",
                    isWindow
                      ? cn(
                          "border-4 border-frame glass font-sign",
                          shop.isLit && "glass-lit",
                        )
                      : cn(
                          shop.isOff ? "signboard-off" : "signboard",
                          signFont(shop.look),
                        ),
                  )}
                >
                  {shop.name}
                  {!isWindow && shop.isOff && (
                    <span className="sr-only"> (임대)</span>
                  )}
                </Link>
              </li>
            );
          })}
      </ul>
    </nav>
  );
}
