"use client";

import {
  Fragment,
  useCallback,
  useEffect,
  useRef,
  useState,
  type MouseEvent,
} from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Leaflet } from "@/components/building/leaflet";
import { ForRent, signFont, signVars } from "@/components/building/sign";
import type { SignShop, WindowShop } from "@/data/shops";
import type { FloorView, ShopView } from "@/lib/building";
import { cn } from "@/lib/utils";

/** 이력서로 옮긴 구역의 옛 주소 */
const MOVED: Record<string, string> = {
  "#about": "/resume#about",
  "#skills": "/resume#skills",
  "#stats": "/resume#numbers",
  "#timeline": "/resume#experience",
};

/** 휴대폰에서는 1층부터 */
const ORDER = {
  1: "order-1",
  2: "order-2",
  3: "order-3",
  4: "order-4",
};

const leafletId = (id: string) => `leaflet-${id}`;

const focusSign = (id: string, options?: FocusOptions) =>
  document.getElementById(`shop-${id}`)?.focus(options);

interface OpenProps {
  isOpen: boolean;
  onOpen: (event: MouseEvent<HTMLAnchorElement>) => void;
}

function linkProps(id: string, { isOpen, onOpen }: OpenProps) {
  return {
    id: `shop-${id}`,
    href: `/projects/${id}`,
    prefetch: false,
    "aria-expanded": isOpen,
    "aria-controls": isOpen ? leafletId(id) : undefined,
    onClick: onOpen,
  };
}

function Sign({
  shop,
  className,
  ...open
}: { shop: SignShop; className?: string } & OpenProps) {
  const { id, name, tagline, look, isOff } = shop;
  return (
    <Link
      {...linkProps(id, open)}
      style={signVars(look)}
      className={cn(
        "relative flex min-w-0 flex-col justify-center gap-1 px-3.5 pt-3 pb-3 transition-transform duration-180 hover:-translate-y-0.75 aria-expanded:translate-y-1.25 desk:px-5",
        isOff ? "signboard-off" : "signboard",
        className,
      )}
    >
      <b
        className={cn(
          "sign-name pb-[.06em] leading-none font-normal tracking-[-.01em] whitespace-nowrap",
          signFont(look),
        )}
      >
        {name}
      </b>
      <span
        className={cn(
          "text-sm leading-[1.3] font-bold desk:text-base",
          isOff && "mr-18 desk:mr-25",
        )}
      >
        {tagline}
      </span>
      {isOff && (
        <ForRent className="absolute top-1/2 right-3 -translate-y-1/2 desk:right-4" />
      )}
    </Link>
  );
}

/** 1층 가게: 간판, 차양, 진열창 */
function Front({
  view: { shop, leaflet },
  isFirst,
  ...open
}: { view: ShopView; isFirst: boolean } & OpenProps) {
  const sign = shop as SignShop;
  return (
    <div className="flex flex-col" style={signVars(sign.look)}>
      <Sign shop={sign} className="min-h-22 desk:min-h-30.5" {...open} />
      <div className="mt-1.75 h-6.5 awning" aria-hidden="true" />
      {leaflet.image && (
        // 같은 곳으로 가는 두 번째 링크라 키보드와 화면 낭독기에는 간판만 보인다
        <Link
          href={`/projects/${shop.id}`}
          prefetch={false}
          onClick={(event) => {
            open.onOpen(event);
            // 누르면 이름 없는 이 링크가 초점을 받는다. 새 탭으로 열 때는 그대로 둔다
            if (event.defaultPrevented) {
              focusSign(shop.id, { preventScroll: true });
            }
          }}
          tabIndex={-1}
          aria-hidden="true"
          className="relative block h-[max(13.125rem,46vw)] overflow-hidden border-9 border-b-22 border-frame glass desk:h-65.5"
        >
          <Image
            src={`/app-screenshot/${leaflet.image.filename}`}
            alt=""
            fill
            sizes="(width >= 1180px) 400px, (width >= 821px) 34vw, 94vw"
            loading={isFirst ? "eager" : "lazy"}
            className="object-cover object-top"
          />
          <span className="absolute inset-0 glass-glare" />
        </Link>
      )}
    </div>
  );
}

function Window({ shop, ...open }: { shop: WindowShop } & OpenProps) {
  const isBig = shop.size === "big";
  return (
    <Link
      {...linkProps(shop.id, open)}
      className={cn(
        "grid place-content-center border-6 border-frame glass p-2 text-center font-sign leading-[1.12] transition-transform duration-180 hover:-translate-y-0.5 aria-expanded:translate-y-0.75",
        isBig
          ? "min-h-20 text-[1.4375rem] desk:min-h-23 desk:text-[clamp(1.4375rem,2.6cqi,1.75rem)]"
          : "min-h-17 text-[1.1875rem] desk:min-h-19 desk:text-[clamp(1.1875rem,2cqi,1.3125rem)]",
        shop.isLit && "glass-lit",
      )}
    >
      {shop.name}
      <small
        className={cn(
          "mt-1.25 block font-body text-sm leading-[1.35] font-bold",
          isBig && "desk:text-[.9375rem]",
        )}
      >
        {shop.tagline}
      </small>
    </Link>
  );
}

export function Building({ floors }: { floors: FloorView[] }) {
  const [openId, setOpenId] = useState<string | null>(null);
  const building = useRef<HTMLElement>(null);
  const router = useRouter();

  const close = useCallback(() => {
    if (!openId) return;
    setOpenId(null);
    focusSign(openId);
  }, [openId]);

  useEffect(() => {
    if (!openId) return;
    document
      .getElementById(leafletId(openId))
      ?.scrollIntoView({ block: "nearest" });
    const listen = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      // 연락 양식처럼 건물 밖에 있는 초점은 빼앗지 않는다
      const { activeElement, body } = document;
      if (activeElement === body || building.current?.contains(activeElement)) {
        close();
      }
    };
    document.addEventListener("keydown", listen);
    return () => document.removeEventListener("keydown", listen);
  }, [openId, close]);

  useEffect(() => {
    const to = MOVED[window.location.hash];
    if (to) router.replace(to);
  }, [router]);

  const openProps = (id: string): OpenProps => ({
    isOpen: openId === id,
    onOpen: (event) => {
      // 새 탭·새 창으로 여는 누르기는 브라우저에 맡긴다
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) {
        return;
      }
      event.preventDefault();
      setOpenId(openId === id ? null : id);
    },
  });

  const leafletOf = (view: ShopView, className: string) =>
    openId === view.shop.id && (
      <Leaflet
        id={leafletId(view.shop.id)}
        view={view}
        onClose={close}
        className={className}
      />
    );

  return (
    <main ref={building} id="projects" className="@container flex flex-col">
      {floors.map(({ no, title, shops }) => {
        const fronts = shops.filter(({ shop }) => shop.kind === "front");
        const signs = shops.filter(({ shop }) => shop.kind === "sign");
        const windows = (size: WindowShop["size"]) =>
          shops.filter(
            ({ shop }) => shop.kind === "window" && shop.size === size,
          );
        return (
          <section
            key={no}
            aria-labelledby={`floor-${no}`}
            className={cn("relative brick pb-9 desk:order-none", ORDER[no])}
          >
            <h2 id={`floor-${no}`} className="sr-only">
              {title}
            </h2>

            {fronts.length > 0 && (
              <div className="grid grid-flow-dense items-end gap-3 px-2.5 pt-3 desk:grid-cols-[1.25fr_1fr_1fr] desk:px-4 desk:pt-4">
                {fronts.map((view, i) => (
                  <Fragment key={view.shop.id}>
                    <Front
                      view={view}
                      isFirst={i === 0}
                      {...openProps(view.shop.id)}
                    />
                    {leafletOf(view, "desk:col-span-3")}
                  </Fragment>
                ))}
              </div>
            )}

            {signs.length > 0 && (
              <div className="flex flex-wrap items-stretch gap-2.25 px-2.5 pt-3 desk:gap-2.5 desk:px-4 desk:pt-3.5">
                {signs.map((view) => {
                  const shop = view.shop as SignShop;
                  return (
                    <Fragment key={shop.id}>
                      <Sign
                        shop={shop}
                        className={cn(
                          "min-h-22 grow desk:min-h-26 desk:grow-(--sign-grow,1) desk:basis-0",
                          shop.look.wide
                            ? "basis-full"
                            : "basis-[calc(50%-9px)]",
                        )}
                        {...openProps(shop.id)}
                      />
                      {leafletOf(view, "order-last mt-1.5 basis-full")}
                    </Fragment>
                  );
                })}
              </div>
            )}

            {(["big", "small"] as const).map((size) => {
              const row = windows(size);
              return (
                row.length > 0 && (
                  <div
                    key={size}
                    className={cn(
                      "grid grid-flow-dense grid-cols-2 gap-2.25 px-2.5 desk:px-4",
                      size === "big"
                        ? "pt-4 desk:grid-cols-4 desk:pt-5"
                        : "pt-2.25 desk:grid-cols-5",
                    )}
                  >
                    {row.map((view) => (
                      <Fragment key={view.shop.id}>
                        <Window
                          shop={view.shop as WindowShop}
                          {...openProps(view.shop.id)}
                        />
                        {leafletOf(view, "col-span-full")}
                      </Fragment>
                    ))}
                  </div>
                )
              );
            })}

            <div
              aria-hidden="true"
              className={cn(
                "absolute inset-x-0 bottom-0 h-3.5 bg-conc shadow-[0_5px_0_#00000038]",
                no === 1 && "desk:hidden",
              )}
            />
          </section>
        );
      })}
    </main>
  );
}
