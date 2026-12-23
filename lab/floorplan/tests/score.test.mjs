import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import * as THREE from "three";
import { fixtures, house } from "../fixtures.mjs";
import { parsePlan, truthFaces } from "../plan.mjs";
import { CUT_HEIGHTS, scoreScene } from "../score.mjs";

const practice = parsePlan(
  JSON.parse(
    readFileSync(new URL("../plans/practice.json", import.meta.url), "utf8"),
  ),
);
const F = fixtures(THREE, practice);
const S = Object.fromEntries(
  Object.entries(F).map(([name, scene]) => [
    name,
    scoreScene(THREE, scene, practice),
  ]),
);
const wrongOf = (score) =>
  score.openings.detail.filter((d) => !d.ok).map((d) => d.id);

const GOOD = [
  "boxes",
  "overlapping-boxes",
  "extruded",
  "instanced",
  "nested-negative-scale",
  "double-planes",
  "split-at-cuts",
  "material-array",
  "subdivided",
  "named-ancestors",
  "non-indexed",
  "merged-indexed",
  "glass-by-name",
  "glass-by-opacity",
  "no-glass",
];
for (const name of GOOD) {
  test(`${name}: 같은 방은 같은 점수`, () => {
    const s = S[name];
    assert.ok(s.walls.hit >= 0.98);
    assert.ok(s.walls.extra <= 0.02);
    assert.equal(s.openings.ok, s.openings.total);
    assert.equal(s.openings.falseHoles, 0);
    assert.equal(s.furniture.ok, s.furniture.total);
    assert.equal(s.walk.reached, s.walk.total);
    assert.equal(s.hint, null);
    assert.deepEqual(s, S.boxes);
  });
}

test("만점의 모양", () => {
  assert.deepEqual(S.boxes, {
    walls: { hit: 1, extra: 0, gap: 0 },
    openings: {
      ok: 5,
      total: 5,
      falseHoles: 0,
      detail: ["d1", "d2", "d3", "win1", "win2"].map((id) => ({
        id,
        ok: true,
        reason: null,
      })),
    },
    furniture: { ok: 5, total: 5 },
    walk: { reached: 3, total: 3 },
    hint: null,
  });
});

test("split-at-cuts 는 자르는 높이마다 이음매가 있다", () => {
  assert.deepEqual(CUT_HEIGHTS, [0.3, 0.8, 1, 1.2, 2, 2.2, 2.25]);
  const seams = [];
  F["split-at-cuts"].traverse((mesh) => {
    if (!mesh.isMesh || mesh.name) return;
    const { y } = new THREE.Box3().setFromObject(mesh).max;
    seams.push(y);
  });
  for (const h of CUT_HEIGHTS) {
    assert.ok(
      seams.some((y) => Math.abs(y - h) < 1e-6),
      `${h}`,
    );
  }
});

test("같은 장면은 몇 번을 매겨도 같은 값", () => {
  for (const name of ["boxes", "moved-wall", "extra-wall", "shifted-0.5m"]) {
    assert.deepEqual(scoreScene(THREE, F[name], practice), S[name]);
    const again = fixtures(THREE, practice)[name];
    assert.deepEqual(scoreScene(THREE, again, practice), S[name]);
  }
});

test("empty: 전부 0", () => {
  const s = S.empty;
  assert.deepEqual(s.walls, { hit: 0, extra: 0, gap: 0.5 });
  assert.equal(s.openings.ok, 0);
  assert.equal(s.furniture.ok, 0);
  assert.equal(s.walk.reached, 0);
  assert.equal(s.hint, null);
});

test("invisible: 안 보이는 벽은 벽이 아니다", () => {
  const s = S.invisible;
  assert.deepEqual(s.walls, { hit: 0, extra: 0, gap: 0.5 });
  assert.equal(s.openings.ok, 0);
  assert.equal(s.walk.reached, 0);
  assert.equal(s.furniture.ok, s.furniture.total);
});

test("missing-wall: 안벽 하나가 빠지면 hit 이 줄고 falseHoles 가 는다", () => {
  const s = S["missing-wall"];
  assert.ok(s.walls.hit < 0.95);
  assert.equal(s.walls.extra, 0);
  assert.equal(s.openings.falseHoles, 1);
  assert.equal(s.openings.ok, s.openings.total);
  assert.equal(s.hint, null);
});

test("gap: 5cm 안에서도 빗나간 만큼 늘고, 빠진 벽은 0.5m 까지만 센다", () => {
  // 옆으로 3cm 옮긴 집: 옮긴 방향과 나란한 벽은 그대로 겹치므로 평균은 3cm 보다 작다
  const near = S["shifted-0.03m"].walls;
  assert.equal(near.hit, 1);
  assert.ok(near.gap > 0.005 && near.gap <= 0.03, `${near.gap}`);
  assert.ok(S["shifted-0.5m"].walls.gap > near.gap * 5);
  const missing = S["missing-wall"].walls;
  assert.ok(missing.gap > 0 && missing.gap < 0.5, `${missing.gap}`);
});

test("문이 달린 안벽이 빠지면 그 문들도 틀리고 구간마다 구멍을 센다", () => {
  const s = scoreScene(
    THREE,
    house(THREE, practice, "boxes", {
      walls: (specs) => specs.filter((w) => w.id !== "w1"),
    }),
    practice,
  );
  assert.deepEqual(wrongOf(s), ["d2", "d3"]);
  // 왼쪽 벽 ~ d2, d2 ~ d3(w2 가 닿는 자리는 건너뛰고 이어 센다), d3 ~ 오른쪽 벽
  assert.equal(s.openings.falseHoles, 3);
});

test("extra-wall: 방 가운데 벽을 더하면 extra 가 늘고 hit 은 그대로", () => {
  const s = S["extra-wall"];
  assert.ok(s.walls.extra > 0.01);
  assert.equal(s.walls.hit, 1);
  assert.equal(s.openings.ok, s.openings.total);
});

test("filled-door: 문을 막으면 그 문만 틀리고 걸어서 못 가는 방이 생긴다", () => {
  const s = S["filled-door"];
  assert.deepEqual(wrongOf(s), ["d2"]);
  assert.match(s.openings.detail[1].reason, /막혀/);
  assert.equal(s.openings.falseHoles, 0);
  assert.deepEqual(s.walk, { reached: 2, total: 3 });
});

test("full-height-window: 바닥까지 뚫린 창은 틀림", () => {
  const s = S["full-height-window"];
  assert.deepEqual(wrongOf(s), ["win1"]);
  assert.match(s.openings.detail[3].reason, /아래/);
  assert.deepEqual(s.walk, { reached: 2, total: 3 }); // 거실 바깥벽이 뚫렸다
});

test("opaque-pane: 이름 없는 불투명 판은 그 창을 막는다", () => {
  assert.deepEqual(wrongOf(S["opaque-pane"]), ["win1"]);
  assert.match(S["opaque-pane"].openings.detail[3].reason, /막혀/);
});

test("뒤집거나 돌린 집은 hit 이 떨어지고 hint 가 그 이름이다", () => {
  for (const [name, hint] of [
    ["mirrored", "mirrored-x"],
    ["mirrored-z", "mirrored-z"],
    ["rotated-180", "rotated-180"],
    ["shifted-0.5m", "shifted"],
  ]) {
    assert.ok(S[name].walls.hit < 0.7, `${name} ${S[name].walls.hit}`);
    assert.ok(S[name].walls.extra > 0.1, name);
    assert.ok(S[name].openings.ok < S[name].openings.total, name);
    assert.equal(S[name].hint, hint);
  }
});

test("hint 는 0.3 이상 오를 때만, 가장 많이 오르는 것 하나", () => {
  const vertical = (id, x) => ({ id, a: [x, 100], b: [x, 2900] });
  const flippedRoom = (sx, sz, inner) => {
    const plan = room({ inner, openings: [] });
    const scene = house(THREE, plan);
    scene.scale.set(sx, 1, sz);
    scene.position.set(sx < 0 ? 4 : 0, 0, sz < 0 ? -3 : 0);
    return scoreScene(THREE, scene, plan);
  };
  const slight = flippedRoom(-1, 1, [vertical("w1", 1500)]);
  assert.ok(slight.walls.hit < 0.9 && slight.walls.hit > 0.7);
  assert.equal(slight.hint, null);
  // 세로벽 셋은 mirrored-x 로도 맞지만 짧은 가로벽까지 맞는 것은 rotated-180 이다
  const turned = flippedRoom(-1, -1, [
    vertical("w1", 700),
    vertical("w2", 1200),
    vertical("w3", 1700),
    { id: "w4", a: [1700, 800], b: [2700, 800] },
  ]);
  assert.ok(turned.walls.hit < 0.7);
  assert.equal(turned.hint, "rotated-180");
});

test("hint: 부호를 반대로 써서 옆으로 뒤집힌 집도 알아보고, 옆에 지은 집은 shifted", () => {
  assert.equal(movedHouse([1, -1], [0, 0]).hint, "mirrored-z");
  assert.equal(movedHouse([-1, 1], [0, 0]).hint, "mirrored-x");
  assert.equal(movedHouse([-1, -1], [0, 0]).hint, "rotated-180");
  assert.equal(movedHouse([1, 1], [10, 0]).hint, "shifted");
  // 가운데를 원점에 둔 집
  assert.equal(movedHouse([1, 1], [-4.5, 3.7]).hint, "shifted");
  // 대칭인 집은 옮기기만 해도 맞으므로 뒤집혔다고 하지 않는다
  const symmetric = room({ openings: [] });
  assert.equal(movedHouse([1, 1], [0.6, 0.6], symmetric).hint, "shifted");
});

test("shifted-0.03m: 오차 안이라 hit ≥ 0.98", () => {
  const s = S["shifted-0.03m"];
  assert.ok(s.walls.hit >= 0.98);
  assert.equal(s.walls.extra, 0);
  assert.equal(s.openings.ok, s.openings.total);
  assert.equal(s.openings.falseHoles, 0);
  assert.equal(s.walk.reached, s.walk.total);
});

test("허용 오차는 5cm 까지다", () => {
  const scoreAt = (dz) => {
    const scene = house(THREE, room());
    scene.position.z = dz;
    return scoreScene(THREE, scene, room()).walls;
  };
  const at = scoreAt(0.05);
  assert.deepEqual([at.hit, at.extra], [1, 0]);
  assert.ok(at.gap > 0.02 && at.gap <= 0.05, `${at.gap}`);
  const over = scoreAt(0.055);
  assert.ok(over.hit < 0.6, `${over.hit}`);
  assert.ok(over.extra > 0.2, `${over.extra}`);
});

test("furniture-moved: 1m 옮긴 가구만 틀림", () => {
  const s = S["furniture-moved"];
  assert.deepEqual(s.furniture, { ok: 4, total: 5 });
  assert.deepEqual(s.walls, S.boxes.walls);
  assert.deepEqual(s.openings, S.boxes.openings);
});

test("가구는 정답 자리와 절반 이상 겹쳐야 맞다", () => {
  // 폭 w 를 d 만큼 옮기면 IoU = (w - d) / (w + d). 침대(2000)는 666 이 경계다
  const okAfter = (dx) =>
    scoreScene(
      THREE,
      house(THREE, practice, "boxes", {
        item: (f) => (f.id === "bed" ? { ...f, x: f.x + dx } : f),
      }),
      practice,
    ).furniture.ok;
  assert.equal(okAfter(660), 5);
  assert.equal(okAfter(675), 4);
});

test("moved-wall: hit 은 그 벽 몫만큼만 준다", () => {
  const [mine, all] = [0.3, 1.2, 2.25]
    .map((h) => truthFaces(practice, h))
    .map((faces) => [faces.filter((f) => f.wall === "w2"), faces])
    .reduce(([a, b], [m, f]) => [a + m.length, b + f.length], [0, 0]);
  const s = S["moved-wall"];
  assert.ok(Math.abs(1 - s.walls.hit - mine / all) < 0.01, `${s.walls.hit}`);
  assert.ok(s.walls.extra > 0.05);
  assert.equal(s.openings.ok, s.openings.total);
});

test("넓어진 문은 문만 틀리고, 10cm 를 뺀 나머지가 40cm 를 넘어야 구멍이다", () => {
  const widened = (to) =>
    roomScore({ holes: (h) => (h.id === "d1" ? { ...h, to } : h) }).openings;
  assert.equal(widened(2.3).falseHoles, 0);
  assert.equal(widened(2.3).detail[0].ok, false);
  assert.equal(widened(2.45).falseHoles, 1);
});

test("벽 겉면에서 10cm 안에 모델 벽이 있으면 구멍이 아니다", () => {
  const holesAfter = (by) =>
    roomScore({
      walls: (specs) =>
        specs.map((w) =>
          w.id === "o1" ? { ...w, lo: w.lo + by, hi: w.hi + by } : w,
        ),
    }).openings.falseHoles;
  assert.equal(holesAfter(-0.29), 0);
  assert.equal(holesAfter(-0.31), 1);
});

test("틀린 방도 짓는 방식에 상관없이 같은 점수", () => {
  const edits = {
    "filled-door": { holes: (h) => h.id !== "d2" && h },
    "missing-wall": { walls: (specs) => specs.filter((w) => w.id !== "w1") },
    "wide-door": { holes: (h) => (h.id === "d3" ? { ...h, to: 6.8 } : h) },
  };
  for (const [name, edit] of Object.entries(edits)) {
    const scores = GOOD.slice(0, 6).map((style) => {
      const { walls, ...rest } = scoreScene(
        THREE,
        house(THREE, practice, style, edit),
        practice,
      );
      return { hit: walls.hit, ...rest };
    });
    scores.forEach((s) => assert.deepEqual(s, scores[0], name));
  }
});

// 4000×3000 방. 세로 안벽 w1 이 방을 둘로 나눈다
function room(over = {}) {
  return parsePlan({
    id: "room",
    ceiling: 2400,
    outerThickness: 200,
    innerThickness: 120,
    outer: [
      [0, 0],
      [4000, 0],
      [4000, 3000],
      [0, 3000],
    ],
    inner: [{ id: "w1", a: [2000, 100], b: [2000, 2900] }],
    openings: [
      { id: "d1", kind: "door", wall: "w1", from: 1000, width: 900 },
      { id: "win1", kind: "window", wall: "o2", from: 500, width: 1000 },
    ],
    furniture: [],
    rooms: [
      { id: "left", label: "왼쪽", at: [1000, 1500] },
      { id: "right", label: "오른쪽", at: [3000, 1500] },
    ],
    start: [600, 600],
    dims: [],
    ...over,
  });
}
const roomScore = (edit, over) =>
  scoreScene(THREE, house(THREE, room(over), "boxes", edit), room(over));
const reasonOf = (id, change) => {
  const { detail } = roomScore({
    holes: (h) => (h.id === id ? { ...h, ...change } : h),
  }).openings;
  return detail.find((d) => d.id === id).reason;
};

test("문과 창은 폭과 위아래가 다 맞아야 한다", () => {
  assert.equal(reasonOf("d1", {}), null);
  assert.equal(reasonOf("d1", { from: 1.04, to: 1.94 }), null);
  assert.match(reasonOf("d1", { from: 1.15 }), /막혀/); // 좁은 문
  assert.match(reasonOf("d1", { from: 1.1 }), /막혀/); // 재는 선과 옆면이 겹친다
  assert.match(reasonOf("d1", { to: 2.05 }), /옆/); // 넓은 문
  assert.match(reasonOf("d1", { top: 2.4 }), /위/); // 천장까지 뚫린 문
  assert.match(reasonOf("d1", { bottom: 0.9 }), /막혀/); // 문이 창이 됐다
  assert.equal(reasonOf("win1", {}), null);
  assert.match(reasonOf("win1", { bottom: 0 }), /아래/);
  assert.match(reasonOf("win1", { top: 2.4 }), /위/);
  assert.match(reasonOf("win1", { from: 0.65 }), /막혀/);
  assert.match(reasonOf("win1", { from: 0.35 }), /옆/);
});

test("문·창의 높이는 10cm 까지만 봐준다", () => {
  const faultOf = (id, change) => {
    const holes = (h) => (h.id === id ? { ...h, ...change(h) } : h);
    const s = roomScore({ holes }).openings;
    // 고친 것 말고는 틀리지 않는다
    assert.ok(s.detail.every((d) => d.ok || d.id === id));
    return s.detail.find((d) => d.id === id).reason;
  };
  const top = (by) => (h) => ({ top: h.top + by });
  const bottom = (by) => (h) => ({ bottom: h.bottom + by });
  for (const by of [-0.05, 0.05]) {
    assert.equal(faultOf("d1", top(by)), null);
    assert.equal(faultOf("win1", top(by)), null);
    assert.equal(faultOf("win1", bottom(by)), null);
  }
  for (const by of [-0.15, 0.13]) {
    assert.equal(faultOf("d1", top(by)), "문 높이가 다르다");
    assert.equal(faultOf("win1", top(by)), "창 높이가 다르다");
  }
  for (const by of [-0.15, 0.15]) {
    assert.equal(faultOf("win1", bottom(by)), "창 높이가 다르다");
  }
  // 0.15 높이면 2.25m 도 뚫려 있어 위 벽이 없는 것으로 먼저 걸린다
  assert.equal(faultOf("d1", top(0.15)), "문 위 벽이 없다");
  assert.equal(faultOf("win1", top(0.15)), "창 위 벽이 없다");

  const low = () => ({ top: 1.25 });
  assert.equal(faultOf("d1", low), "문 높이가 다르다");
  const slit = () => ({ bottom: 0.35, top: 1.25 });
  assert.equal(faultOf("win1", slit), "창 높이가 다르다");
});

test("문·창 판정에만 쓰는 높이의 물건은 다른 점수를 바꾸지 않는다", () => {
  const scene = house(THREE, practice);
  const beam = new THREE.Mesh(
    new THREE.BoxGeometry(1, 0.1, 0.1),
    new THREE.MeshBasicMaterial(),
  );
  beam.position.set(6, 1, -3.4);
  scene.add(beam);
  assert.deepEqual(scoreScene(THREE, scene, practice), S.boxes);
});

test("유리로 막은 문은 그 문만 틀린다", () => {
  const glazed = (options, name) => {
    const scene = house(THREE, room());
    const pane = new THREE.Mesh(
      new THREE.BoxGeometry(0.02, 2.1, 0.9),
      new THREE.MeshBasicMaterial(options),
    );
    pane.name = name;
    pane.position.set(2, 1.05, -1.55);
    scene.add(pane);
    return scoreScene(THREE, scene, room()).openings;
  };
  for (const pane of [
    glazed({ transparent: true, opacity: 0.35 }, "glass_d1"),
    glazed({ transparent: true, opacity: 0.35 }, ""),
    glazed({}, "glass_d1"),
  ]) {
    assert.deepEqual(wrongOf({ openings: pane }), ["d1"]);
    assert.equal(pane.detail[0].reason, "문이 막혀 있다");
    assert.equal(pane.falseHoles, 0);
  }
});

test("두께 5cm 문틀·창틀을 달아도 맞다", () => {
  // 구멍마다 5cm 작은 구멍이 난 기둥을 겹쳐 세운다. 벽보다 2cm 씩 튀어나온다
  const framed = (specs) =>
    specs.flatMap((w) => [
      w,
      ...w.holes.map(({ from, to, bottom, top }) => ({
        ...w,
        s0: from,
        s1: to,
        lo: w.lo - 0.02,
        hi: w.hi + 0.02,
        holes: [
          {
            from: from + 0.05,
            to: to - 0.05,
            bottom: bottom && bottom + 0.05,
            top: top - 0.05,
          },
        ],
      })),
    ]);
  const s = scoreScene(
    THREE,
    house(THREE, practice, "boxes", { walls: framed }),
    practice,
  );
  assert.deepEqual(s.openings, S.boxes.openings);
});

test("바로 옆에 다른 개구부나 모서리가 있어도 정답은 만점", () => {
  const s = roomScore(
    {},
    {
      openings: [
        { id: "d1", kind: "door", wall: "w1", from: 1000, width: 900 },
        // o0: 모서리에 붙은 문, 60mm 옆에 붙은 창
        { id: "d2", kind: "door", wall: "o0", from: 200, width: 800 },
        { id: "win1", kind: "window", wall: "o0", from: 1060, width: 600 },
      ],
    },
  );
  assert.deepEqual(wrongOf(s), []);
  assert.equal(s.openings.falseHoles, 0);
});

test("벽이 만나는 자리에 붙은 문은 속에 선이 없는 벽으로 지어도 맞다", () => {
  // 가로벽 둘이 w1 의 같은 자리에 양쪽에서 닿고 바로 위가 문이다
  const plan = room({
    inner: [
      { id: "w1", a: [2000, 100], b: [2000, 2900] },
      { id: "w2", a: [100, 1500], b: [2000, 1500] },
      { id: "w3", a: [2000, 1500], b: [3900, 1500] },
    ],
    openings: [{ id: "d1", kind: "door", wall: "w1", from: 1460, width: 800 }],
    rooms: [],
  });
  // 겉면에만 선 판들: [x1, z1, x2, z2, 아래, 위]
  const outline = [
    [0.2, -1.56, 1.94, -1.56, 0, 2.4],
    [2.06, -1.56, 3.8, -1.56, 0, 2.4],
    [1.94, -1.56, 2.06, -1.56, 0, 2.1],
    [1.94, -1.56, 1.94, -2.36, 2.1, 2.4],
    [2.06, -1.56, 2.06, -2.36, 2.1, 2.4],
    [1.94, -2.36, 2.06, -2.36, 0, 2.1],
    [1.94, -2.36, 1.94, -2.8, 0, 2.4],
    [2.06, -2.36, 2.06, -2.8, 0, 2.4],
  ];
  const scene = new THREE.Scene();
  for (const [x1, z1, x2, z2, y0, y1] of outline) {
    const mesh = new THREE.Mesh(
      new THREE.PlaneGeometry(Math.hypot(x2 - x1, z2 - z1), y1 - y0),
      new THREE.MeshBasicMaterial(),
    );
    mesh.position.set((x1 + x2) / 2, (y0 + y1) / 2, (z1 + z2) / 2);
    mesh.rotation.y = -Math.atan2(z2 - z1, x2 - x1);
    scene.add(mesh);
  }
  assert.deepEqual(wrongOf(scoreScene(THREE, scene, plan)), []);
  assert.deepEqual(wrongOf(scoreScene(THREE, house(THREE, plan), plan)), []);
});

test("40cm 이상 이어진 구멍만 센다", () => {
  const holed = (...holes) =>
    roomScore({
      walls: (specs) =>
        specs.map((w) =>
          w.id === "o1"
            ? {
                ...w,
                holes: holes.map(([from, to]) => ({
                  from,
                  to,
                  bottom: 0,
                  top: 2.1,
                })),
              }
            : w,
        ),
    }).openings.falseHoles;
  assert.equal(holed([1, 1.3]), 0);
  assert.equal(holed([1, 1.5]), 1);
  assert.equal(holed([0.5, 1], [1.5, 2.5]), 2);
  assert.equal(holed([0.5, 0.8], [1.2, 1.5]), 0);
});

test("걷기: 빠진 벽으로 질러가지 못하고, 좁은 틈은 못 지난다", () => {
  const walkOf = (edit) => roomScore(edit).walk.reached;
  const door = (change) => (h) => (h.id === "d1" ? { ...h, ...change } : h);
  assert.equal(walkOf({}), 2);
  assert.equal(walkOf({ holes: door({ to: 1.6 }) }), 2);
  assert.equal(walkOf({ holes: door({ to: 1.45 }) }), 1);
  // 문을 메우고 그 옆 벽을 뚫었다: 뚫린 자리가 정답 벽이라 지나갈 수 없다
  assert.equal(walkOf({ holes: door({ from: 1.95, to: 2.7 }) }), 1);
});

const movedHouse = ([sx, sz], [x, z], plan = practice, edit = {}) => {
  const scene = house(THREE, plan, "boxes", edit);
  scene.scale.set(sx, 1, sz);
  scene.position.set(x, 0, z);
  return scoreScene(THREE, scene, plan);
};

test("걷기: 집이 정답 자리에 없으면 걸을 방도 없다", () => {
  assert.equal(movedHouse([1, 1], [10, 0]).walk.reached, 0);
  // z 의 부호를 반대로 쓰면 집이 통째로 z > 0 에 서고 정답 자리(z < 0)는 빈 땅이다
  assert.equal(movedHouse([1, -1], [0, 0]).walk.reached, 0);
  assert.equal(S.empty.walk.reached, 0);
  // m 대신 mm 로 지으면 정답 자리는 1000배 큰 집의 텅 빈 구석이다
  const huge = house(THREE, practice);
  huge.scale.setScalar(1000);
  assert.equal(scoreScene(THREE, huge, practice).walk.reached, 0);
  // 조금 어긋났어도 방이 벽으로 둘러싸여 있으면 걸은 것이다
  assert.ok(S["shifted-0.5m"].walls.hit < 0.1);
  assert.equal(S["shifted-0.5m"].walk.reached, 3);
  assert.deepEqual(
    [
      [0.5, 0],
      [-0.5, 0],
      [0, 0.5],
      [0, -0.5],
    ].map((by) => movedHouse([1, 1], by).walk.reached),
    [3, 3, 2, 3], // z 로 +0.5 면 거실 이름표 자리가 벽에서 20cm 라 사람이 못 선다
  );
});

test("걷기: 바깥벽이 뚫리면 그 방만 빠진다", () => {
  const reachedWith = (wall, from, to, bottom = 0) => {
    const hole = { id: "hole", kind: "gap", from, to, bottom, top: 2.1 };
    const scene = house(THREE, practice, "boxes", {
      walls: (specs) =>
        specs.map((w) =>
          w.id === wall ? { ...w, holes: [...w.holes, hole] } : w,
        ),
    });
    return scoreScene(THREE, scene, practice).walk.reached;
  };
  assert.equal(reachedWith("o5", 3.5, 4.2), 2); // 침실
  assert.equal(reachedWith("o2", 1, 1.7), 2); // 거실
  assert.equal(reachedWith("o0", 7, 7.7), 2); // 현관. 지나서 닿는 두 방은 남는다
  assert.equal(reachedWith("o5", 3.5, 3.95), 3); // 사람이 못 지나는 틈
  assert.equal(reachedWith("o5", 3.5, 4.2, 0.9), 3); // 창처럼 아래가 막혔다
});

test("걷기: 유리는 바깥벽을 대신하지 못한다", () => {
  const holes = (h) => (h.id === "win1" ? { ...h, bottom: 0 } : h);
  for (const glass of ["both", "none"]) {
    const scene = house(THREE, practice, "boxes", { holes, glass });
    assert.equal(scoreScene(THREE, scene, practice).walk.reached, 2);
  }
  const clear = house(THREE, practice);
  clear.traverse((mesh) => {
    if (mesh.isMesh && !mesh.name.startsWith("item_")) {
      mesh.material = new THREE.MeshBasicMaterial({
        transparent: true,
        opacity: 0.5,
      });
    }
  });
  const s = scoreScene(THREE, clear, practice);
  assert.equal(s.walls.hit, 0);
  assert.deepEqual(s.walk, { reached: 0, total: 3 });
});

test("걷기: 집이 건물 상자 밖으로 어긋나도 물은 뚫린 곳으로만 든다", () => {
  const plan = room({
    inner: [],
    openings: [],
    rooms: [{ id: "only", label: "방", at: [2400, 1500] }],
    start: [2000, 1000],
  });
  const hole = { from: 1, to: 2, bottom: 0, top: 2.1 };
  const holed = {
    walls: (specs) =>
      specs.map((w) => (w.id === "o1" ? { ...w, holes: [hole] } : w)),
  };
  for (const x of [0.35, 0.8, 1.2, 1.5]) {
    assert.equal(movedHouse([1, 1], [x, 0], plan).walk.reached, 1);
    assert.equal(movedHouse([1, 1], [x, 0], plan, holed).walk.reached, 0);
  }
});

test("걷기: 유리와 가구는 막고, 안 보이는 판은 막지 않는다", () => {
  const blocked = (options, name = "", h = 1.2) => {
    const scene = house(THREE, room());
    const mesh = new THREE.Mesh(
      new THREE.BoxGeometry(0.1, 0.4, 0.9),
      new THREE.MeshBasicMaterial(options),
    );
    mesh.name = name;
    mesh.position.set(2, h, -1.55);
    scene.add(mesh);
    return scoreScene(THREE, scene, room()).walk.reached === 1;
  };
  assert.equal(blocked({}), true);
  assert.equal(blocked({ transparent: true, opacity: 0.3 }), true);
  assert.equal(blocked({}, "glass_door"), true);
  assert.equal(blocked({}, "item_box", 0.3), true);
  assert.equal(blocked({}, "item_shelf", 1.8), false);
  assert.equal(blocked({ transparent: true, opacity: 0 }), false);
});

test("extra 는 선의 길이로 잰다", () => {
  const extraOf = (parts) => {
    const scene = house(THREE, room());
    // 방 가운데 1m 판을 잘게 나눠도, 수백 m 밖에 두어도 몫이 같다
    const mesh = new THREE.Mesh(
      new THREE.PlaneGeometry(1, 2.4, parts, 1),
      new THREE.MeshBasicMaterial(),
    );
    mesh.position.set(3, 1.2, -1.5);
    scene.add(mesh);
    const near = scoreScene(THREE, scene, room()).walls.extra;
    mesh.position.x = 500;
    const far = scoreScene(THREE, scene, room()).walls.extra;
    assert.ok(Math.abs(near - far) < 1e-6, `${near} ${far}`);
    return near;
  };
  assert.ok(extraOf(1) > 0);
  assert.ok(Math.abs(extraOf(1) - extraOf(400)) < 1e-6);
});
