import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { drawSvg } from "../draw.mjs";
import { anchors, parsePlan } from "../plan.mjs";
import { writtenDims } from "../solvable.mjs";

const read = (id) =>
  parsePlan(
    JSON.parse(
      readFileSync(new URL(`../plans/${id}.json`, import.meta.url), "utf8"),
    ),
  );
const practice = read("practice");
const without = (k) =>
  parsePlan({ ...practice, dims: practice.dims.filter((_, i) => i !== k) });

const numbers = (match) => match.slice(1, 5).map(Number);
const readSvg = (svg) => {
  const [width, height] = svg
    .match(/viewBox="0 0 (\d+) (\d+)"/)
    .slice(1)
    .map(Number);
  const wallPath = svg.match(/<path d="([^"]+)" fill="#000"/)[1];
  const corners = [...wallPath.matchAll(/([\d.]+),([\d.]+)/g)].map((m) => [
    Number(m[1]),
    Number(m[2]),
  ]);
  const [xs, ys] = [corners.map((c) => c[0]), corners.map((c) => c[1])];
  return {
    width,
    height,
    house: {
      left: Math.min(...xs),
      right: Math.max(...xs),
      top: Math.min(...ys),
      bottom: Math.max(...ys),
    },
    lines: [
      ...svg.matchAll(
        /<line x1="([-\d.]+)" y1="([-\d.]+)" x2="([-\d.]+)" y2="([-\d.]+)"/g,
      ),
    ].map(numbers),
    texts: [
      ...svg.matchAll(
        /<text x="([-\d.]+)" y="([-\d.]+)"[^>]*>([^<]*)<\/text>/g,
      ),
    ].map((m) => ({ x: Number(m[1]), y: Number(m[2]), content: m[3] })),
  };
};
const textsOf = (plan) => readSvg(drawSvg(plan)).texts.map((t) => t.content);

// 치수마다 제자리(잰 두 점 사이, side 가 말하는 쪽)에 치수선이 있고 그 가운데에 숫자가 있는지 본다.
// 어긋난 치수를 돌려준다.
const misplaced = (plan, svg) => {
  const { width, height, house, lines, texts } = readSvg(svg);
  const at = anchors(plan);
  const scale =
    (house.right - house.left) / Math.max(...plan.outer.map((p) => p[0]));
  const px = (x) => house.left + x * scale;
  const py = (y) => house.bottom - y * scale;
  const close = (p, q, tolerance = 1) => Math.abs(p - q) <= tolerance;
  const inside = (x, y) => x > 0 && x < width && y > 0 && y < height;
  return plan.dims.filter((d) => {
    const isX = d.axis === "x";
    const [from, to] = [d.from, d.to].map((name) =>
      isX ? px(at[name][0]) : py(at[name][1]),
    );
    const isOnSide = {
      top: (v) => v < house.top - 10,
      bottom: (v) => v > house.bottom + 10,
      left: (v) => v < house.left - 10,
      right: (v) => v > house.right + 10,
      in: (v) => close(v, isX ? py(d.at) : px(d.at)),
    }[d.side];
    const line = lines.find(([x1, y1, x2, y2]) => {
      const [a, b, c, e] = isX ? [x1, x2, y1, y2] : [y1, y2, x1, x2];
      return (
        close(a, from) &&
        close(b, to) &&
        close(c, e, 0) &&
        isOnSide(c) &&
        inside(x1, y1) &&
        inside(x2, y2)
      );
    });
    if (!line) return true;
    const [mx, my] = [(line[0] + line[2]) / 2, (line[1] + line[3]) / 2];
    const i = isX ? 0 : 1;
    const value = String(Math.abs(at[d.to][i] - at[d.from][i]));
    return !texts.some(
      (t) => t.content === value && close(t.x, mx, 4) && close(t.y, my, 4),
    );
  });
};

test("치수마다 제자리에 치수선이 있고 그 가운데에 그 숫자가 있다", () => {
  assert.equal(practice.dims.length, 22);
  assert.deepEqual(misplaced(practice, drawSvg(practice)), []);
});

test("두 숫자의 자리가 바뀌면 알아챈다", () => {
  const svg = drawSvg(practice);
  const swapped = svg.replace(/>(2300|3800)<\/text>/g, (_, value) =>
    value === "2300" ? ">3800</text>" : ">2300</text>",
  );
  assert.notEqual(swapped, svg);
  assert.equal(misplaced(practice, swapped).length, 3);
});

test("undetermined 가 근거로 쓰는 이름표 치수도 그림에 있다", () => {
  const texts = textsOf(practice);
  const labels = writtenDims(practice).filter((d) => d.side === "label");
  assert.equal(labels.length, 2 * practice.furniture.length + 2);
  for (const f of practice.furniture) {
    assert.ok(texts.includes(f.label), f.label);
    assert.ok(texts.includes(`${f.w}×${f.d}`), f.id);
  }
  assert.ok(texts.includes(`START (${practice.start.join(", ")})`));
});

test("치수 하나를 빼면 그림에서 그 숫자만 사라진다", () => {
  const at = anchors(practice);
  const before = textsOf(practice).sort();
  practice.dims.forEach((d, k) => {
    const less = without(k);
    const svg = drawSvg(less);
    const gone = [...before];
    for (const t of readSvg(svg).texts) {
      const i = gone.indexOf(t.content);
      assert.notEqual(i, -1, `새로 생긴 글자 ${t.content}`);
      gone.splice(i, 1);
    }
    const i = d.axis === "x" ? 0 : 1;
    assert.deepEqual(gone, [String(Math.abs(at[d.to][i] - at[d.from][i]))]);
    // 같은 숫자가 여럿일 때 엉뚱한 것이 빠지지 않았는지는 남은 치수의 자리로 안다
    assert.deepEqual(misplaced(less, svg), []);
  });
});

test("범례에 높이·두께와 치수를 재는 기준이 있다", () => {
  const texts = textsOf(practice).join("\n");
  for (const word of [
    "천장 2400",
    "문 머리 2100",
    "창턱 900",
    "창 머리 2100",
    "바깥벽 200",
    "안벽 120",
    "바깥면",
    "중심선",
    "양 끝",
    "원점",
  ]) {
    assert.ok(texts.includes(word), word);
  }
});

test("재서 푸는 도면에는 전체 길이와 범례 말고 답이 되는 숫자가 없다", () => {
  const plan = read("practice-3");
  const svg = drawSvg(plan);
  assert.deepEqual(misplaced(plan, svg), []);
  const texts = textsOf(plan);
  const withNumber = texts.filter((t) => /\d/.test(t));
  const legend = withNumber.filter((t) => /천장|벽 두께/.test(t));
  assert.equal(legend.length, 2);
  assert.deepEqual(
    withNumber.filter((t) => !legend.includes(t)).sort(),
    ["12800", "9600", "원점 (0, 0)"].sort(),
  );
  assert.ok(texts.includes("START"));
  assert.ok(plan.furniture.every((f) => texts.includes(f.label)));
  assert.ok(texts.some((t) => t.includes("그림에서 재")));
  assert.ok(!textsOf(practice).some((t) => t.includes("그림에서 재")));
});
