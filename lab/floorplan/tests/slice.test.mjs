import assert from "node:assert/strict";
import { test } from "node:test";
import * as THREE from "three";
import { itemBoxes, sliceScene } from "../slice.mjs";

const solid = () => new THREE.MeshBasicMaterial();
const see = (opacity) =>
  new THREE.MeshBasicMaterial({ transparent: true, opacity });

// 바닥이 y = bottom 인 상자
function box([w, h, d], [x, bottom, z] = [0, 0, 0], material = solid()) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
  mesh.position.set(x, bottom + h / 2, z);
  return mesh;
}
const wall = (material) => box([2, 2.4, 0.2], [0, 0, 0], material);
const named = (name, object) => Object.assign(object, { name });
const group = (name, ...children) =>
  named(name, new THREE.Group()).add(...children);
const cut = (h, ...objects) =>
  sliceScene(THREE, new THREE.Scene().add(...objects), h);
const lengthOf = (segs) =>
  segs.reduce((sum, [a, b, c, d]) => sum + Math.hypot(c - a, d - b), 0);
const near = (actual, expected) =>
  assert.ok(Math.abs(actual - expected) < 1e-4, `${actual} ≠ ${expected}`);
const boundsOf = (segs) => {
  const xs = segs.flatMap((s) => [s[0], s[2]]);
  const zs = segs.flatMap((s) => [s[1], s[3]]);
  return [Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs)];
};
// 어느 갈래에 얼마나 잘렸는지
const kinds = (...objects) => {
  const { walls, glass, items } = cut(1.2, ...objects);
  return [walls, glass, items].map((segs) => Math.round(lengthOf(segs) * 10));
};
const [WALL, GLASS, ITEM, NONE] = [
  [44, 0, 0],
  [0, 44, 0],
  [0, 0, 44],
  [0, 0, 0],
];

test("상자를 자르면 둘레가 나온다", () => {
  const { walls } = cut(1.2, box([2, 2.4, 0.2], [5, 0, -3]));
  near(lengthOf(walls), 4.4);
  boundsOf(walls).forEach((v, i) => near(v, [4, 6, -3.1, -2.9][i]));
});

test("자르는 높이에 딱 걸친 면은 아래쪽 것만 잘린다", () => {
  const lower = [2, 1.2, 0.2];
  // 배치하다 생기는 소수 오차가 어느 쪽으로 나도 같아야 한다
  for (const noise of [0, 1e-7, -1e-7]) {
    near(lengthOf(cut(1.2, box(lower, [0, noise, 0])).walls), 4.4);
    assert.deepEqual(cut(1.2, box(lower, [0, 1.2 + noise, 0])).walls, []);
  }
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(4, 4), solid());
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = 1.2;
  assert.deepEqual(cut(1.2, floor).walls, []);
});

test("꼭짓점이 자르는 높이에 놓이게 잘게 나눠도 둘레가 같다", () => {
  const mesh = new THREE.Mesh(
    new THREE.BoxGeometry(2, 2.4, 0.2, 3, 8, 2),
    solid(),
  );
  mesh.position.y = 1.2;
  for (const h of [0.3, 1.2, 2.25]) near(lengthOf(cut(h, mesh).walls), 4.4);
});

test("item_ · glass_ 이름은 자신이나 조상에 있으면 되고 item_ 이 이긴다", () => {
  assert.deepEqual(kinds(wall()), WALL);
  assert.deepEqual(kinds(named("item_bed", wall())), ITEM);
  assert.deepEqual(kinds(named("glass_win1", wall())), GLASS);
  assert.deepEqual(kinds(group("item_bed", group("", wall()))), ITEM);
  assert.deepEqual(kinds(group("glass_all", group("", wall()))), GLASS);
  assert.deepEqual(kinds(group("item_a", named("glass_b", wall()))), ITEM);
  assert.deepEqual(kinds(group("glass_a", named("item_b", wall()))), ITEM);
  assert.deepEqual(kinds(named("my_item_glass_", wall())), WALL);
});

test("비쳐 보이는 재질은 유리, 거의 안 보이는 재질은 없는 것", () => {
  assert.deepEqual(kinds(wall(see(0.3))), GLASS);
  assert.deepEqual(kinds(wall(see(0.69))), GLASS);
  assert.deepEqual(kinds(wall(see(0.7))), WALL);
  assert.deepEqual(kinds(wall(see(0.06))), GLASS);
  assert.deepEqual(kinds(wall(see(0.05))), NONE);
  assert.deepEqual(kinds(named("glass_a", wall(see(0)))), NONE);
  // transparent 를 켜지 않으면 opacity 가 낮아도 비치지 않는다
  assert.deepEqual(
    kinds(wall(new THREE.MeshBasicMaterial({ opacity: 0.3 }))),
    WALL,
  );
  assert.deepEqual(
    kinds(wall(new THREE.MeshBasicMaterial({ opacity: 0 }))),
    WALL,
  );
});

test("자신·조상·재질 중 하나라도 꺼져 있으면 없는 것", () => {
  const hidden = (object) => Object.assign(object, { visible: false });
  assert.deepEqual(kinds(hidden(wall())), NONE);
  assert.deepEqual(kinds(hidden(group("", group("", wall())))), NONE);
  assert.deepEqual(kinds(wall(hidden(solid()))), NONE);
});

test("재질 배열은 묶음마다 따로 본다", () => {
  // BoxGeometry 의 묶음 순서: +x -x +y -y +z -z
  const wide = (material) =>
    Array.from({ length: 6 }, (_, i) => (i >= 4 ? material : solid()));
  const hidden = new THREE.MeshBasicMaterial({ visible: false });
  assert.deepEqual(kinds(wall(wide(solid()))), WALL);
  assert.deepEqual(kinds(wall(wide(hidden))), [4, 0, 0]);
  assert.deepEqual(kinds(wall(wide(see(0.3)))), [4, 40, 0]);
  // three 는 짝이 되는 재질이 없는 묶음도, 묶음이 없는 재질 배열도 그리지 않는다
  assert.deepEqual(kinds(wall([solid(), solid()])), [4, 0, 0]);
  const plain = wall([solid()]);
  plain.geometry.clearGroups();
  assert.deepEqual(kinds(plain), NONE);
});

test("drawRange 밖의 삼각형은 없는 것", () => {
  const front = wall();
  front.geometry.setDrawRange(24, 6); // +z 면
  assert.deepEqual(kinds(front), [20, 0, 0]);
  const both = wall([solid(), solid(), solid(), solid(), solid()]);
  both.geometry.setDrawRange(6, Infinity); // -x 면부터, 재질이 없는 -z 면은 빼고
  assert.deepEqual(kinds(both), [22, 0, 0]);
});

test("인덱스가 없는 도형도 같은 둘레", () => {
  const mesh = wall();
  mesh.geometry = mesh.geometry.toNonIndexed();
  assert.equal(mesh.geometry.index, null);
  assert.deepEqual(kinds(mesh), WALL);
});

test("InstancedMesh 는 count 개까지 제자리에 놓는다", () => {
  const mesh = new THREE.InstancedMesh(
    new THREE.BoxGeometry(2, 2.4, 0.2),
    solid(),
    3,
  );
  [0, 4, 100].forEach((x, i) =>
    mesh.setMatrixAt(i, new THREE.Matrix4().makeTranslation(x, 1.2, 0)),
  );
  mesh.count = 2;
  mesh.position.x = 10;
  const { walls } = cut(1.2, mesh);
  near(lengthOf(walls), 8.8);
  boundsOf(walls).forEach((v, i) => near(v, [9, 15, -0.1, 0.1][i]));
});

test("부모의 이동·음수 스케일을 따라간다", () => {
  const parent = group("", box([2, 2400, 0.2], [3, 0, 1]));
  parent.scale.set(-1, 0.001, 2);
  parent.position.x = 1;
  const { walls } = cut(1.2, group("", parent));
  boundsOf(walls).forEach((v, i) => near(v, [-3, -1, 1.8, 2.2][i]));
});

test("선·점·스프라이트와 숫자가 아닌 좌표는 무시한다", () => {
  const shape = new THREE.BoxGeometry(2, 4, 0.2);
  const broken = wall();
  broken.geometry.attributes.position.setX(0, NaN);
  const { walls, glass, items } = cut(
    1.2,
    new THREE.LineSegments(shape),
    new THREE.Points(shape),
    new THREE.Sprite(),
    broken,
    new THREE.Mesh(new THREE.BufferGeometry(), solid()),
  );
  assert.ok(walls.flat().every(Number.isFinite));
  assert.ok(lengthOf(walls) < 4.4);
  assert.deepEqual([...glass, ...items], []);
});

test("itemBoxes 는 같은 이름의 메시를 모두 합친 상자", () => {
  const scene = new THREE.Scene().add(
    group(
      "item_bed",
      box([1, 0.5, 1], [0, 0, 0]),
      named("item_bed_pillow", box([1, 0.2, 1], [1, 0.5, 0])),
      box([9, 1, 9], [0, 0, 0], see(0)),
    ),
    named("item_bed", box([1, 1, 1], [0, 0, 3])),
    named("item_sofa", box([2, 1, 1], [9, 0, 0])),
    wall(),
  );
  const boxes = Object.fromEntries(
    itemBoxes(THREE, scene).map(({ id, ...rest }) => [id, rest]),
  );
  assert.deepEqual(boxes, {
    bed: { x0: -0.5, x1: 1.5, z0: -0.5, z1: 3.5 },
    bed_pillow: { x0: 0.5, x1: 1.5, z0: -0.5, z1: 0.5 },
    sofa: { x0: 8, x1: 10, z0: -0.5, z1: 0.5 },
  });
});
