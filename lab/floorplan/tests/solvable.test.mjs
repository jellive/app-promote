import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { parsePlan } from "../plan.mjs";
import { undetermined } from "../solvable.mjs";

const read = (id) =>
  parsePlan(
    JSON.parse(
      readFileSync(new URL(`../plans/${id}.json`, import.meta.url), "utf8"),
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
  inner: [
    { id: "w1", a: [2000, 100], b: [3000, 3900] },
    { id: "w2", a: [2500, 2000], b: [4900, 2000] },
  ],
  openings: [{ id: "d1", kind: "door", wall: "o0", from: 500, width: 900 }],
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
    dim("y", "outer.1", "w2.b", "right"),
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
    "w2.a.x",
  ]);
  // 문 자리는 문 너비만으로는 정해지지 않는다
  assert.deepEqual(without("outer.0", "d1.start"), ["d1.start.x", "d1.end.x"]);
  assert.deepEqual(without("d1.start", "d1.end"), ["d1.end.x"]);
  assert.deepEqual(without("outer.1", "desk.min"), [
    "desk.min.y",
    "desk.max.y",
  ]);
});

test("비스듬한 벽은 끝점의 x·y 가 다 있어야 거기 닿은 벽의 끝도 정해진다", () => {
  assert.deepEqual(without("outer.3", "w1.b"), ["w1.b.x", "w2.a.x"]);
  // 비스듬한 벽이 정해져도 그 위 어디에 닿는지는 치수가 있어야 한다
  assert.deepEqual(without("outer.1", "w2.b"), ["w2.a.x", "w2.a.y", "w2.b.y"]);
});

test("좌표가 우연히 같아도 치수나 닿은 벽이 없으면 정해지지 않는다", () => {
  // 책상 왼쪽 변이 문 끝(x = 1400)과 나란하지만 벽에서는 떨어져 있다
  const furniture = [{ ...roomJson.furniture[0], x: 1400, w: 700 }];
  assert.deepEqual(undetermined(parsePlan({ ...roomJson, furniture })), [
    "desk.min.x",
    "desk.max.x",
  ]);
});

test("가구는 벽에 100mm 이상 닿아야 붙은 것이고, 문 자리는 벽이 아니다", () => {
  // 책상(y 1200~1800)은 오른쪽 벽 o1 에 붙어 있어 x 를 안다
  const withOpening = (kind, from) =>
    undetermined(
      parsePlan({
        ...roomJson,
        openings: [
          ...roomJson.openings,
          { id: "gap", kind, wall: "o1", from, width: 600 },
        ],
        dims: [
          ...roomJson.dims,
          dim("y", "outer.1", "gap.start", "right"),
          dim("y", "gap.start", "gap.end", "right"),
        ],
      }),
    );
  const unknown = ["desk.min.x", "desk.max.x"];
  assert.deepEqual(withOpening("door", 1200), unknown); // 문 자리에만 닿음
  assert.deepEqual(withOpening("door", 1299), unknown); // 벽에 99mm 닿음
  assert.deepEqual(withOpening("door", 1300), []); // 벽에 100mm 닿음
  assert.deepEqual(withOpening("window", 1200), []); // 창 자리에는 벽 테두리가 보인다
});

test("재서 푸는 도면은 가로·세로 전체 길이가 있어야 축척을 안다", () => {
  const [width, height] = roomJson.dims;
  const names = (dims) =>
    undetermined(parsePlan({ ...roomJson, measured: true, dims }));
  assert.deepEqual(names([width, height]), []);
  assert.ok(names([width]).includes("w1.a.x"));
  assert.ok(names([height]).includes("w1.a.x"));
  // 전체가 아닌 길이는 축척을 재기에 짧다
  assert.ok(names([dim("x", "outer.0", "d1.start"), height]).length > 0);
});

for (const id of ["practice", "practice-2", "practice-3", "a", "b", "c"]) {
  test(`${id} 도면은 풀 수 있다`, () => {
    assert.deepEqual(undetermined(read(id)), []);
  });
}
