// 도면 형식과 정답 계산. 브라우저 채점에서도 불리므로 Node·DOM API 를 쓰지 않는다.
//
// 도면 좌표는 mm 이고 y 가 위쪽이다. 장면 좌표는 m 이고 (x, y) → (x/1000, -y/1000) = (x, z) 다.
// 벽마다 자기 좌표 (s, t) 를 쓴다: s 는 벽 시작점에서 벽을 따라 잰 거리, t 는 진행 방향 왼쪽으로 잰 거리.
//   바깥벽 o<n>: outer[n] → outer[n+1], 바깥면이 t = 0, 안쪽 면이 t = outerThickness
//   안벽: a → b, 중심선이 t = 0, 두 겉면이 t = ±innerThickness/2

export const DOOR_HEAD = 2100;
export const WINDOW_SILL = 900;
export const WINDOW_HEAD = 2100;

const EPS = 1e-6; // mm, 부동소수 오차
const PROBE = 1; // mm, 겉면의 안팎을 확인할 때 떼는 거리

const SIDES = { x: ["top", "bottom", "in"], y: ["left", "right", "in"] };

export function parsePlan(json) {
  const plan = JSON.parse(JSON.stringify(json));
  checkShape(plan);
  deepFreeze(plan); // 벽 계산을 plan 객체에 묶어 기억하므로 바뀌면 안 된다
  checkGeometry(plan);
  return plan;
}

export function wallQuads(plan) {
  return walls(plan).map(({ id, corners }) => ({
    id,
    corners: corners.map(toScene),
  }));
}

export function isSolid(plan, x, z, h) {
  return solidAt(plan, x * 1000, -z * 1000, h * 1000);
}

export function truthFaces(plan, h, step = 0.02) {
  const height = h * 1000;
  const faces = [];
  for (const wall of walls(plan)) {
    const edges = wall.corners.map((p, i) => [p, wall.corners[(i + 1) % 4]]);
    for (const o of wall.openings) {
      if (!isOpenAt(o, height)) continue;
      const end = o.from + o.width;
      edges.push([
        pointOn(wall, o.from, wall.lo),
        pointOn(wall, o.from, wall.hi),
      ]);
      edges.push([pointOn(wall, end, wall.hi), pointOn(wall, end, wall.lo)]);
    }
    // 모든 변은 벽 속을 왼쪽에 두므로 오른쪽이 바깥이다. 바깥이 비어 있고 안이 차 있는 점만 겉면이다.
    for (const [p, q] of edges) {
      const [dx, dy] = [q[0] - p[0], q[1] - p[1]];
      const length = Math.hypot(dx, dy);
      const out = [(dy / length) * PROBE, (-dx / length) * PROBE];
      const count = Math.ceil(length / (step * 1000) - EPS);
      for (let i = 0; i < count; i++) {
        const k = (i + 0.5) / count;
        const [x, y] = [p[0] + dx * k, p[1] + dy * k];
        if (
          solidAt(plan, x - out[0], y - out[1], height) &&
          !solidAt(plan, x + out[0], y + out[1], height)
        ) {
          const [sx, sz] = toScene([x, y]);
          faces.push({ x: sx, z: sz, wall: wall.id });
        }
      }
    }
  }
  return faces;
}

// 치수가 가리킬 수 있는 점의 이름과 도면 좌표(mm).
// 개구부 점은 바깥벽이면 바깥면 위, 안벽이면 중심선 위에 있다.
export function anchors(plan) {
  const at = { origin: [0, 0] };
  plan.outer.forEach((p, i) => (at[`outer.${i}`] = p));
  for (const { id, a, b } of plan.inner) {
    at[`${id}.a`] = a;
    at[`${id}.b`] = b;
  }
  for (const wall of walls(plan)) {
    for (const o of wall.openings) {
      at[`${o.id}.start`] = pointOn(wall, o.from, 0);
      at[`${o.id}.end`] = pointOn(wall, o.from + o.width, 0);
    }
  }
  for (const { id, x, y, w, d } of plan.furniture) {
    at[`${id}.min`] = [x, y];
    at[`${id}.max`] = [x + w, y + d];
  }
  at.start = plan.start;
  return at;
}

const cache = new WeakMap();

// { id, a, b, u, n, length, lo, hi, corners, ends, openings }
// corners 는 도면에서 반시계: 시작 lo → 끝 lo → 끝 hi → 시작 hi. ends 는 a, b 의 anchors 이름.
export function walls(plan) {
  let list = cache.get(plan);
  if (!list) cache.set(plan, (list = buildWalls(plan)));
  return list;
}

function buildWalls(plan) {
  const { outer, outerThickness, innerThickness } = plan;
  const next = (i) => (i + 1) % outer.length;
  const edges = outer.map((p, i) => axisOf(p, outer[next(i)]));
  // 이웃한 두 바깥벽의 안쪽 면이 만나는 점. 여기서 비스듬히 맞물려 모서리에 틈이 없다.
  const miter = (i) => {
    const [n, m] = [edges[i].n, edges.at(i - 1).n];
    const k = outerThickness / (1 + n[0] * m[0] + n[1] * m[1]);
    return [outer[i][0] + (n[0] + m[0]) * k, outer[i][1] + (n[1] + m[1]) * k];
  };
  const half = innerThickness / 2;
  const list = [
    ...edges.map((edge, i) => ({
      ...edge,
      id: `o${i}`,
      lo: 0,
      hi: outerThickness,
      corners: [outer[i], outer[next(i)], miter(next(i)), miter(i)],
      ends: [`outer.${i}`, `outer.${next(i)}`],
    })),
    ...plan.inner.map(({ id, a, b }) => {
      const wall = { ...axisOf(a, b), id, lo: -half, hi: half };
      return {
        ...wall,
        corners: [
          pointOn(wall, 0, -half),
          pointOn(wall, wall.length, -half),
          pointOn(wall, wall.length, half),
          pointOn(wall, 0, half),
        ],
        ends: [`${id}.a`, `${id}.b`],
      };
    }),
  ];
  return list.map((wall) => ({
    ...wall,
    openings: plan.openings.filter((o) => o.wall === wall.id),
  }));
}

function axisOf(a, b) {
  const [dx, dy] = [b[0] - a[0], b[1] - a[1]];
  const length = Math.hypot(dx, dy);
  const u = [dx / length, dy / length];
  return { a, b, u, n: [-u[1], u[0]], length };
}

export function pointOn({ a, u, n }, s, t) {
  return [a[0] + u[0] * s + n[0] * t, a[1] + u[1] * s + n[1] * t];
}

function toScene([x, y]) {
  return [x / 1000, 0 - y / 1000]; // y 가 0 일 때 -0 이 되지 않게 뺀다
}

function inWall({ corners }, x, y) {
  return corners.every(([px, py], i) => {
    const [qx, qy] = corners[(i + 1) % 4];
    const [dx, dy] = [qx - px, qy - py];
    return (
      dx * (y - py) - dy * (x - px) >= -EPS * Math.max(1, Math.hypot(dx, dy))
    );
  });
}

// 점이 벽 속에 있고 두께의 한가운데인가
export function isOnMiddle(wall, x, y) {
  const t = (x - wall.a[0]) * wall.n[0] + (y - wall.a[1]) * wall.n[1];
  return inWall(wall, x, y) && Math.abs(t - (wall.lo + wall.hi) / 2) < EPS;
}

function isInHouse({ outer }, x, y) {
  let inside = false;
  outer.forEach(([px, py], i) => {
    const [qx, qy] = outer[(i + 1) % outer.length];
    if (py > y !== qy > y && x < px + ((qx - px) * (y - py)) / (qy - py)) {
      inside = !inside;
    }
  });
  return inside;
}

function isOpenAt({ kind }, height) {
  return kind === "door"
    ? height < DOOR_HEAD
    : height > WINDOW_SILL && height < WINDOW_HEAD;
}

function solidAt(plan, x, y, height) {
  if (height < 0 || height > plan.ceiling) return false;
  return walls(plan).some((wall) => {
    if (!inWall(wall, x, y)) return false;
    const s = (x - wall.a[0]) * wall.u[0] + (y - wall.a[1]) * wall.u[1];
    return !wall.openings.some(
      (o) =>
        isOpenAt(o, height) && s > o.from + EPS && s < o.from + o.width - EPS,
    );
  });
}

function fail(field, reason) {
  throw new Error(`plan.${field}: ${reason}`);
}

function deepFreeze(value) {
  if (value && typeof value === "object") {
    Object.values(value).forEach(deepFreeze);
    Object.freeze(value);
  }
}

function checkShape(plan) {
  const length = (value, field, min = 1) => {
    if (!Number.isInteger(value) || value < min) {
      fail(field, `${min} 이상의 정수(mm)여야 한다`);
    }
  };
  const point = (value, field) => {
    if (!Array.isArray(value) || value.length !== 2) {
      fail(field, "[x, y] 여야 한다");
    }
    value.forEach((v) => length(v, field, 0));
  };
  const oneOf = (value, options, field) => {
    if (!options.includes(value)) fail(field, `${options.join("|")} 중 하나`);
  };
  const text = (value, field) => {
    if (typeof value !== "string" || !value) fail(field, "글자가 있어야 한다");
  };
  const used = new Set(["origin", "outer", "start"]);
  const id = (value, field) => {
    if (typeof value !== "string" || !/^[a-z][a-z0-9-]*$/.test(value)) {
      fail(field, "영문 소문자로 시작하는 소문자·숫자·- 여야 한다");
    }
    if (/^o\d+$/.test(value)) fail(field, "o<숫자> 는 바깥벽 이름이다");
    if (used.has(value)) fail(field, `이름 ${value} 가 겹친다`);
    used.add(value);
  };
  const each = (name, check) => {
    if (!Array.isArray(plan[name])) fail(name, "배열이어야 한다");
    plan[name].forEach((item, i) => check(item, `${name}[${i}]`));
  };

  if (typeof plan.id !== "string" || !/^[a-z0-9-]+$/.test(plan.id)) {
    fail("id", "소문자·숫자·- 여야 한다");
  }
  // true 면 전체 길이만 적고 나머지는 그림에서 재게 하는 도면이다
  if (plan.measured !== undefined && typeof plan.measured !== "boolean") {
    fail("measured", "true|false 여야 한다");
  }
  length(plan.ceiling, "ceiling", Math.max(DOOR_HEAD, WINDOW_HEAD));
  length(plan.outerThickness, "outerThickness");
  length(plan.innerThickness, "innerThickness");
  each("outer", point);
  if (plan.outer.length < 3) fail("outer", "꼭짓점이 셋 이상이어야 한다");
  if (!plan.outer.some(([x, y]) => x === 0 && y === 0)) {
    fail("outer", "왼쪽 아래 모서리가 원점 [0, 0] 이어야 한다");
  }
  each("inner", (w, at) => {
    id(w.id, `${at}.id`);
    point(w.a, `${at}.a`);
    point(w.b, `${at}.b`);
    if (w.a[0] === w.b[0] && w.a[1] === w.b[1]) fail(`${at}.b`, "a 와 같다");
  });
  const wallIds = [
    ...plan.outer.map((_, i) => `o${i}`),
    ...plan.inner.map((w) => w.id),
  ];
  each("openings", (o, at) => {
    id(o.id, `${at}.id`);
    oneOf(o.kind, ["door", "window"], `${at}.kind`);
    oneOf(o.wall, wallIds, `${at}.wall`);
    length(o.from, `${at}.from`, 0);
    length(o.width, `${at}.width`);
  });
  each("furniture", (f, at) => {
    id(f.id, `${at}.id`);
    text(f.label, `${at}.label`);
    length(f.x, `${at}.x`, 0);
    length(f.y, `${at}.y`, 0);
    length(f.w, `${at}.w`);
    length(f.d, `${at}.d`);
  });
  each("rooms", (r, at) => {
    id(r.id, `${at}.id`);
    text(r.label, `${at}.label`);
    point(r.at, `${at}.at`);
  });
  point(plan.start, "start");
  each("dims", (d, at) => {
    oneOf(d.axis, ["x", "y"], `${at}.axis`);
    oneOf(d.side, SIDES[d.axis], `${at}.side`);
    if (d.side === "in") length(d.at, `${at}.at`, 0);
    else if (d.row !== undefined) length(d.row, `${at}.row`, 0);
  });
}

// 양 끝에서 PROBE 만큼 안쪽부터 20mm 이하 간격으로 찍은 자리
function samples(from, size) {
  const count = Math.ceil(size / 20);
  const inner = size - 2 * PROBE;
  return Array.from(
    { length: count + 1 },
    (_, k) => from + PROBE + (inner * k) / count,
  );
}

function checkGeometry(plan) {
  const all = walls(plan);
  const middle = (WINDOW_SILL + DOOR_HEAD) / 2; // 문도 창도 뚫려 있는 높이
  const solid = ([x, y]) => solidAt(plan, x, y, middle);
  const isInRoom = (p) => isInHouse(plan, ...p) && !solid(p);

  let area = 0;
  plan.outer.forEach(([x, y], i) => {
    const [nx, ny] = plan.outer[(i + 1) % plan.outer.length];
    area += (x * ny - nx * y) / 2;
  });
  if (!(area > 0)) fail("outer", "반시계 방향이어야 한다");
  plan.outer.forEach((_, i) => {
    const { corners, u } = all[i];
    const [end, start] = [corners[2], corners[3]];
    const inner = (end[0] - start[0]) * u[0] + (end[1] - start[1]) * u[1];
    if (!(inner > 0)) fail(`outer[${i}]`, "변이 벽 두께에 견줘 너무 짧다");
  });

  // 범례가 "안벽 중심선은 맞닿은 벽의 두께 가운데까지 이어진다"고 말하므로 다른 깊이에서 끝나면 안 된다.
  // 가운데에서 끝나도 끝면이 다 묻히지 않으면(두 중심선이 한 점에서 끝나는 ㄴ자) 모서리에 틈이 남는다.
  plan.inner.forEach((w, i) => {
    const wall = all[plan.outer.length + i];
    const others = all.filter((other) => other !== wall);
    for (const [name, s] of [
      ["a", 0],
      ["b", wall.length],
    ]) {
      const buried = [wall.lo, 0, wall.hi].map((t) =>
        others.some((other) => inWall(other, ...pointOn(wall, s, t))),
      );
      const isFree = !buried.includes(true);
      const isJoined =
        !buried.includes(false) &&
        others.some((other) => isOnMiddle(other, ...w[name]));
      if (!isFree && !isJoined) {
        fail(
          `inner[${i}].${name}`,
          "맞닿은 벽의 두께 가운데에서 끝나거나 어느 벽에도 닿지 않아야 한다",
        );
      }
    }
  });

  plan.openings.forEach((o, i) => {
    const wall = all.find((w) => w.id === o.wall);
    const end = o.from + o.width;
    // 비스듬한 벽에서는 가로·세로 치수가 개구부 폭과 달라 그림을 잘못 읽게 된다
    if (wall.u[0] !== 0 && wall.u[1] !== 0) {
      fail(`openings[${i}].wall`, "비스듬한 벽에는 문·창을 둘 수 없다");
    }
    if (end > wall.length + EPS) fail(`openings[${i}].width`, "벽보다 길다");
    if (
      wall.openings.some(
        (p) => p !== o && p.from <= end && o.from <= p.from + p.width,
      )
    ) {
      fail(`openings[${i}].from`, "같은 벽의 다른 개구부와 겹치거나 맞붙는다");
    }
    for (const s of samples(o.from, o.width)) {
      for (const t of samples(wall.lo, wall.hi - wall.lo)) {
        if (solid(pointOn(wall, s, t))) {
          fail(`openings[${i}].from`, "다른 벽이 개구부를 막는다");
        }
      }
    }
  });

  plan.furniture.forEach(({ x, y, w, d }, i) => {
    for (const px of samples(x, w)) {
      for (const py of samples(y, d)) {
        if (!isInRoom([px, py])) {
          fail(`furniture[${i}]`, "벽과 겹치거나 건물 밖에 있다");
        }
      }
    }
  });
  plan.rooms.forEach((r, i) => {
    if (!isInRoom(r.at)) fail(`rooms[${i}].at`, "벽 속이나 건물 밖에 있다");
  });
  if (!isInRoom(plan.start)) fail("start", "벽 속이나 건물 밖에 있다");

  const at = anchors(plan);
  plan.dims.forEach((d, i) => {
    for (const end of ["from", "to"]) {
      if (!Object.hasOwn(at, d[end])) {
        fail(`dims[${i}].${end}`, `${d[end]} 라는 점이 없다`);
      }
    }
    const axis = d.axis === "x" ? 0 : 1;
    // 안쪽 치수선은 외곽 범위 안에 있어야 그림 밖으로 나가지 않는다
    const reach = Math.max(...plan.outer.map((p) => p[1 - axis]));
    if (d.side === "in" && d.at > reach) {
      fail(`dims[${i}].at`, `외곽 범위(0~${reach})를 벗어난다`);
    }
    if (Math.abs(at[d.to][axis] - at[d.from][axis]) < 1) {
      fail(`dims[${i}].to`, "길이가 0 이다");
    }
  });
}
