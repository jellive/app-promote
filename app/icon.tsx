import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";

export const size = { width: 64, height: 64 };
export const contentType = "image/png";

/** 옥상 간판의 첫 글자 */
export default async function Icon() {
  return new ImageResponse(
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        background: "#e4002b",
        color: "#ffffff",
        fontFamily: "roof",
        fontSize: 60,
        lineHeight: 1,
        paddingTop: 10,
      }}
    >
      J
    </div>,
    {
      ...size,
      fonts: [
        {
          name: "roof",
          data: await readFile(join(process.cwd(), "app/fonts/roof.woff")),
        },
      ],
    },
  );
}
