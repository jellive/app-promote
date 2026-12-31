import Image from "next/image";
import Link from "next/link";
import { signFont, signVars } from "@/components/building/sign";
import { BUTTON, TEXT_LINK } from "@/components/building/styles";
import type { Shop } from "@/data/shops";
import { isInside, type ShopView } from "@/lib/building";
import { cn } from "@/lib/utils";

/** 그림이 없는 가게는 제 간판을 크게 보여 준다 */
function NamePlate({ shop }: { shop: Shop }) {
  const isWindow = shop.kind === "window";
  return (
    <div
      aria-hidden="true"
      style={isWindow ? undefined : signVars(shop.look)}
      className={cn(
        "grid aspect-16/10 w-full place-items-center p-4 text-center text-[clamp(2rem,9vw,4rem)] leading-none",
        isWindow
          ? "glass font-sign"
          : cn("bg-(--sign-bg) text-(--sign-fg)", signFont(shop.look)),
      )}
    >
      {shop.name}
    </div>
  );
}

export function Leaflet({
  id,
  view: { shop, leaflet },
  onClose,
  className,
}: {
  id: string;
  view: ShopView;
  onClose: () => void;
  className?: string;
}) {
  const { text, facts, made, image, go } = leaflet;
  return (
    <section
      id={id}
      aria-label={`${shop.name} 안내문`}
      className={cn(
        "leaflet grid animate-drop items-center gap-3.5 p-3.5 desk:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] desk:gap-7 desk:p-5.5",
        className,
      )}
    >
      {image ? (
        <Image
          src={`/app-screenshot/${image.filename}`}
          alt={image.alt}
          width={1280}
          height={800}
          sizes="(width >= 821px) 590px, 94vw"
          className="aspect-16/10 w-full bg-[#eef1f2] object-cover object-top"
        />
      ) : (
        <NamePlate shop={shop} />
      )}
      <div>
        <h3 className="text-[2rem] leading-[1.05] desk:text-[2.5rem]">
          {shop.name}
        </h3>
        <p className="mt-2">{text}</p>
        <p className="mt-3">
          {facts}
          {made && (
            <>
              <br />
              {made}
            </>
          )}
        </p>
        <div className="mt-4 flex flex-wrap items-center gap-2.5">
          {go && (
            <Link
              href={go.href}
              target={isInside(go.href) ? undefined : "_blank"}
              rel={isInside(go.href) ? undefined : "noopener noreferrer"}
              className={cn(BUTTON, "bg-red text-white")}
            >
              {go.label}
            </Link>
          )}
          <Link
            href={`/projects/${shop.id}`}
            aria-label={`${shop.name} 자세히 읽기`}
            className={cn(BUTTON, "text-white", go ? "bg-coal" : "bg-red")}
          >
            자세히 읽기
          </Link>
          <button
            type="button"
            onClick={onClose}
            className={cn(TEXT_LINK, "px-3")}
          >
            닫기
          </button>
        </div>
      </div>
    </section>
  );
}
