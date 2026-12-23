// 채점기를 시험하는 장면들. 정답 도면을 여러 방식으로 짓고(STYLES), 한 군데씩 틀리게도 짓는다.
// 브라우저에서도 불리므로 Node·DOM API 를 쓰지 않는다.
//
// 벽 하나의 명세(m): 바닥의 시작점 (x, z) 와 방향 angle, 벽을 따라 s0~s1, 두께 방향 lo~hi, 구멍 holes.
// 벽 자기 좌표에서 X = 벽을 따라, Y = 위, Z = -t(plan.mjs 의 t) 다.
// 바깥벽 모서리의 안쪽 각이 90°보다 작으면 직사각형 벽이 모서리 밖으로 나가 정답과 어긋난다.
import { DOOR_HEAD, WINDOW_HEAD, WINDOW_SILL, walls } from "./plan.mjs";
import { CUT_HEIGHTS } from "./score.mjs";

const M = 0.001;

export function fixtures(THREE, plan) {
  const build = (style, edit) => house(THREE, plan, style, edit);
  const [innerDoor] = plan.openings.filter(
    (o) => o.kind === "door" && plan.inner.some((w) => w.id === o.wall),
  );
  const [firstWindow] = plan.openings.filter((o) => o.kind === "window");
  const inner = plan.inner.at(-1).id;
  const xs = plan.outer.map(([x]) => x * M);
  const zs = plan.outer.map(([, y]) => -y * M);
  // 정답 건물의 가운데를 두고 뒤집는다: x → (최소 + 최대) - x
  const [sumX, sumZ] = [xs, zs].map((v) => Math.min(...v) + Math.max(...v));
  const flipped = (sx, sz) => {
    const scene = build("boxes");
    scene.scale.set(sx, 1, sz);
    scene.position.set(sx < 0 ? sumX : 0, 0, sz < 0 ? sumZ : 0);
    return scene;
  };
  const shifted = (dx, dz) => {
    const scene = build("boxes");
    scene.position.set(dx, 0, dz);
    return scene;
  };
  return {
    ...Object.fromEntries(
      Object.keys(STYLES).map((style) => [style, build(style)]),
    ),
    "named-ancestors": build("boxes", { naming: "ancestors" }),
    "glass-by-name": build("boxes", { glass: "name" }),
    "glass-by-opacity": build("boxes", { glass: "opacity" }),
    "no-glass": build("boxes", { glass: "none" }),
    empty: new THREE.Scene(),
    invisible: hideWalls(THREE, build("boxes")),
    "missing-wall": build("boxes", { walls: without(inner) }),
    "moved-wall": build("boxes", { walls: moved(inner, 0.2) }),
    "extra-wall": build("boxes", { walls: withExtra(plan.rooms.at(-1).at) }),
    "filled-door": build("boxes", { holes: (h) => h.id !== innerDoor.id && h }),
    "full-height-window": build("boxes", {
      holes: (h) => (h.id === firstWindow.id ? { ...h, bottom: 0 } : h),
    }),
    "opaque-pane": build("boxes", { opaquePane: firstWindow.id }),
    mirrored: flipped(-1, 1),
    "mirrored-z": flipped(1, -1),
    "rotated-180": flipped(-1, -1),
    "shifted-0.5m": shifted(0.3, 0.4),
    "shifted-0.03m": shifted(0.03, 0),
    "furniture-moved": build("boxes", {
      item: (f) => (f === plan.furniture[0] ? { ...f, x: f.x + 1000 } : f),
    }),
  };
}

// 벽을 뺀 것은 한 가지로 짓고 벽만 style 대로 짓는다.
//   walls(specs)  벽 명세 목록을 바꾼다
//   holes(hole)   구멍을 바꾼다. 거짓이면 메운다
//   item(f)       가구를 바꾼다
//   glass         유리를 알리는 방법: both | name | opacity | none
//   naming        mesh(메시에 이름) | ancestors(묶음에만 이름)
//   opaquePane    이 창에 이름 없는 불투명 판을 단다
export function house(THREE, plan, style = "boxes", edit = {}) {
  const { holes = (h) => h, item = (f) => f, glass = "both" } = edit;
  const scene = new THREE.Scene();
  const height = plan.ceiling * M;
  const paint = (options) =>
    new THREE.MeshStandardMaterial({ color: 0xd8d4cc, ...options });

  const specs = walls(plan).map((wall) => ({
    ...wallSpec(wall),
    holes: wall.openings.map(holeSpec).map(holes).filter(Boolean),
  }));
  const built = edit.walls ? edit.walls(specs) : specs;
  STYLES[style](THREE, scene, built, height, paint());

  const [width, depth] = [0, 1].map((k) =>
    Math.max(...plan.outer.map((p) => p[k] * M)),
  );
  const floor = box(THREE, [width, 0.1, depth], paint());
  floor.name = "floor";
  floor.position.set(width / 2, -0.05, -depth / 2);
  scene.add(floor);

  const add = (parent, name, ...meshes) => {
    const group = new THREE.Group();
    group.add(...meshes);
    if (edit.naming === "ancestors") group.name = name;
    else meshes.forEach((mesh) => (mesh.name = name));
    parent.add(group);
  };
  for (const f of plan.furniture.map(item)) {
    const [w, d] = [f.w * M, f.d * M];
    // 앞뒤 두 부품을 합쳐야 가구 크기가 된다
    const parts = [0.5, 0.8].map((tall, i) => {
      const part = box(THREE, [w, tall, d / 2], paint());
      part.position.set(
        f.x * M + w / 2,
        tall / 2,
        -f.y * M - (d * (1 + 2 * i)) / 4,
      );
      return part;
    });
    add(scene, `item_${f.id}`, ...parts);
  }
  for (const spec of built) {
    for (const hole of spec.holes) {
      if (hole.kind !== "window") continue;
      const isOpaque = hole.id === edit.opaquePane;
      if (glass === "none" && !isOpaque) continue;
      const pane = box(
        THREE,
        [hole.to - hole.from, hole.top - hole.bottom, 0.02],
        paint(
          isOpaque || glass === "name"
            ? {}
            : { transparent: true, opacity: 0.3 },
        ),
      );
      pane.position.set(
        (hole.from + hole.to) / 2,
        (hole.bottom + hole.top) / 2,
        -(spec.lo + spec.hi) / 2,
      );
      const isNamed = !isOpaque && glass !== "opacity";
      const frame = wallGroup(THREE, scene, spec);
      if (isNamed) add(frame, `glass_${hole.id}`, pane);
      else frame.add(pane);
    }
  }
  return scene;
}

function wallSpec({ id, a, u, lo, hi, length, corners }) {
  // 안쪽 면이 바깥면보다 길면(꺾인 모서리) 그만큼 늘려야 모서리가 찬다
  const along = ([x, y]) => (x - a[0]) * u[0] + (y - a[1]) * u[1];
  return {
    id,
    x: a[0] * M,
    z: -a[1] * M,
    angle: Math.atan2(u[1], u[0]),
    s0: Math.min(0, along(corners[3])) * M,
    s1: Math.max(length, along(corners[2])) * M,
    lo: lo * M,
    hi: hi * M,
  };
}

function holeSpec({ id, kind, from, width }) {
  const isDoor = kind === "door";
  return {
    id,
    kind,
    from: from * M,
    to: (from + width) * M,
    bottom: isDoor ? 0 : WINDOW_SILL * M,
    top: (isDoor ? DOOR_HEAD : WINDOW_HEAD) * M,
  };
}

const without = (id) => (specs) => specs.filter((spec) => spec.id !== id);
const moved = (id, by) => (specs) =>
  specs.map((spec) =>
    spec.id === id ? { ...spec, lo: spec.lo + by, hi: spec.hi + by } : spec,
  );
const withExtra =
  ([x, y]) =>
  (specs) => [
    ...specs,
    {
      id: "extra",
      x: x * M,
      z: -y * M,
      angle: 0,
      s0: -0.5,
      s1: 0.5,
      lo: -0.06,
      hi: 0.06,
      holes: [],
    },
  ];

// 안 보이게 하는 세 가지 방법을 돌아가며 쓴다
function hideWalls(THREE, scene) {
  const hidden = [
    (group) => (group.visible = false),
    (group) => group.children.forEach((m) => (m.material = off)),
    (group) => group.children.forEach((m) => (m.material = clear)),
  ];
  const off = new THREE.MeshStandardMaterial({ visible: false });
  const clear = new THREE.MeshStandardMaterial({
    transparent: true,
    opacity: 0,
  });
  scene.children
    .filter((object) => object.userData.isWall)
    .forEach((group, i) => hidden[i % hidden.length](group));
  return scene;
}

function box(THREE, size, material) {
  return new THREE.Mesh(new THREE.BoxGeometry(...size), material);
}

// 벽 자기 좌표로 그릴 수 있는 묶음
function wallGroup(THREE, parent, { x, z, angle }) {
  const group = new THREE.Group();
  group.position.set(x, 0, z);
  group.rotation.y = angle;
  parent.add(group);
  return group;
}

// 벽을 채우는 겹치지 않는 직사각형들
function solids({ s0, s1, holes }, height) {
  const list = [];
  let s = s0;
  const add = (from, to, y0, y1) => {
    if (to > from && y1 > y0) list.push({ s0: from, s1: to, y0, y1 });
  };
  for (const h of [...holes].sort((p, q) => p.from - q.from)) {
    add(s, h.from, 0, height);
    add(h.from, h.to, 0, h.bottom);
    add(h.from, h.to, h.top, height);
    s = h.to;
  }
  add(s, s1, 0, height);
  return list;
}

function eachSolid(specs, height, visit) {
  for (const spec of specs) {
    for (const solid of solids(spec, height)) visit(spec, solid);
  }
}

function solidBox(THREE, spec, { s0, s1, y0, y1 }, material) {
  const mesh = box(THREE, [s1 - s0, y1 - y0, spec.hi - spec.lo], material);
  mesh.position.set((s0 + s1) / 2, (y0 + y1) / 2, -(spec.lo + spec.hi) / 2);
  return mesh;
}

// split(spec, solid) 이 낸 직사각형마다 상자 하나
function boxes(split, materialOf = (material) => material) {
  return (THREE, scene, specs, height, material) => {
    for (const spec of specs) {
      const group = wallGroup(THREE, scene, spec);
      group.userData.isWall = true;
      for (const solid of solids(spec, height).flatMap((s) => split(s, spec))) {
        group.add(solidBox(THREE, spec, solid, materialOf(material, THREE)));
      }
    }
  };
}

// 이웃 직사각형 속으로 파고들게 늘리고 가운데를 겹쳐 둘로 나눈다
function overlapped(solid, { s0, s1, holes }) {
  const isPost = !holes.some((h) => h.from < solid.s1 && h.to > solid.s0);
  if (isPost) {
    const middle = (solid.s0 + solid.s1) / 2;
    const lap = (solid.s1 - solid.s0) / 8;
    return [
      { ...solid, s1: middle + lap },
      { ...solid, s0: middle - lap },
      solid,
    ];
  }
  const edges = [s0, s1, ...holes.flatMap((h) => [h.from, h.to])];
  const before = Math.max(...edges.filter((s) => s < solid.s0));
  const after = Math.min(...edges.filter((s) => s > solid.s1));
  return [
    {
      ...solid,
      s0: Math.max(before, solid.s0 - 0.15),
      s1: Math.min(after, solid.s1 + 0.15),
    },
  ];
}

// 채점기가 자르는 바로 그 높이에서 나눠 쌓는다
function stacked(solid) {
  const cuts = CUT_HEIGHTS.filter((y) => y > solid.y0 && y < solid.y1);
  const ys = [solid.y0, ...cuts, solid.y1];
  return cuts.concat(solid.y1).map((y1, i) => ({ ...solid, y0: ys[i], y1 }));
}

// 꼭짓점이 5cm 마다 있어 채점기가 벽을 가로지르는 자리와 겹친다
function subdivided(THREE, scene, specs, height, material) {
  eachSolid(specs, height, (spec, solid) => {
    const mesh = solidBox(THREE, spec, solid, material);
    const { width, height: tall, depth } = mesh.geometry.parameters;
    const parts = [width, tall].map((size) => Math.round(size / 0.05));
    mesh.geometry = new THREE.BoxGeometry(width, tall, depth, ...parts);
    wallGroup(THREE, scene, spec).add(mesh);
  });
}

function extruded(THREE, scene, specs, height, material) {
  for (const spec of specs) {
    const { s0, s1, lo, hi } = spec;
    const holes = [...spec.holes].sort((p, q) => p.from - q.from);
    const shape = new THREE.Shape().moveTo(s0, 0);
    for (const { from, to, top } of holes.filter((h) => h.bottom === 0)) {
      shape.lineTo(from, 0).lineTo(from, top).lineTo(to, top).lineTo(to, 0);
    }
    shape.lineTo(s1, 0).lineTo(s1, height).lineTo(s0, height).closePath();
    for (const { from, to, bottom, top } of holes.filter((h) => h.bottom)) {
      shape.holes.push(
        new THREE.Path()
          .moveTo(from, bottom)
          .lineTo(from, top)
          .lineTo(to, top)
          .lineTo(to, bottom)
          .closePath(),
      );
    }
    const geometry = new THREE.ExtrudeGeometry(shape, {
      depth: hi - lo,
      bevelEnabled: false,
    });
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.z = -hi;
    wallGroup(THREE, scene, spec).add(mesh);
  }
}

// 상자 하나를 여러 번 찍는다. 메시 자체도 옮기고 돌려 두고, 쓰지 않는 자리를 하나 남긴다.
function instanced(THREE, scene, specs, height, material) {
  const matrices = [];
  eachSolid(specs, height, (spec, solid) => {
    const group = wallGroup(THREE, new THREE.Group(), spec);
    const mesh = solidBox(THREE, spec, solid, material);
    mesh.scale.set(solid.s1 - solid.s0, solid.y1 - solid.y0, spec.hi - spec.lo);
    group.add(mesh).updateMatrixWorld(true);
    matrices.push(mesh.matrixWorld);
  });
  const mesh = new THREE.InstancedMesh(
    new THREE.BoxGeometry(1, 1, 1),
    material,
    matrices.length + 1,
  );
  mesh.position.set(2, 0, -3);
  mesh.rotation.y = 0.4;
  mesh.updateMatrixWorld(true);
  const back = mesh.matrixWorld.clone().invert();
  matrices.forEach((m, i) => mesh.setMatrixAt(i, m.premultiply(back)));
  mesh.setMatrixAt(
    matrices.length,
    back.clone().scale(new THREE.Vector3(9, 9, 9)),
  );
  mesh.count = matrices.length;
  scene.add(mesh);
}

// 한쪽이 뒤집힌 묶음 속에 mm 단위로 짓는다
function nestedNegativeScale(THREE, scene, specs, height, material) {
  const outer = new THREE.Group();
  outer.position.set(3, 0, 1);
  outer.scale.set(-1, 1, 1);
  const inner = new THREE.Group();
  inner.rotation.y = 0.7;
  inner.scale.setScalar(M);
  scene.add(outer.add(inner));
  scene.updateMatrixWorld(true);
  const back = inner.matrixWorld.clone().invert();
  eachSolid(specs, height, (spec, solid) => {
    const geometry = bake(THREE, spec, solid, material).applyMatrix4(back);
    inner.add(new THREE.Mesh(geometry, material));
  });
}

// 두께 없는 판만으로: 벽마다 앞뒤 두 장과 끝을 막는 판
function doublePlanes(THREE, scene, specs, height, material) {
  for (const spec of specs) {
    const group = wallGroup(THREE, scene, spec);
    const plane = (width, tall, x, y, z, turn) => {
      const mesh = new THREE.Mesh(
        new THREE.PlaneGeometry(width, tall),
        material,
      );
      mesh.position.set(x, y, z);
      mesh.rotation.y = turn;
      group.add(mesh);
    };
    for (const { s0, s1, y0, y1 } of solids(spec, height)) {
      const [x, y, tall] = [(s0 + s1) / 2, (y0 + y1) / 2, y1 - y0];
      plane(s1 - s0, tall, x, y, -spec.lo, 0);
      plane(s1 - s0, tall, x, y, -spec.hi, Math.PI);
      if (tall < height) continue; // 문·창의 위아래는 옆 판에 가려진다
      const [thick, z] = [spec.hi - spec.lo, -(spec.lo + spec.hi) / 2];
      plane(thick, tall, s0, y, z, -Math.PI / 2);
      plane(thick, tall, s1, y, z, Math.PI / 2);
    }
  }
}

// 온 집의 벽을 세계 좌표의 도형 하나로 합친다
function merged(isIndexed) {
  return (THREE, scene, specs, height, material) => {
    const [points, index] = [[], []];
    eachSolid(specs, height, (spec, solid) => {
      let geometry = bake(THREE, spec, solid, material);
      if (!isIndexed) geometry = geometry.toNonIndexed();
      const first = points.length / 3;
      for (const k of geometry.index?.array ?? []) index.push(first + k);
      for (const v of geometry.attributes.position.array) points.push(v);
    });
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute(
      "position",
      new THREE.Float32BufferAttribute(points, 3),
    );
    if (isIndexed) geometry.setIndex(index);
    scene.add(new THREE.Mesh(geometry, material));
  };
}

function bake(THREE, spec, solid, material) {
  const mesh = solidBox(THREE, spec, solid, material);
  wallGroup(THREE, new THREE.Group(), spec).add(mesh).updateMatrixWorld(true);
  return mesh.geometry.applyMatrix4(mesh.matrixWorld);
}

// 면마다 재질이 다르고 위아래 면은 그리지 않는다
const perFace = (material, THREE) =>
  Array.from({ length: 6 }, (_, i) =>
    i === 2 || i === 3
      ? new THREE.MeshStandardMaterial({ visible: false })
      : material,
  );

const STYLES = {
  boxes: boxes((solid) => [solid]),
  "overlapping-boxes": boxes(overlapped),
  "split-at-cuts": boxes(stacked),
  "material-array": boxes((solid) => [solid], perFace),
  subdivided,
  extruded,
  instanced,
  "nested-negative-scale": nestedNegativeScale,
  "double-planes": doublePlanes,
  "non-indexed": merged(false),
  "merged-indexed": merged(true),
};
