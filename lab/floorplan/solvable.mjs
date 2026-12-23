// 도면 그림만 보고 모든 좌표를 구할 수 있는지 확인한다.
import { anchors, isOnMiddle, pointOn, walls } from "./plan.mjs";

// 그림에 숫자로 적히는 것 전부. drawSvg 가 이 목록을 그대로 그리고 undetermined 가 이 목록만 근거로 쓴다.
// side "label" 은 치수선 대신 이름표에 적힌다: 가구 이름 아래 가로×세로, START 옆 (x, y).
// measured 도면의 이름표에는 숫자가 없다.
export function writtenDims(plan) {
  if (plan.measured) return plan.dims;
  const label = (axis, from, to) => ({ axis, from, to, side: "label" });
  return [
    ...plan.dims,
    ...plan.furniture.flatMap(({ id }) => [
      label("x", `${id}.min`, `${id}.max`),
      label("y", `${id}.min`, `${id}.max`),
    ]),
    label("x", "origin", "start"),
    label("y", "origin", "start"),
  ];
}

// 그림만으로 정해지지 않는 좌표 이름(`<anchors 이름>.<축>`)
export function undetermined(plan) {
  const at = anchors(plan);
  // 가로·세로 전체 길이가 적혀 있으면 축척을 알아 나머지는 그림에서 잰다
  if (plan.measured && ["x", "y"].every((axis) => hasFullDim(plan, at, axis))) {
    return [];
  }
  const all = walls(plan);
  const same = []; // [좌표, 좌표]: 둘의 차를 알므로 하나를 알면 다른 하나도 안다
  const onSlant = []; // [안벽 끝, 벽]: 비스듬한 벽에 닿은 끝. 벽 양 끝과 한 축을 알면 다른 축도 안다

  const lieOn = (point, wall) => {
    if (wall.u[1] === 0) same.push([`${point}.y`, `${wall.ends[0]}.y`]);
    else if (wall.u[0] === 0) same.push([`${point}.x`, `${wall.ends[0]}.x`]);
    else onSlant.push([point, wall]);
  };

  // 근거 1: 그림에 적힌 치수
  for (const { axis, from, to } of writtenDims(plan)) {
    same.push([`${from}.${axis}`, `${to}.${axis}`]);
  }
  // 근거 2: 원점은 바깥벽의 왼쪽 아래 모서리다
  const corner = plan.outer.findIndex(([x, y]) => x === 0 && y === 0);
  for (const axis of ["x", "y"]) {
    same.push([`origin.${axis}`, `outer.${corner}.${axis}`]);
  }
  for (const wall of all) {
    // 근거 3: 가로·세로로 그려진 벽은 양 끝의 y(x)가 같다
    lieOn(wall.ends[1], wall);
    // 근거 4: 문·창은 자기 벽 위에 있다
    for (const o of wall.openings) {
      lieOn(`${o.id}.start`, wall);
      lieOn(`${o.id}.end`, wall);
    }
  }
  // 근거 5: 안벽의 중심선은 맞닿은 벽의 두께 가운데에서 끝난다(범례에 적고 parsePlan 이 지킨다)
  for (const { id } of plan.inner) {
    for (const end of [`${id}.a`, `${id}.b`]) {
      for (const wall of all) {
        if (wall.id !== id && isOnMiddle(wall, ...at[end])) lieOn(end, wall);
      }
    }
  }
  // 근거 6: 벽에 붙여 그린 가구는 벽과 틈이 없다(범례에 적는다)
  for (const f of plan.furniture) {
    for (const wall of all) {
      for (const end of ["min", "max"]) {
        if (touches(f, end, wall)) lieOn(`${f.id}.${end}`, wall);
      }
    }
  }

  const known = new Set(["origin.x", "origin.y"]);
  const bothKnown = (point) =>
    known.has(`${point}.x`) && known.has(`${point}.y`);
  for (let before = 0; before !== known.size;) {
    before = known.size;
    for (const pair of same) {
      if (pair.some((name) => known.has(name)))
        pair.forEach((n) => known.add(n));
    }
    for (const [point, wall] of onSlant) {
      if (!wall.ends.every(bothKnown)) continue;
      const names = [`${point}.x`, `${point}.y`];
      if (names.some((n) => known.has(n))) names.forEach((n) => known.add(n));
    }
  }
  return Object.keys(at)
    .flatMap((point) => [`${point}.x`, `${point}.y`])
    .filter((name) => !known.has(name));
}

function hasFullDim(plan, at, axis) {
  const i = axis === "x" ? 0 : 1;
  const full = Math.max(...plan.outer.map((p) => p[i]));
  return plan.dims.some(
    (d) => d.axis === axis && Math.abs(at[d.to][i] - at[d.from][i]) === full,
  );
}

const MIN_CONTACT = 100; // mm, 이보다 짧게 닿으면 그림에서 붙었는지 알아보기 어렵다

// 가구의 왼쪽·아래(min) 또는 오른쪽·위(max) 변이 가로·세로 벽의 겉면에 붙어 있는가.
// 문 자리는 벽이 아니다. 창 자리는 그림에 벽 테두리 선이 보이므로 벽으로 친다.
function touches({ x, y, w, d }, end, wall) {
  const [across, along] = wall.u[1] === 0 ? [1, 0] : [0, 1];
  if (wall.u[across] !== 0) return false;
  const min = [x, y];
  const max = [x + w, y + d];
  const edge = (end === "min" ? min : max)[across];
  // 가구 변이 벽의 p~q 구간과 나란히 겹치는 길이
  const overlap = (p, q) =>
    Math.max(
      0,
      Math.min(max[along], Math.max(p[along], q[along])) -
        Math.max(min[along], Math.min(p[along], q[along])),
    );
  const { corners, openings } = wall;
  return [
    [corners[0], corners[1]],
    [corners[2], corners[3]],
  ].some(([p, q]) => {
    if (Math.abs(p[across] - edge) > 1e-6) return false;
    const gaps = openings
      .filter((o) => o.kind === "door")
      .map((o) =>
        overlap(pointOn(wall, o.from, 0), pointOn(wall, o.from + o.width, 0)),
      );
    return gaps.reduce((left, gap) => left - gap, overlap(p, q)) >= MIN_CONTACT;
  });
}
