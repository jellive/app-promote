import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { drawSvg } from "../draw.mjs";
import { anchors, parsePlan } from "../plan.mjs";
import { writtenDims } from "../solvable.mjs";

const practice = parsePlan(
  JSON.parse(
    readFileSync(new URL("../plans/practice.json", import.meta.url), "utf8"),
  ),
);
const textsOf = (plan) =>
  [...drawSvg(plan).matchAll(/<text[^>]*>([^<]*)<\/text>/g)].map((m) => m[1]);

test("undetermined 가 근거로 쓰는 치수는 모두 그림에 글자로 있다", () => {
  const texts = textsOf(practice);
  const at = anchors(practice);
  const unread = [...texts];
  for (const d of writtenDims(practice).filter((w) => w.side !== "label")) {
    const i = d.axis === "x" ? 0 : 1;
    const value = String(Math.abs(at[d.to][i] - at[d.from][i]));
    const found = unread.indexOf(value);
    assert.notEqual(found, -1, `${d.axis} ${d.from} → ${d.to} = ${value}`);
    unread.splice(found, 1);
  }
  for (const f of practice.furniture) {
    assert.ok(texts.includes(f.label), f.label);
    assert.ok(texts.includes(`${f.w}×${f.d}`), f.id);
  }
  assert.ok(texts.includes(`START (${practice.start.join(", ")})`));
});

test("치수를 하나 빼면 그림에서도 그 글자가 하나 준다", () => {
  const less = parsePlan({ ...practice, dims: practice.dims.slice(1) });
  assert.equal(textsOf(less).length, textsOf(practice).length - 1);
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
