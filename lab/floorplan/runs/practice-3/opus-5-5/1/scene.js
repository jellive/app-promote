export function createScene(THREE) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0xe9edf2);

  // ---- 기본 치수 (m) ----
  const H = 2.5, DOOR = 2.1, SILL = 0.9, HEAD = 2.1;

  // ---- 재질 ----
  const wallMat = new THREE.MeshStandardMaterial({ color: 0xf4f0e8, roughness: 0.9 });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0xbfe3f5, transparent: true, opacity: 0.3, roughness: 0.05,
    metalness: 0, transmission: 0.6, side: THREE.DoubleSide, depthWrite: false
  });
  const M = (c, r = 0.7, m = 0) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m });
  const wood = M(0xa47448), woodLight = M(0xd2b48c), woodDark = M(0x6b4a2f);
  const white = M(0xf7f7f5), fabric = M(0x5b7a99, 0.95), fabric2 = M(0x8a9a7b, 0.95);
  const dark = M(0x222428, 0.4), steel = M(0xb8bcc2, 0.3, 0.8), stone = M(0xe2ddd5, 0.4);
  const blanket = M(0xc9a27e, 0.95), pillowMat = M(0xffffff, 0.95);

  // ---- 바닥 무늬 ----
  const cv = document.createElement("canvas");
  cv.width = 256; cv.height = 256;
  const cx = cv.getContext("2d");
  cx.fillStyle = "#c89f73"; cx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 8; i++) {
    const shade = 180 + ((i * 37) % 30);
    cx.fillStyle = `rgb(${shade + 20},${shade - 20},${shade - 70})`;
    cx.fillRect(0, i * 32 + 1, 256, 30);
    cx.fillStyle = "rgba(90,60,30,0.5)";
    cx.fillRect(((i * 97) % 256), i * 32, 2, 32);
    cx.fillRect(0, i * 32, 256, 1);
  }
  const floorTex = new THREE.CanvasTexture(cv);
  floorTex.wrapS = floorTex.wrapT = THREE.RepeatWrapping;
  floorTex.repeat.set(0.5, 0.5);
  floorTex.colorSpace = THREE.SRGBColorSpace;

  // ---- 바닥 ----
  const outline = [
    [0, 0], [12800, 0], [12800, 6100], [9700, 6100],
    [9700, 9600], [3400, 9600], [3400, 8200], [0, 8200]
  ];
  const shape = new THREE.Shape();
  outline.forEach(([x, y], i) => {
    if (i === 0) shape.moveTo(x / 1000, y / 1000);
    else shape.lineTo(x / 1000, y / 1000);
  });
  shape.closePath();
  const floorGeo = new THREE.ExtrudeGeometry(shape, { depth: 0.1, bevelEnabled: false });
  floorGeo.rotateX(-Math.PI / 2);
  floorGeo.translate(0, -0.1, 0);
  const floor = new THREE.Mesh(floorGeo, new THREE.MeshStandardMaterial({ map: floorTex, roughness: 0.75 }));
  floor.name = "floor";
  floor.receiveShadow = true;
  scene.add(floor);

  // ---- 벽 ----
  const walls = new THREE.Group();
  walls.name = "walls";
  scene.add(walls);
  let wallN = 0, glassN = 0;

  // (x1,y1)-(x2,y2): 중심선 mm, t: 두께 mm, ops: [시작, 끝, 'door'|'win'] (p1에서의 거리 mm), ext: 양끝 연장 mm
  function wall(x1, y1, x2, y2, t, ops = [], ext = 0) {
    const dx = x2 - x1, dy = y2 - y1, L = Math.hypot(dx, dy);
    const ux = dx / L, uy = dy / L, rot = Math.atan2(uy, ux);
    const segs = [];
    let cur = -ext;
    ops.slice().sort((a, b) => a[0] - b[0]).forEach(([s, e, type]) => {
      if (s > cur) segs.push([cur, s, 0, H, false]);
      if (type === "door") {
        segs.push([s, e, DOOR, H, false]);
      } else {
        segs.push([s, e, 0, SILL, false]);
        segs.push([s, e, HEAD, H, false]);
        segs.push([s, e, SILL, HEAD, true]);
      }
      cur = e;
    });
    if (L + ext > cur) segs.push([cur, L + ext, 0, H, false]);
    segs.forEach(([a, b, h0, h1, isGlass]) => {
      const m = (a + b) / 2;
      const px = (x1 + ux * m) / 1000, py = (y1 + uy * m) / 1000;
      const len = (b - a) / 1000;
      const mesh = new THREE.Mesh(
        new THREE.BoxGeometry(len, h1 - h0, isGlass ? 0.02 : t / 1000),
        isGlass ? glassMat : wallMat
      );
      mesh.position.set(px, (h0 + h1) / 2, -py);
      mesh.rotation.y = rot;
      if (isGlass) {
        mesh.name = "glass_" + (glassN++);
      } else {
        mesh.name = "wall_" + (wallN++);
        mesh.castShadow = true;
        mesh.receiveShadow = true;
      }
      walls.add(mesh);
    });
  }
  const wallH = (y, x1, x2, t, ops = [], ext = 0) =>
    wall(x1, y, x2, y, t, ops.map(([a, b, k]) => [a - x1, b - x1, k]), ext);
  const wallV = (x, y1, y2, t, ops = [], ext = 0) =>
    wall(x, y1, x, y2, t, ops.map(([a, b, k]) => [a - y1, b - y1, k]), ext);

  // 바깥벽 (220, 중심선은 바깥면에서 110 안쪽)
  wallH(110, 110, 12690, 220, [[5500, 6500, "door"]], 110);           // 아래 (현관문)
  wallV(12690, 110, 5990, 220, [[1180, 2500, "win"]], -110);          // 오른쪽 아래 (부엌 창)
  wallH(5990, 9590, 12690, 220, [[11200, 12210, "win"]], 110);        // 서재 위 (창)
  wallV(9590, 5990, 9490, 220, [], -110);                              // 거실 오른쪽
  wallH(9490, 3510, 9590, 220, [[6590, 8920, "win"]], 110);           // 위 (거실 창)
  wallV(3510, 8090, 9490, 220, [], -110);                              // 침실 꺾인 벽
  wallH(8090, 110, 3510, 220, [], 110);                                // 침실 위
  wallV(110, 110, 8090, 220, [[1300, 2600, "win"], [6490, 7610, "win"]], -110); // 왼쪽

  // 안벽 (130)
  wallH(3700, 110, 12690, 130, [[5690, 6820, "door"], [9140, 10060, "door"]]);
  wallV(4900, 3700, 9490, 130, [[4280, 5100, "door"], [7290, 8210, "door"]]);
  wallV(3900, 110, 3700, 130, [[1450, 2250, "door"]]);
  wallV(10600, 3700, 5990, 130, [[4590, 5450, "door"]]);
  wall(110, 5200, 4900, 6400, 130);   // 침실/작업실 비스듬한 벽
  wall(7900, 110, 8800, 3700, 130);   // 현관/부엌 비스듬한 벽

  // ---- 가구 ----
  function item(name, x1, y1, x2, y2) {
    const g = new THREE.Group();
    g.name = name;
    const W = (x2 - x1) / 1000, D = (y2 - y1) / 1000;
    g.position.set((x1 + x2) / 2000, 0, -(y1 + y2) / 2000);
    scene.add(g);
    // u: 0..1 (왼→오른, +X), v: 0..1 (그림 아래→위, -Z), h: 높이 m
    const p = (u0, u1, h0, h1, v0, v1, mat) => {
      const mesh = new THREE.Mesh(
        new THREE.BoxGeometry((u1 - u0) * W, h1 - h0, (v1 - v0) * D), mat
      );
      mesh.position.set((-0.5 + (u0 + u1) / 2) * W, (h0 + h1) / 2, -(-0.5 + (v0 + v1) / 2) * D);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      g.add(mesh);
      return mesh;
    };
    return { g, W, D, p };
  }
  function legs(p, W, D, h, mat, s = 0.05) {
    const su = s / W, sv = s / D;
    p(0, su, 0, h, 0, sv, mat); p(1 - su, 1, 0, h, 0, sv, mat);
    p(0, su, 0, h, 1 - sv, 1, mat); p(1 - su, 1, 0, h, 1 - sv, 1, mat);
  }

  // 침대
  {
    const { p } = item("item_bed", 1000, 6080, 2500, 7980);
    p(0, 1, 0, 1.0, 0.95, 1, woodDark);
    p(0, 1, 0, 0.3, 0, 0.95, wood);
    p(0.03, 0.97, 0.3, 0.55, 0.02, 0.94, white);
    p(0.02, 0.98, 0.55, 0.58, 0.02, 0.62, blanket);
    p(0.08, 0.46, 0.55, 0.67, 0.78, 0.92, pillowMat);
    p(0.54, 0.92, 0.55, 0.67, 0.78, 0.92, pillowMat);
  }
  // 작은 침대
  {
    const { p } = item("item_daybed", 220, 2680, 2220, 3635);
    p(0, 1, 0, 0.3, 0, 1, woodLight);
    p(0, 0.03, 0.3, 0.7, 0, 1, woodLight);
    p(0.03, 0.99, 0.3, 0.48, 0.02, 0.98, white);
    p(0.04, 0.2, 0.48, 0.6, 0.15, 0.85, pillowMat);
    p(0.35, 0.99, 0.48, 0.5, 0.02, 0.98, fabric2);
  }
  // 책상
  {
    const { p, W, D } = item("item_desk", 2100, 220, 3600, 860);
    p(0, 1, 0.72, 0.75, 0, 1, woodLight);
    legs(p, W, D, 0.72, woodDark);
    p(0.35, 0.65, 0.9, 1.2, 0.12, 0.16, dark);
    p(0.48, 0.52, 0.75, 0.9, 0.1, 0.2, dark);
  }
  // 신발장
  {
    const { p } = item("item_shoes", 3965, 220, 4970, 615);
    p(0, 1, 0, 1.0, 0, 1, white);
    p(0.497, 0.503, 0.05, 0.95, 0.99, 1, woodDark);
  }
  // 조리대
  {
    const { p } = item("item_counter", 9710, 220, 12580, 830);
    p(0, 1, 0.08, 0.86, 0, 0.96, white);
    p(0, 1, 0, 0.08, 0, 0.9, dark);
    p(0, 1, 0.86, 0.9, 0, 1, stone);
    p(0.55, 0.75, 0.9, 0.905, 0.2, 0.8, steel);
    p(0.12, 0.32, 0.9, 0.905, 0.2, 0.8, dark);
  }
  // 냉장고
  {
    const { p } = item("item_fridge", 11790, 2780, 12580, 3635);
    p(0.04, 1, 0, 1.8, 0, 1, white);
    p(0.04, 0.045, 1.1, 1.12, 0, 1, M(0xcccccc));
    p(0, 0.04, 1.2, 1.6, 0.1, 0.14, steel);
    p(0, 0.04, 0.5, 1.0, 0.1, 0.14, steel);
  }
  // 식탁
  {
    const { p, W, D } = item("item_table", 9500, 1490, 11000, 2390);
    p(0, 1, 0.72, 0.76, 0, 1, wood);
    legs(p, W, D, 0.72, woodDark, 0.06);
  }
  // 소파
  {
    const { p } = item("item_sofa", 5600, 5900, 8000, 6850);
    p(0, 1, 0.05, 0.42, 0, 1, fabric);
    p(0.01, 0.99, 0, 0.05, 0.02, 0.98, woodDark);
    p(0, 1, 0.42, 0.85, 0, 0.25, fabric);
    p(0, 0.07, 0.42, 0.62, 0.25, 1, fabric);
    p(0.93, 1, 0.42, 0.62, 0.25, 1, fabric);
    p(0.075, 0.495, 0.42, 0.52, 0.26, 0.98, fabric2);
    p(0.505, 0.925, 0.42, 0.52, 0.26, 0.98, fabric2);
  }
  // TV장
  {
    const { p } = item("item_tv", 4965, 8930, 6470, 9380);
    p(0, 1, 0, 0.5, 0, 1, woodDark);
    p(0.45, 0.55, 0.5, 0.53, 0.35, 0.75, dark);
    p(0.49, 0.51, 0.53, 0.6, 0.55, 0.65, dark);
    p(0.1, 0.9, 0.6, 1.25, 0.55, 0.65, dark);
  }
  // 책장
  {
    const { p } = item("item_shelf", 11090, 3765, 12580, 4160);
    p(0, 0.02, 0, 2.0, 0, 1, wood);
    p(0.98, 1, 0, 2.0, 0, 1, wood);
    p(0.02, 0.98, 0, 2.0, 0, 0.06, wood);
    [0, 0.5, 1.0, 1.5, 1.97].forEach(h => p(0.02, 0.98, h, h + 0.03, 0.06, 1, wood));
    const bookCols = [0x9c3b3b, 0x3b5f9c, 0x4f8a4f, 0xc9a13b, 0x6b4f8a];
    [0.03, 0.53, 1.03, 1.53].forEach((h, row) => {
      let u = 0.04;
      for (let i = 0; i < 12 && u < 0.9; i++) {
        const w = 0.025 + ((i * 7 + row * 3) % 4) * 0.008;
        const bh = 0.25 + ((i * 5 + row) % 3) * 0.05;
        p(u, u + w, h, h + bh, 0.1, 0.85, M(bookCols[(i + row) % 5], 0.8));
        u += w + 0.01;
      }
    });
  }
  // 작업대
  {
    const { p, W, D } = item("item_bench", 220, 3765, 1920, 4460);
    p(0, 1, 0.86, 0.92, 0, 1, woodLight);
    legs(p, W, D, 0.86, steel, 0.05);
    p(0.03, 0.97, 0.2, 0.23, 0.05, 0.95, woodLight);
  }
  // 옷장
  {
    const { p } = item("item_wardrobe", 3620, 8780, 4525, 9380);
    p(0, 1, 0, 2.2, 0.02, 1, woodLight);
    p(0, 1, 0.05, 2.15, 0, 0.02, woodLight);
    p(0.495, 0.505, 0.05, 2.15, 0, 0.021, woodDark);
    p(0.44, 0.47, 1.0, 1.3, 0, 0.022, steel);
    p(0.53, 0.56, 1.0, 1.3, 0, 0.022, steel);
  }

  // ---- 빛 ----
  scene.add(new THREE.HemisphereLight(0xffffff, 0xb8a58c, 1.2));
  scene.add(new THREE.AmbientLight(0xffffff, 0.35));
  const sun = new THREE.DirectionalLight(0xfff4e0, 1.6);
  sun.position.set(2, 14, 4);
  sun.target.position.set(6.4, 0, -4.8);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -10, right: 10, top: 10, bottom: -10, near: 1, far: 40 });
  scene.add(sun, sun.target);
  [
    [2200, 7000], [2500, 4600], [7200, 7500], [11600, 4900],
    [2000, 1800], [6000, 1800], [10800, 1800]
  ].forEach(([x, y]) => {
    const pl = new THREE.PointLight(0xfff0dd, 4, 9, 2);
    pl.position.set(x / 1000, 2.3, -y / 1000);
    scene.add(pl);
  });

  return scene;
}
