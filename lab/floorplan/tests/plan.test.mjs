import assert from "node:assert/strict";
import { test } from "node:test";
import { isSolid, parsePlan, truthFaces, wallQuads } from "../plan.mjs";

const HEIGHTS = [0.3, 1.2, 2.25];

// 4000×3000 사각형 방, 바깥벽 200, 아래 변(o0)에 문 하나
const boxJson = {
  id: "box",
  ceiling: 2400,
  outerThickness: 200,
  innerThickness: 120,
  outer: [
    [0, 0],
    [4000, 0],
    [4000, 3000],
    [0, 3000],
  ],
  inner: [],
  openings: [{ id: "d1", kind: "door", wall: "o0", from: 1000, width: 900 }],
  furniture: [],
  rooms: [{ id: "room", label: "방", at: [2000, 1500] }],
  start: [2000, 1000],
  dims: [],
};
const box = parsePlan(boxJson);
const withBox = (over) => parsePlan({ ...boxJson, ...over });

const near = (faces, x, z, r) =>
  faces.filter((p) => Math.hypot(p.x - x, p.z - z) <= r);
const isBoundary = (plan, { x, z }, h) => {
  const around = Array.from({ length: 16 }, (_, i) => {
    const angle = (i * Math.PI) / 8;
    return isSolid(
      plan,
      x + 0.03 * Math.cos(angle),
      z + 0.03 * Math.sin(angle),
      h,
    );
  });
  return around.includes(true) && around.includes(false);
};

test("벽 속·빈 곳·문 자리를 가른다", () => {
  assert.equal(isSolid(box, 0.1, -1.5, 1.2), true); // 왼쪽 벽 속
  assert.equal(isSolid(box, 2.0, -1.5, 1.2), false); // 방 가운데
  assert.equal(isSolid(box, 1.45, -0.1, 1.2), false); // 문 자리, 문 높이
  assert.equal(isSolid(box, 1.45, -0.1, 2.25), true); // 문 위 벽
  assert.equal(isSolid(box, 0.95, -0.1, 1.2), true); // 문 왼쪽 벽
  assert.equal(isSolid(box, 1.95, -0.1, 1.2), true); // 문 오른쪽 벽
  assert.equal(isSolid(box, 0.1, -1.5, 2.5), false); // 천장 위
  assert.equal(isSolid(box, -0.1, -1.5, 1.2), false); // 집 밖
});

test("창문은 창턱 아래가 막혀 있다", () => {
  const plan = withBox({
    openings: [
      { id: "win1", kind: "window", wall: "o0", from: 1000, width: 900 },
    ],
  });
  assert.equal(isSolid(plan, 1.45, -0.1, 0.3), true);
  assert.equal(isSolid(plan, 1.45, -0.1, 1.2), false);
  assert.equal(isSolid(plan, 1.45, -0.1, 2.25), true);
});

test("from 은 벽이 시작하는 꼭짓점에서 잰다", () => {
  // o2 는 (4000,3000) → (0,3000) 으로 가므로 from 500 은 x = 3500 이다
  const plan = withBox({
    openings: [{ id: "d1", kind: "door", wall: "o2", from: 500, width: 900 }],
  });
  assert.equal(isSolid(plan, 3.05, -2.9, 1.2), false);
  assert.equal(isSolid(plan, 0.95, -2.9, 1.2), true);
});

test("ㄱ자 바깥벽은 모서리까지 빈틈없이 두께만큼만 차 있다", () => {
  const plan = withBox({
    outer: [
      [0, 0],
      [4000, 0],
      [4000, 2000],
      [2500, 2000],
      [2500, 3000],
      [0, 3000],
    ],
    openings: [],
  });
  const inside = (x, y, t) =>
    x > t &&
    y > t &&
    x < 4000 - t &&
    y < 3000 - t &&
    (x < 2500 - t || y < 2000 - t);
  for (let x = -95; x < 4100; x += 10) {
    for (let y = -95; y < 3100; y += 10) {
      const expected = inside(x, y, 0) && !inside(x, y, 200);
      assert.equal(
        isSolid(plan, x / 1000, -y / 1000, 1.2),
        expected,
        `(${x}, ${y})`,
      );
    }
  }
});

test("wallQuads 는 벽마다 네 꼭짓점을 장면 좌표(m)로 낸다", () => {
  const plan = withBox({
    inner: [{ id: "w1", a: [2000, 100], b: [2000, 2900] }],
    openings: [],
    start: [1000, 1000],
    rooms: [],
  });
  const quads = Object.fromEntries(
    wallQuads(plan).map((q) => [q.id, q.corners]),
  );
  assert.deepEqual(Object.keys(quads), ["o0", "o1", "o2", "o3", "w1"]);
  const rounded = (corners) =>
    corners.map((c) => c.map((v) => Math.round(v * 1000) + 0));
  assert.deepEqual(rounded(quads.o0), [
    [0, 0],
    [4000, 0],
    [3800, -200],
    [200, -200],
  ]);
  assert.deepEqual(rounded(quads.w1), [
    [2060, -100],
    [2060, -2900],
    [1940, -2900],
    [1940, -100],
  ]);
});

const slanted = withBox({
  inner: [
    { id: "w1", a: [2500, 100], b: [3300, 2900] },
    { id: "w2", a: [100, 1500], b: [2900, 1500] },
  ],
  openings: [
    { id: "d1", kind: "door", wall: "o0", from: 1000, width: 900 },
    { id: "win1", kind: "window", wall: "o3", from: 300, width: 900 },
    { id: "d2", kind: "door", wall: "w2", from: 800, width: 900 },
  ],
  rooms: [],
});

test("겉면 표본은 모두 벽과 빈 곳의 경계에 있다", () => {
  for (const h of HEIGHTS) {
    const faces = truthFaces(slanted, h);
    assert.ok(faces.length > 0);
    for (const p of faces) {
      assert.ok(isBoundary(slanted, p, h), `h=${h} (${p.x}, ${p.z}) ${p.wall}`);
    }
  }
});

test("벽과 빈 곳이 바뀌는 자리마다 겉면 표본이 있다", () => {
  const step = 0.02;
  // 집의 안팎 둘레에서 개구부(문·창 900 씩, 양면)를 뺀 길이만 쳐도 이만큼은 바뀐다
  const atLeast = (2 * (4 + 3) + 2 * (3.6 + 2.6) - 4 * 0.9) / step;
  for (const h of HEIGHTS) {
    const faces = truthFaces(slanted, h);
    let changes = 0;
    for (let x = -0.05; x < 4.1; x += step) {
      for (let z = 0.05; z > -3.1; z -= step) {
        const here = isSolid(slanted, x, z, h);
        for (const [dx, dz] of [
          [step, 0],
          [0, -step],
        ]) {
          if (isSolid(slanted, x + dx, z + dz, h) === here) continue;
          changes++;
          const [mx, mz] = [x + dx / 2, z + dz / 2];
          assert.ok(
            near(faces, mx, mz, 0.03).length > 0,
            `h=${h} (${mx.toFixed(3)}, ${mz.toFixed(3)})`,
          );
        }
      }
    }
    assert.ok(changes >= atLeast, `h=${h} ${changes} < ${atLeast}`);
  }
});

test("겉면 표본은 자기 벽의 이름을 단다", () => {
  const faces = truthFaces(slanted, 1.2);
  for (const [x, z, wall] of [
    [3.5, 0, "o0"],
    [3.5, -0.2, "o0"],
    [1.0, -0.1, "o0"], // 문 옆면
    [4, -1.5, "o1"],
    [3.8, -1.5, "o1"],
    [2, -3, "o2"],
    [2, -2.8, "o2"],
    [0, -1, "o3"],
    [0.2, -1, "o3"],
    [0.1, -2.7, "o3"], // 창 옆면
    [0.5, -1.44, "w2"],
    [0.5, -1.56, "w2"],
    [2.9 + 0.06 * 1.04, -1.5, "w1"], // w2 가 붙은 자리의 반대쪽 겉면
  ]) {
    const names = new Set(near(faces, x, z, 0.02).map((p) => p.wall));
    assert.deepEqual([...names], [wall], `(${x}, ${z})`);
  }
});

test("문은 옆면이 있고 벽면이 끊기며, 문 위 높이에서는 이어진다", () => {
  const middle = [1.45, 0]; // 문 자리의 바깥면 가운데
  const jamb = [1.0, -0.1]; // 문 왼쪽 옆면의 가운데
  assert.equal(near(truthFaces(box, 1.2), ...middle, 0.4).length, 0);
  assert.ok(near(truthFaces(box, 1.2), ...jamb, 0.02).length > 0);
  assert.ok(near(truthFaces(box, 2.25), ...middle, 0.4).length > 0);
  assert.equal(near(truthFaces(box, 2.25), ...jamb, 0.05).length, 0);
});

test("창문은 뚫린 높이에서만 옆면이 있다", () => {
  const plan = withBox({
    openings: [
      { id: "win1", kind: "window", wall: "o0", from: 1000, width: 900 },
    ],
  });
  const jambs = HEIGHTS.map(
    (h) => near(truthFaces(plan, h), 1.0, -0.1, 0.02).length > 0,
  );
  assert.deepEqual(jambs, [false, true, false]);
});

test("안벽이 바깥벽에 닿는 곳의 묻힌 면은 표본에서 빠진다", () => {
  const plan = withBox({
    inner: [{ id: "w1", a: [2000, 100], b: [2000, 2900] }],
    openings: [],
    start: [1000, 1000],
    rooms: [],
  });
  const faces = truthFaces(plan, 1.2);
  // 안벽 끝은 바깥벽 속에 있고, 바깥벽 안쪽 면은 안벽 두께만큼 가려진다
  assert.equal(near(faces, 2.0, -0.1, 0.09).length, 0);
  assert.equal(near(faces, 2.0, -0.2, 0.055).length, 0);
  // 남는 것은 집 바깥 둘레와 두 방의 안쪽 둘레뿐이다
  const perimeter = 2 * (4 + 3) + 2 * 2 * (1.74 + 2.6);
  assert.ok(
    Math.abs(faces.length * 0.02 - perimeter) < 0.1,
    `${faces.length * 0.02} ≠ ${perimeter}`,
  );
});

test("비스듬한 벽도 겉면이 중심선에서 두께의 절반만큼 떨어진다", () => {
  const [a, b] = [
    [1000, 100],
    [2800, 2900],
  ];
  const plan = withBox({
    inner: [{ id: "w1", a, b }],
    openings: [],
    rooms: [],
    start: [3000, 1000],
  });
  const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const fromCenter = ({ x, z }) =>
    ((x * 1000 - a[0]) * (b[1] - a[1]) - (-z * 1000 - a[1]) * (b[0] - a[0])) /
    length;
  const sides = truthFaces(plan, 2.25).filter((p) => p.wall === "w1");
  assert.ok(sides.length > 200);
  for (const p of sides) {
    assert.ok(Math.abs(Math.abs(fromCenter(p)) - 60) < 1e-6);
  }
  assert.ok(sides.some((p) => fromCenter(p) > 0));
  assert.ok(sides.some((p) => fromCenter(p) < 0));
});

test("형식이 틀리면 필드 이름을 담아 던진다", () => {
  const door = boxJson.openings[0];
  const wall = { id: "w1", a: [2500, 100], b: [2500, 2900] };
  const bed = { id: "bed", label: "침대", x: 300, y: 1000, w: 1000, d: 900 };
  const total = { axis: "x", from: "outer.0", to: "outer.1", side: "bottom" };
  const cases = [
    [{ outerThickness: "200" }, /outerThickness/],
    [{ ceiling: undefined }, /ceiling/],
    [{ measured: "yes" }, /measured/],
    [{ outer: [...boxJson.outer].reverse() }, /outer/], // 시계 방향
    [{ outer: boxJson.outer.map(([x, y]) => [x + 100, y]) }, /outer/], // 원점 아님
    [{ openings: [{ ...door, wall: "w9" }] }, /openings\[0\]\.wall/],
    [{ openings: [{ ...door, kind: "gate" }] }, /openings\[0\]\.kind/],
    [{ openings: [{ ...door, from: 3500 }] }, /openings\[0\]\.width/], // 벽 밖
    [{ openings: [{ ...door, from: 100 }] }, /openings\[0\]\.from/], // 모서리에 막힘
    [
      { openings: [door, { ...door, id: "d2", from: 1500 }] },
      /openings\[\d\]\.from/,
    ], // 서로 겹침
    [
      { openings: [door, { ...door, id: "d2", from: 1900 }] },
      /openings\[\d\]\.from/,
    ], // 끝점을 공유
    [
      {
        inner: [{ ...wall, b: [3300, 2900] }],
        openings: [{ ...door, wall: "w1" }],
      },
      /openings\[0\]\.wall/,
    ], // 비스듬한 벽
    [{ inner: [{ ...wall, b: [2500] }] }, /inner\[0\]\.b/],
    [{ inner: [{ ...wall, id: "d1" }] }, /openings\[0\]\.id/], // 이름 겹침
    [{ furniture: [{ ...bed, w: 0 }] }, /furniture\[0\]\.w/],
    [{ furniture: [{ ...bed, x: 100 }] }, /furniture\[0\]/], // 벽 속
    [{ rooms: [{ id: "r", label: "방", at: [100, 100] }] }, /rooms\[0\]\.at/],
    [{ start: [2000, 100, 0] }, /start/],
    [{ dims: [{ ...total, to: "w9.a" }] }, /dims\[0\]\.to/],
    [{ dims: [{ ...total, to: "outer.3" }] }, /dims\[0\]\.to/], // 길이 0
    [{ dims: [{ ...total, side: "left" }] }, /dims\[0\]\.side/],
    [{ dims: [{ ...total, side: "in" }] }, /dims\[0\]\.at/],
    [{ dims: [{ ...total, side: "in", at: 3001 }] }, /dims\[0\]\.at/], // 외곽 밖
    [
      { dims: [{ ...total, axis: "y", to: "outer.3", side: "in", at: 4001 }] },
      /dims\[0\]\.at/,
    ],
  ];
  for (const [over, message] of cases) {
    assert.throws(() => withBox(over), message, String(message));
  }
});

test("안벽 끝은 다른 벽의 두께 가운데에 있거나 어느 벽에도 묻히지 않아야 한다", () => {
  const walls = (...ends) =>
    withBox({
      inner: ends.map(([a, b], i) => ({ id: `w${i + 1}`, a, b })),
      openings: [],
      rooms: [],
      start: [1000, 1000],
    });
  const rejected = [
    // 비스듬한 벽의 중심선이 안쪽 면에서 끝나면 한쪽에 쐐기 모양 틈이 남는다
    [
      /inner\[0\]\.a/,
      [
        [2500, 200],
        [3300, 2900],
      ],
    ],
    // 직각이어도 겉면이나 다른 깊이에서 끝나면 범례와 다르다
    [
      /inner\[0\]\.a/,
      [
        [2500, 200],
        [2500, 2900],
      ],
    ],
    [
      /inner\[0\]\.b/,
      [
        [2500, 100],
        [2500, 2850],
      ],
    ],
    // 반 두께씩 늘려 만든 ㄴ자
    [
      /inner\[0\]\.b/,
      [
        [100, 1500],
        [2060, 1500],
      ],
      [
        [2000, 1440],
        [2000, 2900],
      ],
    ],
    // 두 중심선이 한 점에서 끝나는 ㄴ자는 바깥쪽 모서리가 비어 있다
    [
      /inner\[0\]\.b/,
      [
        [100, 1500],
        [2000, 1500],
      ],
      [
        [2000, 1500],
        [2000, 2900],
      ],
    ],
  ];
  for (const [message, ...ends] of rejected) {
    assert.throws(() => walls(...ends), message, JSON.stringify(ends));
  }
  assert.doesNotThrow(() =>
    walls([
      [2500, 100],
      [2500, 2000],
    ]),
  ); // 자유 끝
  assert.doesNotThrow(() =>
    // T자
    walls(
      [
        [100, 1500],
        [3900, 1500],
      ],
      [
        [2000, 1500],
        [2000, 2900],
      ],
    ),
  );
});

test("start·방 이름·가구가 건물 밖이면 던진다", () => {
  const lShape = {
    outer: [
      [0, 0],
      [4000, 0],
      [4000, 2000],
      [2500, 2000],
      [2500, 3000],
      [0, 3000],
    ],
    openings: [],
  };
  const outside = [3200, 2600]; // ㄱ자의 빈 귀퉁이
  const bed = { id: "bed", label: "침대", x: 2800, y: 2300, w: 800, d: 500 };
  assert.doesNotThrow(() => withBox(lShape));
  assert.throws(() => withBox({ ...lShape, start: outside }), /start/);
  assert.throws(
    () =>
      withBox({ ...lShape, rooms: [{ id: "r", label: "방", at: outside }] }),
    /rooms\[0\]\.at/,
  );
  assert.throws(
    () => withBox({ ...lShape, furniture: [bed] }),
    /furniture\[0\]/,
  );
});
