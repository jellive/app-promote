// 장면의 메시를 수평으로 자른다. 채점하는 브라우저에서도 불리므로 Node·DOM API 를 쓰지 않고,
// three 는 장면을 만든 쪽의 것을 인자로 받는다.

const EPS = 1e-5; // m. 꼭짓점은 32비트 소수라 같은 높이라도 이보다 작게 어긋난다
const HIDDEN_OPACITY = 0.05;
const GLASS_OPACITY = 0.7;
const ITEM = "item_";
const GLASS = "glass_";

// Seg = [x1, z1, x2, z2]
export function sliceScene(THREE, scene, h) {
  const cuts = { walls: [], glass: [], items: [] };
  // 자르는 높이에 걸친 꼭짓점은 언제나 위로 친다. 그래서 거기서 끝나는 상자는 잘리고 거기서 시작하는
  // 상자는 안 잘려, 벽을 그 높이에서 나눠 쌓아도 통짜와 같은 선이 한 번만 나온다.
  const plane = h - EPS;
  eachTriangle(THREE, scene, (part, points, corners) => {
    const ends = [];
    for (let i = 0; i < 3; i++) {
      const [p, q] = [corners[i], corners[(i + 1) % 3]];
      const isAbove = points[p + 1] >= plane;
      if (isAbove === points[q + 1] >= plane) continue;
      // 이웃 삼각형과 같은 값이 나오게 변마다 아래에서 위로 잰다
      const [low, high] = isAbove ? [q, p] : [p, q];
      const k =
        (plane - points[low + 1]) / (points[high + 1] - points[low + 1]);
      ends.push(
        points[low] + (points[high] - points[low]) * k,
        points[low + 2] + (points[high + 2] - points[low + 2]) * k,
      );
    }
    const [x1, z1, x2, z2] = ends;
    if (ends.length && ends.every(Number.isFinite) && (x1 !== x2 || z1 !== z2))
      cuts[part.kind].push(ends);
  });
  return cuts;
}

export function itemBoxes(THREE, scene) {
  const boxes = new Map();
  eachTriangle(THREE, scene, ({ ids }, points, corners) => {
    for (const id of ids) {
      if (!boxes.has(id)) {
        boxes.set(id, {
          id,
          x0: Infinity,
          x1: -Infinity,
          z0: Infinity,
          z1: -Infinity,
        });
      }
      const box = boxes.get(id);
      for (const p of corners) {
        const [x, z] = [points[p], points[p + 2]];
        if (!Number.isFinite(x) || !Number.isFinite(z)) continue;
        box.x0 = Math.min(box.x0, x);
        box.x1 = Math.max(box.x1, x);
        box.z0 = Math.min(box.z0, z);
        box.z1 = Math.max(box.z1, z);
      }
    }
  });
  return [...boxes.values()];
}

// 그려지는 삼각형마다 visit(part, points, corners) 를 부른다.
// points 는 세계 좌표가 x, y, z 로 이어진 배열이고 corners 는 그 안의 시작 자리 셋이다.
function eachTriangle(THREE, scene, visit) {
  const point = new THREE.Vector3();
  const matrix = new THREE.Matrix4();
  scene.updateMatrixWorld(true);
  visitObject(scene, [], false);

  // ids 에는 걸리는 item_ 이름을 다 담는다. 묶음과 그 속의 부품 중 어느 쪽 이름이 가구인지 여기서는 모른다.
  function visitObject(object, outerIds, isInGlass) {
    if (!object.visible) return;
    const name = String(object.name ?? "");
    const ids = name.startsWith(ITEM)
      ? [...outerIds, name.slice(ITEM.length)]
      : outerIds;
    const isGlass = isInGlass || name.startsWith(GLASS);
    if (object.isMesh) visitMesh(object, ids, isGlass);
    for (const child of object.children) visitObject(child, ids, isGlass);
  }

  function visitMesh(mesh, ids, isGlass) {
    const position = mesh.geometry?.attributes?.position;
    if (!position) return;
    const parts = drawnParts(mesh, ids, isGlass);
    if (!parts.length) return;
    const { index } = mesh.geometry;
    const points = new Float64Array(position.count * 3);
    const copies = mesh.isInstancedMesh ? mesh.count : 1;
    for (let copy = 0; copy < copies; copy++) {
      if (mesh.isInstancedMesh) {
        mesh.getMatrixAt(copy, matrix);
        matrix.premultiply(mesh.matrixWorld);
      } else {
        matrix.copy(mesh.matrixWorld);
      }
      for (let i = 0; i < position.count; i++) {
        mesh.getVertexPosition(i, point).applyMatrix4(matrix);
        points[i * 3] = point.x;
        points[i * 3 + 1] = point.y;
        points[i * 3 + 2] = point.z;
      }
      for (const part of parts) {
        for (let i = part.start; i + 2 < part.end; i += 3) {
          visit(
            part,
            points,
            [i, i + 1, i + 2].map((k) => (index ? index.getX(k) : k) * 3),
          );
        }
      }
    }
  }
}

// three 는 transparent 가 꺼진 재질을 opacity 와 상관없이 불투명하게 그린다
const opacityOf = ({ transparent, opacity }) => (transparent ? opacity : 1);

// three 가 그리는 범위와 같다: 재질이 배열이면 묶음마다 짝이 되는 재질로, 하나면 통째로.
function drawnParts({ geometry, material }, ids, isGlass) {
  const { index, attributes, drawRange } = geometry;
  const total = index ? index.count : attributes.position.count;
  const groups = Array.isArray(material)
    ? geometry.groups.map((g) => ({
        ...g,
        material: material[g.materialIndex],
      }))
    : [{ start: 0, count: Infinity, material }];
  return groups
    .filter(
      (g) => g.material?.visible && opacityOf(g.material) > HIDDEN_OPACITY,
    )
    .map(({ start, count, material }) => {
      const isSeeThrough = opacityOf(material) < GLASS_OPACITY;
      return {
        ids,
        kind: ids.length
          ? "items"
          : isGlass || isSeeThrough
            ? "glass"
            : "walls",
        start: Math.max(start, drawRange.start),
        end: Math.min(total, start + count, drawRange.start + drawRange.count),
      };
    });
}
