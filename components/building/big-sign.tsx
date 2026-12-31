import { ForRent, signFont, signVars } from "@/components/building/sign";
import type { Shop, SignLook } from "@/data/shops";
import { cn } from "@/lib/utils";

const PLATE =
  "relative flex min-h-29 flex-col justify-center gap-2 px-4 py-4 desk:min-h-44 desk:px-9";
const NAME =
  "sign-name pb-[.04em] leading-none tracking-[-.01em] text-balance wrap-anywhere";
const TAGLINE = "text-base leading-[1.3] font-bold desk:text-xl";

/** 화면 맨 위에 거는 간판. 화면의 제목이다 */
export function BoardSign({
  name,
  tagline,
  look,
  isOff,
}: {
  name: string;
  tagline?: string;
  look: SignLook;
  isOff?: boolean;
}) {
  return (
    <div
      style={signVars(look)}
      className={cn(
        PLATE,
        isOff ? "signboard-off pr-24 desk:pr-44" : "signboard",
      )}
    >
      <h1 className={cn(NAME, signFont(look))}>{name}</h1>
      {tagline && <p className={TAGLINE}>{tagline}</p>}
      {isOff && (
        <ForRent className="absolute top-1/2 right-4 -translate-y-1/2 desk:right-9" />
      )}
    </div>
  );
}

export function BigSign({ shop }: { shop: Shop }) {
  if (shop.kind !== "window") {
    // 건물에 걸린 것보다 크게 건다. 큰 간판과 작은 간판의 차이는 남긴다
    const size = Math.round(shop.look.size * 0.6 + 52);
    return (
      <BoardSign
        name={shop.name}
        tagline={shop.tagline}
        look={{ ...shop.look, size }}
        isOff={shop.isOff}
      />
    );
  }
  return (
    <div
      style={{ "--sign-size": 68 } as React.CSSProperties}
      className={cn(
        PLATE,
        "border-8 border-frame glass text-center",
        shop.isLit && "glass-lit",
      )}
    >
      <h1 className={cn(NAME, "font-sign")}>{shop.name}</h1>
      <p className={TAGLINE}>{shop.tagline}</p>
    </div>
  );
}
