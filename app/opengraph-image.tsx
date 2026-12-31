import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import { shopsOnFloor, type SignFont, type SignShop } from "@/data/shops";

export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export const alt =
  "상가 건물 옥상에 걸린 Jell 간판. 앱, 웹, 3D, 게임 만드는 풀스택 개발자";

const font = (name: string) =>
  readFile(join(process.cwd(), "app/fonts", `${name}.woff`));

/** satori 는 repeating-linear-gradient 의 px 눈금을 그대로 그리지 못해 타일을 SVG 로 깐다 */
const TILE = `data:image/svg+xml,${encodeURIComponent(
  '<svg xmlns="http://www.w3.org/2000/svg" width="49" height="15"><path fill="#7d3a24" d="M0 0h49v15H0z"/><path fill="#a9583f" d="M0 0h47v13H0z"/></svg>',
)}`;

function Sign({ shop, height }: { shop: SignShop; height: number }) {
  const { bg, fg, font: face, size: letter, grow = 1 } = shop.look;
  return (
    <div
      style={{
        flexGrow: grow,
        flexBasis: 0,
        height,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        background: bg,
        color: fg,
        fontFamily: face,
        fontSize: letter * 1.15,
        borderBottom: "8px solid #00000040",
      }}
    >
      {shop.name}
    </div>
  );
}

export default async function Image() {
  const signs = shopsOnFloor(2).filter(
    (shop): shop is SignShop =>
      shop.kind === "sign" && shop.id !== "couple-planner",
  );
  const fronts = shopsOnFloor(1) as SignShop[];
  const faces: SignFont[] = ["roof", "sign", "jua", "bagel", "kirang"];

  return new ImageResponse(
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        background: "#8ec9ea",
        paddingTop: 30,
      }}
    >
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          background: "#ffffff",
          border: "10px solid #d4d8da",
          padding: "8px 48px 16px",
        }}
      >
        <div
          style={{
            fontFamily: "roof",
            fontSize: 140,
            lineHeight: 0.95,
            color: "#e4002b",
          }}
        >
          Jell
        </div>
        <div style={{ fontFamily: "sign", fontSize: 40, color: "#0a3a8c" }}>
          앱, 웹, 3D, 게임 만드는 풀스택 개발자
        </div>
      </div>
      <div
        style={{
          display: "flex",
          width: 520,
          height: 26,
          justifyContent: "space-between",
        }}
      >
        {[0, 1, 2, 3, 4, 5, 6].map((leg) => (
          <div key={leg} style={{ width: 8, background: "#5b6166" }} />
        ))}
      </div>
      <div
        style={{
          flexGrow: 1,
          width: 1120,
          display: "flex",
          flexDirection: "column",
          gap: 16,
          padding: "20px 20px 0",
          borderTop: "12px solid #c9c6bf",
          backgroundImage: `url("${TILE}")`,
          backgroundRepeat: "repeat",
        }}
      >
        <div style={{ display: "flex", gap: 14 }}>
          {signs.map((shop) => (
            <Sign key={shop.id} shop={shop} height={112} />
          ))}
        </div>
        <div style={{ display: "flex", gap: 14 }}>
          {fronts.map((shop) => (
            <Sign key={shop.id} shop={shop} height={138} />
          ))}
        </div>
      </div>
    </div>,
    {
      ...size,
      fonts: await Promise.all(
        faces.map(async (name) => ({ name, data: await font(name) })),
      ),
    },
  );
}
