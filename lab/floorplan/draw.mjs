// 도면 JSON → 모델에게 보여 줄 평면도 그림.
//   yarn node lab/floorplan/draw.mjs <id>   →  plans/<id>.json 을 읽어 plans/<id>.png
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import {
  DOOR_HEAD,
  WINDOW_HEAD,
  WINDOW_SILL,
  anchors,
  parsePlan,
  pointOn,
  walls,
} from "./plan.mjs";
import { writtenDims } from "./solvable.mjs";

const WIDTH = 1600;
const MAX_PLAN_HEIGHT = 1150;
const FIRST_ROW = 46; // 그림에서 첫 치수선까지(px)
const ROW_GAP = 60; // 치수선 줄 간격(px)
const EDGE = 48; // 마지막 치수선에서 그림 끝까지(px)
const LEGEND_LINE = 32;

const DIM = "#0b5cad";
const EXTENSION = "#6fa3d8";
const CENTER = "#e02020";
const ITEM = "#444";
// 글자가 선 위에 놓여도 읽히게 하는 흰 테
const HALO = `stroke="#fff" stroke-width="7" stroke-linejoin="round" paint-order="stroke"`;

export function drawSvg(plan) {
  const at = anchors(plan);
  const dims = writtenDims(plan).filter((d) => d.side !== "label");
  const maxX = Math.max(...plan.outer.map((p) => p[0]));
  const maxY = Math.max(...plan.outer.map((p) => p[1]));

  const rowOffset = (row) => FIRST_ROW + row * ROW_GAP;
  const margin = (side) => {
    const rows = dims.filter((d) => d.side === side).map((d) => d.row ?? 0);
    return rowOffset(Math.max(0, ...rows)) + EDGE;
  };
  // 왼쪽 아래 구석에는 원점 표시가 들어간다
  const left = Math.max(margin("left"), 150);
  const bottom = Math.max(margin("bottom"), 130);
  const [right, top] = [margin("right"), margin("top")];
  const scale = Math.min((WIDTH - left - right) / maxX, MAX_PLAN_HEIGHT / maxY);
  const x0 = left + (WIDTH - left - right - maxX * scale) / 2;
  const y0 = top + maxY * scale;
  const X = (x) => round(x0 + x * scale);
  const Y = (y) => round(y0 - y * scale);
  const P = ([x, y]) => `${X(x)},${Y(y)}`;

  const legend = legendLines(plan);
  const legendTop = Math.ceil(y0 + bottom);
  const height = legendTop + legend.length * LEGEND_LINE + 44;

  const out = [];
  const add = (...parts) => out.push(...parts);
  const line = ([x1, y1], [x2, y2], style) =>
    add(`<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" ${style}/>`);
  const text = (x, y, content, style = "") =>
    add(
      `<text x="${round(x)}" y="${round(y)}" ${style}>${escape(content)}</text>`,
    );
  const onPage = (p) => [X(p[0]), Y(p[1])];

  // 벽: 한 path 로 채워야 맞닿은 벽 사이에 흰 실금이 생기지 않는다
  const quads = walls(plan).map((w) => `M${w.corners.map(P).join("L")}Z`);
  add(`<path d="${quads.join("")}" fill="#000"/>`);

  for (const wall of walls(plan)) {
    for (const o of wall.openings) {
      const end = o.from + o.width;
      const corner = (s, t) => pointOn(wall, s, t);
      const gap = [
        corner(o.from, wall.lo),
        corner(end, wall.lo),
        corner(end, wall.hi),
        corner(o.from, wall.hi),
      ];
      add(
        `<polygon points="${gap.map(P).join(" ")}" fill="#fff" stroke="#fff" stroke-width="1.5"/>`,
      );
      if (o.kind === "door") {
        const hinge = corner(o.from, wall.hi);
        const leaf = corner(o.from, wall.hi + o.width);
        const latch = corner(end, wall.hi);
        const r = round(o.width * scale);
        add(
          `<path d="M${P(hinge)}L${P(leaf)}A${r},${r} 0 0 1 ${P(latch)}" fill="none" stroke="#777" stroke-width="1.5"/>`,
        );
      } else {
        const thickness = wall.hi - wall.lo;
        for (const k of [0, 0.38, 0.62, 1]) {
          const t = wall.lo + thickness * k;
          line(
            onPage(corner(o.from, t)),
            onPage(corner(end, t)),
            `stroke="#000" stroke-width="2"`,
          );
        }
      }
    }
  }

  for (const { a, b } of plan.inner) {
    line(
      onPage(a),
      onPage(b),
      `stroke="${CENTER}" stroke-width="2" stroke-dasharray="16 5 3 5"`,
    );
  }

  for (const f of plan.furniture) {
    add(
      `<rect x="${X(f.x)}" y="${Y(f.y + f.d)}" width="${round(f.w * scale)}" height="${round(f.d * scale)}" fill="#f1f1f1" stroke="${ITEM}" stroke-width="2"/>`,
    );
    const [cx, cy] = onPage([f.x + f.w / 2, f.y + f.d / 2]);
    text(
      cx,
      plan.measured ? cy : cy - 12,
      f.label,
      `font-size="19" font-weight="700" ${HALO}`,
    );
    if (!plan.measured) {
      text(cx, cy + 12, `${f.w}×${f.d}`, `font-size="19" ${HALO}`);
    }
  }

  for (const r of plan.rooms) {
    const [x, y] = onPage(r.at);
    text(x, y, r.label, `font-size="27" font-weight="700"`);
  }

  const labels = [];
  for (const d of dims) {
    const isX = d.axis === "x";
    const i = isX ? 0 : 1;
    const row = rowOffset(d.row ?? 0);
    // 치수선이 놓이는 자리(px)
    const lineAt = {
      top: Y(maxY) - row,
      bottom: Y(0) + row,
      left: X(0) - row,
      right: X(maxX) + row,
      in: isX ? Y(d.at) : X(d.at),
    }[d.side];
    const place = (along, across) => (isX ? [along, across] : [across, along]);
    const ends = [d.from, d.to].map((name) => {
      const along = isX ? X(at[name][0]) : Y(at[name][1]);
      const span = featureSpan(plan, name, i, at).map(isX ? Y : X);
      const near = Math.min(
        Math.max(lineAt, Math.min(...span)),
        Math.max(...span),
      );
      if (Math.abs(near - lineAt) > 1) {
        const past = lineAt + Math.sign(lineAt - near) * 9;
        line(
          place(along, near),
          place(along, past),
          `stroke="${EXTENSION}" stroke-width="1.5"`,
        );
      }
      return along;
    });
    const stroke = (color, width) =>
      `stroke="${color}" stroke-width="${width}"`;
    // 검은 벽 위를 지나는 자리에서도 보이게 흰 테를 두른다
    line(place(ends[0], lineAt), place(ends[1], lineAt), stroke("#fff", 6));
    line(place(ends[0], lineAt), place(ends[1], lineAt), stroke(DIM, 2));
    for (const along of ends) {
      const [x, y] = place(along, lineAt);
      line([x - 7, y + 7], [x + 7, y - 7], stroke("#fff", 7));
      line([x - 7, y + 7], [x + 7, y - 7], stroke(DIM, 3));
    }
    const value = Math.round(Math.abs(at[d.to][i] - at[d.from][i]));
    labels.push([...place((ends[0] + ends[1]) / 2, lineAt), String(value)]);
  }
  for (const [x, y, value] of labels) {
    text(x, y, value, `font-size="22" fill="${DIM}" ${HALO}`);
  }

  const [sx, sy] = onPage(plan.start);
  add(`<circle cx="${sx}" cy="${sy}" r="8" fill="#0a7d2c"/>`);
  text(
    sx + 16,
    sy,
    plan.measured ? "START" : `START (${plan.start.join(", ")})`,
    `font-size="20" font-weight="700" fill="#0a7d2c" text-anchor="start" ${HALO}`,
  );

  // 원점과 축 방향
  const [ox, oy] = [X(0), Y(0)];
  add(
    `<circle cx="${ox}" cy="${oy}" r="9" fill="none" stroke="#8a2be2" stroke-width="3"/>`,
  );
  const [ax, ay] = [40, oy + 104];
  add(
    `<path d="M${ax},${ay - 42}V${ay}H${ax + 42}M${ax - 6},${ay - 34}L${ax},${ay - 44}L${ax + 6},${ay - 34}M${ax + 34},${ay - 6}L${ax + 44},${ay}L${ax + 34},${ay + 6}" fill="none" stroke="#8a2be2" stroke-width="2.5"/>`,
  );
  const violet = `font-size="19" font-weight="700" fill="#8a2be2"`;
  text(ax, ay - 56, "y", violet);
  text(ax + 56, ay, "x", violet);
  text(ox - 14, oy + 22, "원점 (0, 0)", `${violet} text-anchor="end"`);

  add(
    `<rect x="30" y="${legendTop}" width="${WIDTH - 60}" height="${height - legendTop - 16}" fill="#fafafa" stroke="#999" stroke-width="1.5"/>`,
  );
  legend.forEach((content, i) => {
    text(
      52,
      legendTop + 14 + LEGEND_LINE * (i + 0.5),
      content,
      `font-size="20" text-anchor="start"`,
    );
  });

  return [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${WIDTH}" height="${height}" viewBox="0 0 ${WIDTH} ${height}" font-family="'Apple SD Gothic Neo','Noto Sans KR','Malgun Gothic',sans-serif" text-anchor="middle" dominant-baseline="central" fill="#000">`,
    `<rect width="${WIDTH}" height="${height}" fill="#fff"/>`,
    ...out,
    "</svg>",
  ].join("\n");
}

export async function drawPng(plan, outPath) {
  const { chromium } = await import("@playwright/test");
  const svg = drawSvg(plan);
  const height = Number(svg.match(/height="(\d+)"/)[1]);
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({ viewport: { width: WIDTH, height } });
    await page.setContent(
      `<!doctype html><style>body{margin:0}svg{display:block}</style>${svg}`,
    );
    await page.screenshot({ path: outPath });
  } finally {
    await browser.close();
  }
}

const round = (v) => Math.round(v * 100) / 100;
const escape = (s) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

function legendLines(plan) {
  return [
    `단위 mm · 천장 ${plan.ceiling} · 문 머리 ${DOOR_HEAD} (문은 바닥부터 뚫림) · 창턱 ${WINDOW_SILL} · 창 머리 ${WINDOW_HEAD}`,
    `벽 두께: 바깥벽 ${plan.outerThickness} · 안벽 ${plan.innerThickness}   |   검은 띠 = 벽 · 빈틈과 호 = 문 · 겹선 = 창 · 회색 상자 = 가구`,
    plan.measured
      ? `파란 숫자는 집 바깥면의 전체 길이다 · 나머지 길이는 그림에서 재어 구한다 (그림은 어디서나 축척이 같다)`
      : `치수의 기준: 바깥벽은 바깥면 · 안벽은 중심선(빨간 일점쇄선) · 문과 창은 뚫린 자리의 양 끝 · 가구는 상자의 변`,
    `안벽 중심선은 맞닿은 벽의 두께 가운데까지 이어진다 · 비스듬해 보이는 벽 말고는 모두 정확히 가로·세로다`,
    plan.measured
      ? `빨간 일점쇄선 = 안벽의 중심선 · 벽에 붙여 그린 가구는 벽과 틈이 없다 · 가구는 회색 상자의 변까지다`
      : `가구 이름 아래 숫자 = 가로(x)×세로(y) · 벽에 붙여 그린 가구는 벽과 틈이 없다 · 괄호 (x, y) = 원점에서 잰 자리`,
  ];
}

// 그 점이 나타내는 선(벽면·개구부 옆면·가구 변)이 치수와 직각인 축에서 차지하는 구간.
// 치수 보조선은 이 구간에서 가장 가까운 자리에서 시작한다.
function featureSpan(plan, name, i, at) {
  const across = 1 - i;
  const [id] = name.split(".");
  const item = plan.furniture.find((f) => f.id === id);
  if (item) {
    const from = [item.x, item.y][across];
    return [from, from + [item.w, item.d][across]];
  }
  const points = [at[name]];
  for (const wall of walls(plan)) {
    const o = wall.openings.find((w) => w.id === id);
    if (o) {
      const s = name.endsWith(".start") ? o.from : o.from + o.width;
      return [wall.lo, wall.hi].map((t) => pointOn(wall, s, t)[across]);
    }
    if (wall.u[i] === 0 && wall.ends.includes(name))
      points.push(wall.a, wall.b);
  }
  return points.map((p) => p[across]);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const id = process.argv[2];
  if (!id)
    throw new Error("쓰는 법: yarn node lab/floorplan/draw.mjs <도면 id>");
  const file = (ext) =>
    fileURLToPath(new URL(`./plans/${id}.${ext}`, import.meta.url));
  await drawPng(
    parsePlan(JSON.parse(readFileSync(file("json"), "utf8"))),
    file("png"),
  );
  console.log(file("png"));
}
