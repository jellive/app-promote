// 정답 도면 → scene.js 글자. 모델이 내는 scene.js 와 같은 약속을 지켜 뷰어와 채점기가 똑같이 부른다.
import {
  DOOR_HEAD,
  WINDOW_HEAD,
  WINDOW_SILL,
  pointOn,
  walls,
} from "./plan.mjs";

export function truthScene(plan) {
  const solids = walls(plan).flatMap((wall) => solidsOf(wall, plan.ceiling));
  const panes = walls(plan).flatMap((wall) =>
    wall.openings
      .filter((o) => o.kind === "window")
      .map((o) => {
        const middle = (wall.lo + wall.hi) / 2;
        const ends = [o.from, o.from + o.width];
        const [near, far] = [middle - 10, middle + 10].map((t) =>
          ends.map((s) => pointOn(wall, s, t)),
        );
        const outline = [near[0], near[1], far[1], far[0]];
        return [`glass_${o.id}`, meters(outline), WINDOW_SILL, WINDOW_HEAD];
      }),
  );
  const items = plan.furniture.map(({ id, x, y, w, d }) => {
    const outline = [
      [x, y],
      [x + w, y],
      [x + w, y + d],
      [x, y + d],
    ];
    return [`item_${id}`, meters(outline)];
  });
  return `// 정답 도면 "${plan.id}" 로 만든 장면 (lab/floorplan/truth-scene.mjs)
// 바닥 모양은 도면 좌표 [x, y](m), 높이는 mm
const FLOOR = ${JSON.stringify(meters(plan.outer))};
const WALLS = ${rows(solids)};
const PANES = ${rows(panes)};
const ITEMS = ${rows(items)}; // 도면에 가구 높이는 없다

export function createScene(THREE) {
  const scene = new THREE.Scene();
  const paint = (color, options) =>
    new THREE.MeshStandardMaterial({ color, roughness: 0.9, ...options });
  const add = (name, outline, bottom, top, material) => {
    const corners = outline.map(([x, y]) => new THREE.Vector2(x, y));
    const geometry = new THREE.ExtrudeGeometry(new THREE.Shape(corners), {
      depth: (top - bottom) / 1000,
      bevelEnabled: false,
    });
    geometry.rotateX(-Math.PI / 2); // 도면 (x, y) → 장면 (x, -y), 두께는 위로
    const mesh = new THREE.Mesh(geometry, material);
    mesh.name = name;
    mesh.position.y = bottom / 1000;
    scene.add(mesh);
  };
  const [floor, wall, item] = [paint(0xc9a87c), paint(0xf1ede4), paint(0x5b7c99)];
  const glass = paint(0x9fd3e6, { transparent: true, opacity: 0.35 });
  add("floor", FLOOR, -50, 0, floor);
  for (const [outline, ...heights] of WALLS) add("wall", outline, ...heights, wall);
  for (const [name, outline, ...heights] of PANES) add(name, outline, ...heights, glass);
  for (const [name, outline] of ITEMS) add(name, outline, 0, 800, item);
  return scene;
}
`;
}

// 벽을 개구부에서 끊은 기둥들과 개구부 위아래 조각. 양 끝은 벽이 맞물린 비스듬한 면 그대로다.
function solidsOf(wall, ceiling) {
  const { corners, lo, hi } = wall;
  const cut = (s) => [pointOn(wall, s, lo), pointOn(wall, s, hi)];
  const solids = [];
  const add = (start, end, bottom, top) => {
    if (String(start) === String(end)) return; // 개구부가 벽 끝에 붙었다
    const outline = [start[0], end[0], end[1], start[1]];
    solids.push([meters(outline), bottom, top]);
  };
  let start = [corners[0], corners[3]];
  for (const o of [...wall.openings].sort((p, q) => p.from - q.from)) {
    const [from, to] = [cut(o.from), cut(o.from + o.width)];
    const isDoor = o.kind === "door";
    add(start, from, 0, ceiling);
    if (!isDoor) add(from, to, 0, WINDOW_SILL);
    add(from, to, isDoor ? DOOR_HEAD : WINDOW_HEAD, ceiling);
    start = to;
  }
  add(start, [corners[1], corners[2]], 0, ceiling);
  return solids;
}

const meters = (points) =>
  points.map((p) => p.map((v) => Number((v / 1000).toFixed(6))));

const rows = (list) =>
  `[\n${list.map((row) => `  ${JSON.stringify(row)},\n`).join("")}]`;
