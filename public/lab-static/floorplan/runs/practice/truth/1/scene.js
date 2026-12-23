// 정답 도면 "practice" 로 만든 장면 (lab/floorplan/truth-scene.mjs)
// 바닥 모양은 도면 좌표 [x, y](m), 높이는 mm
const FLOOR = [[0,0],[9,0],[9,4.8],[5.2,4.8],[5.2,7.4],[0,7.4]];
const WALLS = [
  [[[0,0],[4.3,0],[4.3,0.2],[0.2,0.2]],0,2400],
  [[[4.3,0],[5.3,0],[5.3,0.2],[4.3,0.2]],2100,2400],
  [[[5.3,0],[9,0],[8.8,0.2],[5.3,0.2]],0,2400],
  [[[9,0],[9,4.8],[8.8,4.6],[8.8,0.2]],0,2400],
  [[[9,4.8],[5.2,4.8],[5,4.6],[8.8,4.6]],0,2400],
  [[[5.2,4.8],[5.2,7.4],[5,7.2],[5,4.6]],0,2400],
  [[[5.2,7.4],[4.6,7.4],[4.6,7.2],[5,7.2]],0,2400],
  [[[4.6,7.4],[3,7.4],[3,7.2],[4.6,7.2]],0,900],
  [[[4.6,7.4],[3,7.4],[3,7.2],[4.6,7.2]],2100,2400],
  [[[3,7.4],[0,7.4],[0.2,7.2],[3,7.2]],0,2400],
  [[[0,7.4],[0,6.3],[0.2,6.3],[0.2,7.2]],0,2400],
  [[[0,6.3],[0,4.8],[0.2,4.8],[0.2,6.3]],0,900],
  [[[0,6.3],[0,4.8],[0.2,4.8],[0.2,6.3]],2100,2400],
  [[[0,4.8],[0,0],[0.2,0.2],[0.2,4.8]],0,2400],
  [[[0.1,2.24],[1.5,2.24],[1.5,2.36],[0.1,2.36]],0,2400],
  [[[1.5,2.24],[2.4,2.24],[2.4,2.36],[1.5,2.36]],2100,2400],
  [[[2.4,2.24],[5.6,2.24],[5.6,2.36],[2.4,2.36]],0,2400],
  [[[5.6,2.24],[6.6,2.24],[6.6,2.36],[5.6,2.36]],2100,2400],
  [[[6.6,2.24],[8.9,2.24],[8.9,2.36],[6.6,2.36]],0,2400],
  [[[3.85747,2.317241],[2.35747,7.317241],[2.24253,7.282759],[3.74253,2.282759]],0,2400],
];
const PANES = [
  ["glass_win1",[[4.6,7.31],[3,7.31],[3,7.29],[4.6,7.29]],900,2100],
  ["glass_win2",[[0.09,6.3],[0.09,4.8],[0.11,4.8],[0.11,6.3]],900,2100],
];
const ITEMS = [
  ["item_bed",[[0.2,5.2],[2.2,5.2],[2.2,6.7],[0.2,6.7]]],
  ["item_wardrobe",[[0.2,2.36],[1.4,2.36],[1.4,2.96],[0.2,2.96]]],
  ["item_table",[[3.3,5.6],[4.5,5.6],[4.5,6.4],[3.3,6.4]]],
  ["item_sofa",[[7.9,2.7],[8.8,2.7],[8.8,4.4],[7.9,4.4]]],
  ["item_shoes",[[2.2,0.2],[3.6,0.2],[3.6,0.65],[2.2,0.65]]],
]; // 도면에 가구 높이는 없다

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
