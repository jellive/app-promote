// 장면을 세 높이에서 잘라 정답 도면과 견준다. 같은 방은 어떻게 만들었든 같은 점수가 나와야 하므로
// 메시의 개수·모양·이름이 아니라 잘린 선만 본다. 브라우저에서도 불리므로 Node·DOM API 를 쓰지 않는다.
//
// 길이는 m 이고 벽을 따라 잰 자리 s 만 plan.mjs 와 같은 mm 다.
import {
  DOOR_HEAD,
  WINDOW_HEAD,
  WINDOW_SILL,
  isSolid,
  pointOn,
  truthFaces,
  wallQuads,
  walls,
} from "./plan.mjs";
import { itemBoxes, sliceScene } from "./slice.mjs";

const HEIGHTS = [0.3, 1.2, 2.25]; // 창턱 아래 · 문과 창 가운데 · 문과 창 위
const [LOW, MID, HIGH] = HEIGHTS;
// 문·창의 위아래 끝은 그 끝에서 위아래로 조금 떨어진 두 높이에서 본다. 이 높이들은 문·창 판정에만 쓴다.
const EDGE = 100; // mm
const above = (edge) => (edge + EDGE) / 1000;
const below = (edge) => (edge - EDGE) / 1000;
const EDGE_CUTS = {
  door: { open: [below(DOOR_HEAD)], solid: [above(DOOR_HEAD)] },
  window: {
    open: [above(WINDOW_SILL), below(WINDOW_HEAD)],
    solid: [below(WINDOW_SILL), above(WINDOW_HEAD)],
  },
};
// 채점하며 자르는 모든 높이
export const CUT_HEIGHTS = [
  ...new Set([
    ...HEIGHTS,
    ...Object.values(EDGE_CUTS).flatMap(({ open, solid }) => [
      ...open,
      ...solid,
    ]),
  ]),
].sort((p, q) => p - q);
const TOLERANCE = 0.05;
const SLACK = 1e-5; // 꼭짓점이 32비트 소수라 생기는 오차. 경계에 딱 걸린 값이 흔들리지 않게 한다
const STEP = 0.02;
const FAR = 0.5; // 벽이 없는 자리의 어긋난 거리로 치는 값
const GAP_STEP = 0.1;
const REACH = 0.1; // 벽을 가로지르는 선이 양쪽 겉면 밖으로 나가는 길이
const INSET = 100; // mm. 개구부 끝에서 안팎으로 떨어져 재는 거리
const HOLE_STEP = 100; // mm
const HOLE_RUN = 4; // HOLE_STEP 네 번 = 0.4m
const MIN_IOU = 0.5;
const BODY = 0.25;
const GRID = 0.05;
const MARGIN = 2; // 건물 둘레로 더 보는 폭. 집이 어긋나 삐져나와도 그 바깥을 돌 자리가 남는다
const HINT_GAIN = 0.3;

export function scoreScene(THREE, scene, plan) {
  const allCuts = CUT_HEIGHTS.map((h) => ({
    h,
    ...sliceScene(THREE, scene, h),
  }));
  const cuts = allCuts.filter(({ h }) => HEIGHTS.includes(h));
  const area = padded(boundsOf(outline(plan)), MARGIN);
  const thickest = Math.max(plan.outerThickness, plan.innerThickness) / 1000;
  const nearEach = (kind) =>
    new Map(
      allCuts.map((cut) => [
        cut.h,
        nearby(cut[kind], area, thickest / 2 + REACH + TOLERANCE),
      ]),
    );
  const [nearWalls, nearGlass] = [nearEach("walls"), nearEach("glass")];
  // 벽을 s 에서 가로지르는 선이 그 높이의 모델 선에 걸리는가
  const isCrossed = (near) => (wall, s, h) => {
    const line = across(wall, s);
    const [x, z] = [(line[0] + line[2]) / 2, (line[1] + line[3]) / 2];
    return near
      .get(h)(x, z)
      .some((seg) => touches(seg, line));
  };
  const faces = HEIGHTS.map((h) => ({ h, points: truthFaces(plan, h, STEP) }));
  const hit = hitRate(faces, nearWalls);
  return {
    walls: {
      hit,
      extra: extraRate(plan, cuts, area),
      gap: meanGap(plan, cuts, area),
    },
    openings: scoreOpenings(plan, isCrossed(nearWalls), isCrossed(nearGlass)),
    furniture: scoreFurniture(plan, itemBoxes(THREE, scene)),
    walk: scoreWalk(plan, cuts, area),
    hint: hintOf(plan, cuts, area, faces, hit),
  };
}

// 정답 겉면 중 가까이에 모델 벽 선이 있는 비율
function hitRate(faces, nearWalls) {
  let [found, total] = [0, 0];
  for (const { h, points } of faces) {
    const near = nearWalls.get(h);
    total += points.length;
    for (const { x, z } of points) {
      if (isWithin(near(x, z), x, z, TOLERANCE)) found++;
    }
  }
  return found / total;
}

// 정답 겉면에서 가장 가까운 모델 벽까지의 평균 거리(m, 1mm 단위). hit 은 5cm 를 넘는 순간 뚝 떨어지므로 같이 본다.
function meanGap(plan, cuts, area) {
  let [sum, total] = [0, 0];
  for (const { h, walls: segs } of cuts) {
    const near = nearby(segs, area, FAR);
    for (const { x, z } of truthFaces(plan, h, GAP_STEP)) {
      sum += near(x, z).reduce(
        (least, seg) => Math.min(least, distanceTo(seg, x, z)),
        FAR,
      );
      total++;
    }
  }
  return Math.round((sum / total) * 1000) / 1000;
}

// 모델 벽 선 중 정답 벽에서 벗어난 길이의 비율. 점의 개수로 세면 잘게 나눈 메시의 짧은 선이 크게 잡힌다.
function extraRate(plan, cuts, area) {
  let [extra, total] = [0, 0];
  for (const { h, walls: segs } of cuts) {
    const near = nearby(truthEdges(plan, h), area, TOLERANCE + SLACK);
    for (const seg of segs) {
      const length = lengthOf(seg);
      const part = clip(seg, area);
      const inside = part ? lengthOf(part) : 0;
      total += length;
      extra += length - inside; // 건물에서 MARGIN 넘게 떨어진 부분은 찍어 볼 것도 없다
      const count = Math.ceil(inside / STEP);
      for (let i = 0; i < count; i++) {
        const [x, z] = pointAt(part, (i + 0.5) / count);
        if (!isWithin(near(x, z), x, z, TOLERANCE) && !isSolid(plan, x, z, h)) {
          extra += inside / count;
        }
      }
    }
  }
  return total ? extra / total : 0;
}

// 정답 벽 조각의 네 변. 이웃 조각에 묻힌 변도 들어 있지만 벽 밖에서 잰 거리는 겉면까지의 거리와 같다.
function truthEdges(plan, h) {
  return walls(plan).flatMap((wall) => {
    const at = (s, t) => toScene(pointOn(wall, s, t));
    const corners = wall.corners.map(toScene);
    const open = wall.openings
      .filter((o) => !isTruthSolid(plan, wall, o.from + o.width / 2, h))
      .sort((p, q) => p.from - q.from)
      .map((o) => [o.from, o.from + o.width])
      .map((ends) => ends.map((s) => [at(s, wall.lo), at(s, wall.hi)]));
    const starts = [[corners[0], corners[3]], ...open.map((o) => o[1])];
    const ends = [...open.map((o) => o[0]), [corners[1], corners[2]]];
    return starts.flatMap(([a, d], i) => {
      const [b, c] = ends[i];
      return closed([a, b, c, d]);
    });
  });
}

function scoreOpenings(plan, isBlocked, isGlazed) {
  const detail = plan.openings.map((o) => {
    const wall = walls(plan).find((w) => w.id === o.wall);
    const reason = faultOf(plan, wall, o, isBlocked, isGlazed);
    return { id: o.id, ok: !reason, reason };
  });
  return {
    ok: detail.filter((d) => d.ok).length,
    total: detail.length,
    falseHoles: walls(plan).reduce(
      (sum, wall) => sum + falseHoles(plan, wall, isBlocked),
      0,
    ),
    detail,
  };
}

function faultOf(plan, wall, { kind, from, width }, isBlocked, isGlazed) {
  const to = from + width;
  const inside = [from + INSET, from + width / 2, to - INSET];
  // 바로 옆이 다른 개구부이거나, 선이 통째로 다른 벽 속에 있으면 정답도 막히지 않는다
  const beside = [from - INSET, to + INSET].filter(
    (s) => isTruthSolid(plan, wall, s, MID) && buriedEnds(plan, wall, s) < 2,
  );
  const isDoor = kind === "door";
  const name = isDoor ? "문" : "창";
  const isClosed = (h) => inside.some((s) => isBlocked(wall, s, h));
  const hasPane = (h) => inside.some((s) => isGlazed(wall, s, h));
  const hasGap = (h, places) => places.some((s) => !isBlocked(wall, s, h));
  const isShut = isDoor
    ? [LOW, MID].some((h) => isClosed(h) || hasPane(h)) // 유리로 막아도 지나갈 수 없다
    : isClosed(MID);
  if (isShut) return `${name}이 막혀 있다`;
  if (!isDoor && hasGap(LOW, inside)) return "창 아래 벽이 없다";
  if (hasGap(HIGH, inside)) return `${name} 위 벽이 없다`;
  if (hasGap(MID, beside)) return `${name} 옆 벽이 없다`;
  const { open, solid } = EDGE_CUTS[kind];
  if (open.some(isClosed) || solid.some((h) => hasGap(h, inside))) {
    return `${name} 높이가 다르다`;
  }
  return null;
}

function falseHoles(plan, wall, isBlocked) {
  const others = wallQuads(plan)
    .filter(({ id }) => id !== wall.id)
    .flatMap(({ corners }) => closed(corners));
  let [holes, run] = [0, 0];
  const endRun = () => {
    if (run >= HOLE_RUN) holes++;
    run = 0;
  };
  for (let s = HOLE_STEP / 2; s < wall.length; s += HOLE_STEP) {
    const line = across(wall, s);
    const isInOpening = wall.openings.some(
      (o) => s > o.from && s < o.from + o.width,
    );
    // 허용 오차만큼 넓은 문과, 벽이 빠져도 이웃 벽의 끝이 가로막는 자리는 세지도 끊지도 않는다
    const isUnclear =
      buriedEnds(plan, wall, s) > 0 ||
      others.some((edge) => touches(edge, line)) ||
      wall.openings.some(
        (o) =>
          Math.abs(s - o.from) <= INSET ||
          Math.abs(s - o.from - o.width) <= INSET,
      );
    if (isInOpening) endRun();
    else if (isUnclear) continue;
    else if (isBlocked(wall, s, MID)) endRun();
    else run++;
  }
  endRun();
  return holes;
}

function scoreFurniture(plan, boxes) {
  const ok = plan.furniture.filter(({ id, x, y, w, d }) => {
    const box = boxes.find((b) => b.id === id);
    if (!box) return false;
    const [x0, z1] = toScene([x, y]);
    const [x1, z0] = toScene([x + w, y + d]);
    const overlap =
      Math.max(0, Math.min(x1, box.x1) - Math.max(x0, box.x0)) *
      Math.max(0, Math.min(z1, box.z1) - Math.max(z0, box.z0));
    const areas = (x1 - x0) * (z1 - z0) + (box.x1 - box.x0) * (box.z1 - box.z0);
    return overlap / (areas - overlap) >= MIN_IOU;
  });
  return { ok: ok.length, total: plan.furniture.length };
}

// START 에서 걸어서 닿는 방의 수. 집이 없거나 딴 데 있어도 빈 땅을 걸어 만점이 되지 않게,
// 건물 밖에서 물을 채워 물이 드는 방은 방으로 치지 않는다. 물은 모델의 벽만 막는다: 유리로만 두른 집은
// 벽이 없는 집이다. 문으로 드는 물은 정답 문 자리를 막아 뺀다.
function scoreWalk(plan, cuts, area) {
  const low = cuts.filter(({ h }) => h === LOW || h === MID);
  const shell = low.flatMap((cut) => cut.walls);
  const others = low.flatMap((cut) => [...cut.glass, ...cut.items]);
  const [startX, startZ] = toScene(plan.start);
  const at = (i, j) => [startX + i * GRID, startZ + j * GRID];
  const first = (x, start) => Math.ceil((x - start) / GRID + SLACK);
  const last = (x, start) => Math.floor((x - start) / GRID - SLACK);
  const [i0, i1] = [first(area.x0, startX), last(area.x1, startX)];
  const [j0, j1] = [first(area.z0, startZ), last(area.z1, startZ)];

  const flood = (seeds, obstacles, isFree = () => true) => {
    const near = nearby(obstacles, area, BODY);
    const seen = new Set();
    const queue = [];
    const visit = (i, j) => {
      if (i < i0 || i > i1 || j < j0 || j > j1) return;
      const key = `${i},${j}`;
      if (seen.has(key)) return;
      const [x, z] = at(i, j);
      if (isWithin(near(x, z), x, z, BODY - 2 * SLACK) || !isFree(x, z)) return;
      seen.add(key);
      queue.push([i, j]);
    };
    seeds.forEach(([i, j]) => visit(i, j));
    for (const [i, j] of queue) {
      visit(i + 1, j);
      visit(i - 1, j);
      visit(i, j + 1);
      visit(i, j - 1);
    }
    return seen;
  };

  // 모델에서 빠진 벽으로 질러가는 것은 걸어간 것이 아니므로 정답 벽 자리도 막는다
  const walked = flood(
    [[0, 0]],
    [...shell, ...others],
    (x, z) => !isSolid(plan, x, z, LOW),
  );
  const border = [];
  for (let i = i0; i <= i1; i++) border.push([i, j0], [i, j1]);
  for (let j = j0; j <= j1; j++) border.push([i0, j], [i1, j]);
  const wet = flood(border, [...shell, ...doorways(plan)]);

  const reached = plan.rooms.filter((room) => {
    const [x, z] = toScene(room.at);
    const [i, j] = [(x - startX) / GRID, (z - startZ) / GRID].map(Math.round);
    return walked.has(`${i},${j}`) && !wet.has(`${i},${j}`);
  });
  return { reached: reached.length, total: plan.rooms.length };
}

// 정답 문 자리를 막는 네 변. 집이 0.5m 어긋나도 문으로 물이 새지 않게 양옆으로 몸 반지름만큼 넓힌다.
function doorways(plan) {
  return walls(plan).flatMap((wall) =>
    wall.openings
      .filter((o) => o.kind === "door")
      .flatMap((o) => {
        const from = o.from - BODY * 1000;
        const to = o.from + o.width + BODY * 1000;
        return closed(
          [
            [from, wall.lo],
            [to, wall.lo],
            [to, wall.hi],
            [from, wall.hi],
          ].map(([s, t]) => toScene(pointOn(wall, s, t))),
        );
      }),
  );
}

// 통째로 뒤집거나 돌리거나 옮긴 집인가. 되돌린 뒤 가운데를 정답 건물의 가운데에 맞춰 보고 가장 많이 맞는 것을
// 고른다. 가운데를 맞추지 않으면 부호를 반대로 써서 옆으로 뒤집힌 집을 옮긴 집으로 잘못 본다.
function hintOf(plan, cuts, area, faces, hit) {
  const segs = cuts.flatMap((cut) => cut.walls);
  if (!segs.length || hit > 1 - HINT_GAIN) return null;
  const home = centerOf(boundsOf(outline(plan)));
  const own = centerOf(boundsOf(segs));
  const move = (sx, sz) => (x, z) => [
    home[0] + sx * (x - own[0]),
    home[1] + sz * (z - own[1]),
  ];
  // 똑같이 맞으면 앞의 것을 고른다. 대칭인 집을 옮긴 것은 뒤집힌 것이 아니라 옮긴 것이다.
  const moves = {
    shifted: move(1, 1),
    "mirrored-x": move(-1, 1),
    "mirrored-z": move(1, -1),
    "rotated-180": move(-1, -1),
  };
  let best = { name: null, gain: 0 };
  for (const [name, undo] of Object.entries(moves)) {
    const nearWalls = new Map(
      cuts.map((cut) => [
        cut.h,
        nearby(
          cut.walls.map(([x1, z1, x2, z2]) => [
            ...undo(x1, z1),
            ...undo(x2, z2),
          ]),
          area,
          TOLERANCE + SLACK,
        ),
      ]),
    );
    const gain = hitRate(faces, nearWalls) - hit;
    if (gain >= HINT_GAIN && gain > best.gain) best = { name, gain };
  }
  return best.name;
}

function outline(plan) {
  return closed(plan.outer.map(toScene));
}

function closed(points) {
  return points.map((p, i) => [...p, ...points[(i + 1) % points.length]]);
}

// 벽을 두께 방향으로 가로질러 양쪽 겉면 밖까지 나간 선
function across(wall, s) {
  return [wall.lo - REACH * 1000, wall.hi + REACH * 1000].flatMap((t) =>
    toScene(pointOn(wall, s, t)),
  );
}

function isTruthSolid(plan, wall, s, h) {
  const [x, z] = toScene(pointOn(wall, s, (wall.lo + wall.hi) / 2));
  return isSolid(plan, x, z, h);
}

// 가로지르는 선의 두 끝 중 다른 정답 벽 속에 있는 것의 수
function buriedEnds(plan, wall, s) {
  const [x1, z1, x2, z2] = across(wall, s);
  return [isSolid(plan, x1, z1, MID), isSolid(plan, x2, z2, MID)].filter(
    Boolean,
  ).length;
}

function toScene([x, y]) {
  return [x / 1000, 0 - y / 1000];
}

function pointAt([x1, z1, x2, z2], k) {
  return [x1 + (x2 - x1) * k, z1 + (z2 - z1) * k];
}

function lengthOf([x1, z1, x2, z2]) {
  return Math.hypot(x2 - x1, z2 - z1);
}

function distanceTo(seg, x, z) {
  const [x1, z1, x2, z2] = seg;
  const [dx, dz] = [x2 - x1, z2 - z1];
  const square = dx * dx + dz * dz;
  const k = square ? ((x - x1) * dx + (z - z1) * dz) / square : 0;
  const [px, pz] = pointAt(seg, Math.min(1, Math.max(0, k)));
  return Math.hypot(x - px, z - pz);
}

function isWithin(segs, x, z, reach) {
  return segs.some((seg) => distanceTo(seg, x, z) <= reach + SLACK);
}

// 두 선분이 만나는가. 끝이 닿거나 겹쳐 놓인 것도 만난 것이다.
function touches(a, b) {
  const sideOf = ([x1, z1, x2, z2], x, z) =>
    Math.sign((x2 - x1) * (z - z1) - (z2 - z1) * (x - x1));
  const isSplit = (p, q) => sideOf(p, q[0], q[1]) * sideOf(p, q[2], q[3]) < 0;
  return (
    (isSplit(a, b) && isSplit(b, a)) ||
    isWithin([a], b[0], b[1], 0) ||
    isWithin([a], b[2], b[3], 0) ||
    isWithin([b], a[0], a[1], 0) ||
    isWithin([b], a[2], a[3], 0)
  );
}

function boundsOf(segs) {
  const box = { x0: Infinity, x1: -Infinity, z0: Infinity, z1: -Infinity };
  for (const [x1, z1, x2, z2] of segs) {
    box.x0 = Math.min(box.x0, x1, x2);
    box.x1 = Math.max(box.x1, x1, x2);
    box.z0 = Math.min(box.z0, z1, z2);
    box.z1 = Math.max(box.z1, z1, z2);
  }
  return box;
}

function centerOf({ x0, x1, z0, z1 }) {
  return [(x0 + x1) / 2, (z0 + z1) / 2];
}

function padded({ x0, x1, z0, z1 }, by) {
  return { x0: x0 - by, x1: x1 + by, z0: z0 - by, z1: z1 + by };
}

function isInside({ x0, x1, z0, z1 }, x, z) {
  return x >= x0 && x <= x1 && z >= z0 && z <= z1;
}

// 선분에서 상자 안에 든 부분. 없으면 null
function clip(seg, { x0, x1, z0, z1 }) {
  let [from, to] = [0, 1];
  for (const [start, end, min, max] of [
    [seg[0], seg[2], x0, x1],
    [seg[1], seg[3], z0, z1],
  ]) {
    const delta = end - start;
    if (delta === 0) {
      if (start < min || start > max) return null;
      continue;
    }
    const [near, far] = [(min - start) / delta, (max - start) / delta];
    from = Math.max(from, Math.min(near, far));
    to = Math.min(to, Math.max(near, far));
  }
  if (from === 0 && to === 1) return seg; // 다시 계산하면 끝자리가 달라져 길이가 어긋난다
  return from < to ? [...pointAt(seg, from), ...pointAt(seg, to)] : null;
}

// (x, z) => 거기서 reach 안에 있을 수 있는 선분들. area 밖은 빈 배열이다.
// 메시가 수십만 조각이거나 집보다 훨씬 커도 area 에 걸친 부분만 칸에 나눠 담는다.
function nearby(segs, area, reach) {
  const size = 0.1;
  const columns = Math.floor((area.x1 - area.x0) / size) + 1;
  const rows = Math.floor((area.z1 - area.z0) / size) + 1;
  const cells = Array.from({ length: columns * rows }, () => []);
  const span = reach + size * Math.SQRT1_2; // 칸 가운데에서 잰 거리
  const range = (from, to, origin, count) => [
    Math.max(0, Math.floor((Math.min(from, to) - reach - origin) / size)),
    Math.min(
      count - 1,
      Math.floor((Math.max(from, to) + reach - origin) / size),
    ),
  ];
  for (const seg of segs) {
    const part = clip(seg, padded(area, reach));
    if (!part) continue;
    const [i0, i1] = range(part[0], part[2], area.x0, columns);
    const [j0, j1] = range(part[1], part[3], area.z0, rows);
    for (let i = i0; i <= i1; i++) {
      for (let j = j0; j <= j1; j++) {
        const x = area.x0 + (i + 0.5) * size;
        const z = area.z0 + (j + 0.5) * size;
        if (distanceTo(part, x, z) <= span) cells[i * rows + j].push(seg);
      }
    }
  }
  return (x, z) =>
    isInside(area, x, z)
      ? cells[
          Math.floor((x - area.x0) / size) * rows +
            Math.floor((z - area.z0) / size)
        ]
      : [];
}
