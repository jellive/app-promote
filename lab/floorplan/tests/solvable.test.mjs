import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { parsePlan } from "../plan.mjs";
import { undetermined } from "../solvable.mjs";

const practice = parsePlan(
  JSON.parse(
    readFileSync(new URL("../plans/practice.json", import.meta.url), "utf8"),
  ),
);

const dim = (axis, from, to, side = axis === "x" ? "bottom" : "left") => ({
  axis,
  from,
  to,
  side,
});
const roomJson = {
  id: "room",
  ceiling: 2400,
  outerThickness: 200,
  innerThickness: 120,
  outer: [
    [0, 0],
    [5000, 0],
    [5000, 4000],
    [0, 4000],
  ],
  inner: [{ id: "w1", a: [2000, 100], b: [3000, 3900] }],
  openings: [
    { id: "d1", kind: "door", wall: "o0", from: 500, width: 900 },
    { id: "d2", kind: "door", wall: "w1", from: 1000, width: 900 },
  ],
  furniture: [{ id: "desk", label: "책상", x: 3800, y: 1200, w: 1000, d: 600 }],
  rooms: [],
  start: [1000, 1000],
  dims: [
    dim("x", "outer.0", "outer.1"),
    dim("y", "outer.0", "outer.3"),
    dim("x", "outer.0", "d1.start"),
    dim("x", "d1.start", "d1.end"),
    dim("x", "outer.0", "w1.a"),
    dim("x", "outer.3", "w1.b", "top"),
    dim("y", "outer.0", "d2.start"),
    dim("x", "w1.a", "d2.end"),
    dim("y", "outer.1", "desk.min", "right"),
  ],
};
const without = (from, to) => {
  const dims = roomJson.dims.filter((d) => d.from !== from || d.to !== to);
  assert.equal(dims.length, roomJson.dims.length - 1);
  return undetermined(parsePlan({ ...roomJson, dims }));
};

test("필요한 치수가 다 있으면 빈 배열", () => {
  assert.deepEqual(undetermined(parsePlan(roomJson)), []);
});

test("치수 하나를 빼면 그 좌표 이름이 나온다", () => {
  assert.deepEqual(without("outer.0", "outer.3"), [
    "outer.2.y",
    "outer.3.y",
    "w1.b.y",
    "d2.start.x",
    "d2.end.y",
  ]);
  // 문 자리는 문 너비만으로는 정해지지 않는다
  assert.deepEqual(without("outer.0", "d1.start"), ["d1.start.x", "d1.end.x"]);
  assert.deepEqual(without("d1.start", "d1.end"), ["d1.end.x"]);
  assert.deepEqual(without("outer.1", "desk.min"), [
    "desk.min.y",
    "desk.max.y",
  ]);
});

test("비스듬한 벽은 끝점의 x·y 가 다 있어야 그 위의 문도 정해진다", () => {
  assert.deepEqual(without("outer.3", "w1.b"), [
    "w1.b.x",
    "d2.start.x",
    "d2.end.y",
  ]);
  // 벽이 정해져도 벽 위의 자리는 치수가 있어야 한다
  assert.deepEqual(without("outer.0", "d2.start"), [
    "d2.start.x",
    "d2.start.y",
  ]);
});

test("좌표가 우연히 같아도 치수나 닿은 벽이 없으면 정해지지 않는다", () => {
  // 책상 왼쪽 변이 문 끝(x = 1400)과 나란하지만 벽에서는 떨어져 있다
  const furniture = [{ ...roomJson.furniture[0], x: 1400, w: 700 }];
  assert.deepEqual(undetermined(parsePlan({ ...roomJson, furniture })), [
    "desk.min.x",
    "desk.max.x",
  ]);
});

test("맞닿은 벽의 두께 가운데에서 끝나지 않는 안벽은 끝점을 알 수 없다", () => {
  const inner = [{ id: "w1", a: [2000, 50], b: [3000, 3900] }];
  assert.ok(undetermined(parsePlan({ ...roomJson, inner })).includes("w1.a.y"));
});

test("practice 도면은 풀 수 있다", () => {
  assert.deepEqual(undetermined(practice), []);
});
