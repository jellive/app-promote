// 화면에 쓰는 글자만 남긴 글꼴을 app/fonts 에 만든다. 원본은 고정한 google/fonts 커밋에서 받는다.
//   yarn node scripts/build-fonts.mjs
// 글을 고쳐 새 글자가 생기면 다시 돌린다. 빠진 글자는 __tests__/fonts.test.tsx 가 알려 준다.
import { globSync } from "node:fs";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import subsetFont from "subset-font";
import { shops } from "../data/shops.ts";

const SOURCE =
  "https://raw.githubusercontent.com/google/fonts/d50d12f162efc7bde4ce60f64b03949c56c9f317/ofl";
const ROOT = new URL("../", import.meta.url);
const OUT = new URL("app/fonts/", ROOT);

const ASCII = Array.from({ length: 95 }, (_, i) =>
  String.fromCharCode(32 + i),
).join("");

// 본문과 제목: 화면을 만드는 파일에 나오는 글자 전부. 따옴표는 &lsquo; 처럼 이름으로 적은 곳이 있다
let body = `${ASCII}‘’“”`;
for (const path of globSync("{app,components,data,lib}/**/*.{ts,tsx,json}", {
  cwd: ROOT,
  exclude: (name) => name === "fonts",
})) {
  body += await readFile(new URL(path, ROOT), "utf8");
}

// 간판: 그 글꼴을 쓰는 가게의 이름만
const namesIn = (font) =>
  shops
    .filter(({ look }) => look?.font === font)
    .map(({ name }) => name)
    .join("");
// 옥상 글꼴은 간판 말고도 이 글자들에 쓴다
const ROOF_WORDS =
  "Jell 이력서 블로그 연락 임대 찾는 가게가 없다면 건물로 돌아가기 빈 유한군 개인정보 처리방침 평면도 한 장으로 3D 방 만들기";

const FONTS = [
  ["body-500", "gothica1/GothicA1-Medium.ttf", body],
  ["body-700", "gothica1/GothicA1-Bold.ttf", body],
  ["sign", "dohyeon/DoHyeon-Regular.ttf", body],
  [
    "roof",
    "blackhansans/BlackHanSans-Regular.ttf",
    namesIn("roof") + ROOF_WORDS,
  ],
  ["jua", "jua/Jua-Regular.ttf", namesIn("jua")],
  ["yeon", "yeonsung/YeonSung-Regular.ttf", namesIn("yeon")],
  ["bagel", "bagelfatone/BagelFatOne-Regular.ttf", namesIn("bagel")],
  ["gugi", "gugi/Gugi-Regular.ttf", namesIn("gugi")],
  ["song", "songmyung/SongMyung-Regular.ttf", namesIn("song")],
  ["kirang", "kiranghaerang/KirangHaerang-Regular.ttf", namesIn("kirang")],
];
// 공유 그림을 그리는 satori 는 woff2 를 읽지 못한다
const FOR_IMAGES = ["roof", "sign", "jua", "bagel", "kirang", "body-700"];

const sorted = (text) =>
  [...new Set(text)]
    .filter((char) => char >= " ")
    .sort()
    .join("");

await mkdir(OUT, { recursive: true });
const charsets = {};
let total = 0;
for (const [name, path, text] of FONTS) {
  const response = await fetch(`${SOURCE}/${path}`);
  if (!response.ok) throw new Error(`${path}: ${response.status}`);
  const source = Buffer.from(await response.arrayBuffer());
  const chars = sorted(text);
  charsets[name] = chars;
  const woff2 = await subsetFont(source, chars, { targetFormat: "woff2" });
  await writeFile(new URL(`${name}.woff2`, OUT), woff2);
  total += woff2.length;
  console.log(name, chars.length, "자", woff2.length, "B");
  if (FOR_IMAGES.includes(name)) {
    await writeFile(
      new URL(`${name}.woff`, OUT),
      await subsetFont(source, chars, { targetFormat: "woff" }),
    );
  }
}
await writeFile(
  new URL("charsets.json", OUT),
  `${JSON.stringify(charsets, null, 2)}\n`,
);
console.log("합계", total, "B");
