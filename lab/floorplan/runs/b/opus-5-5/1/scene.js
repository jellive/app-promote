export function createScene(THREE) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0xdfe6ec);

  const H = 2600;          // ceiling height (mm)
  const DOOR_TOP = 2100;
  const SILL = 900, WIN_TOP = 2100;
  const OUT = 240, IN = 140;
  const M = (v) => v / 1000;

  // ---------- materials ----------
  const wallMat = new THREE.MeshStandardMaterial({ color: 0xf3efe7, roughness: 0.9 });
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0xa8d4f0, transparent: true, opacity: 0.35, roughness: 0.05, metalness: 0.1,
    depthWrite: false,
  });

  function woodTexture() {
    const c = document.createElement("canvas");
    c.width = 256; c.height = 256;
    const g = c.getContext("2d");
    g.fillStyle = "#c79a6a";
    g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 8; i++) {
      g.fillStyle = i % 2 ? "#bf915f" : "#cda272";
      g.fillRect(0, i * 32, 256, 31);
      g.fillStyle = "rgba(90,60,30,0.35)";
      g.fillRect(0, i * 32 + 31, 256, 1);
      const off = (i * 97) % 256;
      g.fillRect(off, i * 32, 1, 32);
    }
    for (let k = 0; k < 300; k++) {
      g.fillStyle = "rgba(120,80,40,0.08)";
      g.fillRect(Math.random() * 256, Math.random() * 256, 30 + Math.random() * 40, 1);
    }
    const t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(6, 3);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }
  const floorMat = new THREE.MeshStandardMaterial({ map: woodTexture(), roughness: 0.8 });

  const mat = (color, rough = 0.7, metal = 0) =>
    new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal });

  // plan box -> mesh (plan x0..x1, y0..y1 in mm ; height h0..h1 in mm)
  function box(x0, x1, y0, y1, h0, h1, material, name) {
    const g = new THREE.BoxGeometry(M(x1 - x0), M(h1 - h0), M(y1 - y0));
    const m = new THREE.Mesh(g, material);
    m.position.set(M((x0 + x1) / 2), M((h0 + h1) / 2), -M((y0 + y1) / 2));
    if (name) m.name = name;
    m.castShadow = true;
    m.receiveShadow = true;
    return m;
  }

  const walls = new THREE.Group();
  walls.name = "walls";
  scene.add(walls);
  let glassId = 0;

  // openings: {a, b, type: 'door' | 'window'}
  function addOpeningPieces(isX, a, b, c0, c1, type) {
    const mk = (h0, h1, m, name) =>
      isX ? box(a, b, c0, c1, h0, h1, m, name) : box(c0, c1, a, b, h0, h1, m, name);
    if (type === "door") {
      walls.add(mk(DOOR_TOP, H, wallMat));
    } else {
      walls.add(mk(0, SILL, wallMat));
      walls.add(mk(WIN_TOP, H, wallMat));
      const mid = (c0 + c1) / 2;
      const gl = isX
        ? box(a, b, mid - 6, mid + 6, SILL, WIN_TOP, glassMat, "glass_" + glassId++)
        : box(mid - 6, mid + 6, a, b, SILL, WIN_TOP, glassMat, "glass_" + glassId++);
      gl.castShadow = false;
      walls.add(gl);
    }
  }

  // wall running along plan X: from x0 to x1, occupying y0..y1
  function wallX(x0, x1, y0, y1, openings = []) {
    const ops = openings.slice().sort((p, q) => p.a - q.a);
    let cur = x0;
    for (const o of ops) {
      if (o.a > cur) walls.add(box(cur, o.a, y0, y1, 0, H, wallMat));
      addOpeningPieces(true, o.a, o.b, y0, y1, o.type);
      cur = o.b;
    }
    if (x1 > cur) walls.add(box(cur, x1, y0, y1, 0, H, wallMat));
  }
  // wall running along plan Y: from y0 to y1, occupying x0..x1
  function wallY(y0, y1, x0, x1, openings = []) {
    const ops = openings.slice().sort((p, q) => p.a - q.a);
    let cur = y0;
    for (const o of ops) {
      if (o.a > cur) walls.add(box(x0, x1, cur, o.a, 0, H, wallMat));
      addOpeningPieces(false, o.a, o.b, x0, x1, o.type);
      cur = o.b;
    }
    if (y1 > cur) walls.add(box(x0, x1, cur, y1, 0, H, wallMat));
  }
  // slanted solid wall between centreline points (plan mm)
  function wallSlant(ax, ay, bx, by, t) {
    const dx = bx - ax, dy = by - ay;
    const L = Math.hypot(dx, dy);
    const g = new THREE.BoxGeometry(M(L), M(H), M(t));
    const m = new THREE.Mesh(g, wallMat);
    m.position.set(M((ax + bx) / 2), M(H / 2), -M((ay + by) / 2));
    m.rotation.y = Math.atan2(dy, dx);
    m.castShadow = true;
    m.receiveShadow = true;
    walls.add(m);
  }

  // ---------- exterior walls (240) ----------
  // bottom (left part) with front door
  wallX(0, 8600, 0, OUT, [{ a: 5200, b: 6200, type: "door" }]);
  // lower-right vertical step
  wallY(OUT, 1800, 8600 - OUT, 8600);
  // bottom of right part
  wallX(8600 - OUT, 14200, 1800, 1800 + OUT);
  // right wall with bathroom window
  wallY(1800, 7600, 14200 - OUT, 14200, [{ a: 2700, b: 3400, type: "window" }]);
  // top wall with living & kitchen windows
  wallX(0, 14200, 7600 - OUT, 7600, [
    { a: 5900, b: 8200, type: "window" },
    { a: 11400, b: 12900, type: "window" },
  ]);
  // left wall with bedroom & small room windows
  wallY(0, 7600, 0, OUT, [
    { a: 1500, b: 2800, type: "window" },
    { a: 5200, b: 6600, type: "window" },
  ]);

  // ---------- interior walls (140) ----------
  const h = IN / 2;
  // main horizontal wall at y = 4200
  wallX(OUT, 14200 - OUT, 4200 - h, 4200 + h, [
    { a: 1300, b: 2150, type: "door" },   // bedroom
    { a: 5900, b: 7000, type: "door" },   // living
    { a: 10200, b: 11100, type: "door" }, // kitchen
    { a: 12500, b: 13300, type: "door" }, // bathroom
  ]);
  // bedroom | living at x = 4700
  wallY(4200 + h, 7600 - OUT, 4700 - h, 4700 + h, [{ a: 5300, b: 6200, type: "door" }]);
  // entrance | storage at x = 8500
  wallY(1800 + OUT, 4200 - h, 8500 - h, 8500 + h, [{ a: 2700, b: 3500, type: "door" }]);
  // storage | bathroom at x = 11600
  wallY(1800 + OUT, 4200 - h, 11600 - h, 11600 + h);
  // slanted: living | kitchen
  wallSlant(8940, 7600 - OUT / 2, 9700, 4200, IN);
  // slanted: small room | entrance
  wallSlant(3900, 4200, 3000, OUT / 2, IN);

  // ---------- floor (top at y = 0) ----------
  const floor = new THREE.Group();
  floor.name = "floor";
  const f1 = box(0, 14200, 1800, 7600, -100, 0, floorMat, "floor_main");
  const f2 = box(0, 8600, 0, 1800, -100, 0, floorMat, "floor_front");
  f1.castShadow = f2.castShadow = false;
  floor.add(f1, f2);
  scene.add(floor);

  // ---------- furniture ----------
  function item(name) {
    const g = new THREE.Group();
    g.name = name;
    scene.add(g);
    return g;
  }
  const add = (g, ...a) => g.add(box(...a));

  // bed: x 240–2240, y 5200–6800
  {
    const g = item("item_bed");
    add(g, 240, 2240, 5200, 6800, 0, 300, mat(0x7a5a3c));
    add(g, 240, 330, 5200, 6800, 300, 1000, mat(0x6b4d33));
    add(g, 340, 2220, 5230, 6770, 300, 520, mat(0xf4f1ea, 0.95));
    add(g, 1100, 2220, 5230, 6770, 520, 560, mat(0x5b7fa6, 0.95));
    add(g, 380, 800, 5350, 5950, 520, 640, mat(0xffffff, 0.95));
    add(g, 380, 800, 6050, 6650, 520, 640, mat(0xffffff, 0.95));
  }
  // wardrobe: x 2400–4630, y 6760–7360
  {
    const g = item("item_wardrobe");
    add(g, 2400, 4630, 6760, 7360, 0, 2200, mat(0xd8c3a5));
    add(g, 3505, 3525, 6760, 6780, 50, 2150, mat(0x8a7356));
  }
  // TV cabinet: x 4770–5770, y 6900–7360
  {
    const g = item("item_tv");
    add(g, 4770, 5770, 6900, 7360, 0, 450, mat(0x4a3a2c));
    add(g, 4820, 5720, 7200, 7250, 450, 1050, mat(0x111111, 0.3, 0.2));
    add(g, 5200, 5340, 7120, 7320, 450, 470, mat(0x222222));
  }
  // sofa: x 5600–7800, y 5600–6500 (faces the TV)
  {
    const g = item("item_sofa");
    const c = mat(0x6d8a7a, 0.95);
    add(g, 5600, 7800, 5600, 6500, 0, 420, c);
    add(g, 5600, 7800, 5600, 5850, 420, 850, c);
    add(g, 5600, 5800, 5850, 6500, 420, 620, c);
    add(g, 7600, 7800, 5850, 6500, 420, 620, c);
    add(g, 5820, 6690, 5870, 6480, 420, 500, mat(0x7f9c8b, 0.95));
    add(g, 6710, 7580, 5870, 6480, 420, 500, mat(0x7f9c8b, 0.95));
  }
  // counter: x 10900–13960, y 6760–7360
  {
    const g = item("item_counter");
    add(g, 10900, 13960, 6760, 7360, 0, 860, mat(0xeeeeee));
    add(g, 10900, 13960, 6760, 7360, 860, 900, mat(0x3b3b3b, 0.4));
    add(g, 11900, 12400, 6950, 7250, 900, 910, mat(0x9aa3ab, 0.2, 0.8));
  }
  // fridge: x 13100–13960, y 5640–6440
  {
    const g = item("item_fridge");
    add(g, 13100, 13960, 5640, 6440, 0, 1850, mat(0xd9dde0, 0.3, 0.4));
    add(g, 13100, 13110, 5650, 6430, 1150, 1170, mat(0x777777));
  }
  // dining table: x 10600–12000, y 5200–6100
  {
    const g = item("item_table");
    const w = mat(0xa0764c);
    add(g, 10600, 12000, 5200, 6100, 720, 760, w);
    for (const [x, y] of [[10640, 5240], [11900, 5240], [10640, 6000], [11900, 6000]])
      add(g, x, x + 60, y, y + 60, 0, 720, w);
  }
  // bookshelf: x 2350–3550, y 3730–4130
  {
    const g = item("item_shelf");
    const w = mat(0x8b6a48);
    add(g, 2350, 3550, 4100, 4130, 0, 1800, w);
    add(g, 2350, 2380, 3730, 4100, 0, 1800, w);
    add(g, 3520, 3550, 3730, 4100, 0, 1800, w);
    for (const z of [0, 450, 900, 1350, 1770]) add(g, 2380, 3520, 3730, 4100, z, z + 30, w);
    const cols = [0xb23a48, 0x3a6ea5, 0xe0b040, 0x4f8a5b];
    for (let r = 0; r < 3; r++)
      for (let i = 0; i < 6; i++)
        add(g, 2420 + i * 170, 2560 + i * 170, 3800, 4080, r * 450 + 30, r * 450 + 330, mat(cols[(i + r) % 4]));
  }
  // desk: x 240–1640, y 240–880
  {
    const g = item("item_desk");
    const w = mat(0xe8dcc8);
    add(g, 240, 1640, 240, 880, 720, 750, w);
    add(g, 260, 300, 260, 860, 0, 720, w);
    add(g, 1580, 1620, 260, 860, 0, 720, w);
    add(g, 300, 1580, 260, 300, 400, 720, w);
  }
  // shoe cabinet: x 6960–8360, y 240–640
  {
    const g = item("item_shoes");
    add(g, 6960, 8360, 240, 640, 0, 1000, mat(0xcbb79a));
    add(g, 7655, 7665, 630, 640, 50, 950, mat(0x8a7356));
  }
  // storage rack: x 8570–10050, y 2040–2480
  {
    const g = item("item_rack");
    const s = mat(0x9aa0a6, 0.4, 0.6);
    for (const [x, y] of [[8570, 2040], [10010, 2040], [8570, 2440], [10010, 2440]])
      add(g, x, x + 40, y, y + 40, 0, 1800, s);
    for (const z of [100, 650, 1200, 1760]) add(g, 8570, 10050, 2040, 2480, z, z + 30, s);
    add(g, 8700, 9200, 2080, 2440, 680, 980, mat(0xc49a6c));
    add(g, 9400, 9900, 2080, 2440, 130, 430, mat(0xc49a6c));
  }
  // bathtub: x 11670–13280, y 2040–2790
  {
    const g = item("item_bath");
    const w = mat(0xffffff, 0.2);
    add(g, 11670, 13280, 2040, 2790, 0, 100, w);
    add(g, 11670, 11750, 2040, 2790, 100, 550, w);
    add(g, 13200, 13280, 2040, 2790, 100, 550, w);
    add(g, 11750, 13200, 2040, 2120, 100, 550, w);
    add(g, 11750, 13200, 2710, 2790, 100, 550, w);
    const water = box(11750, 13200, 2120, 2710, 100, 420,
      new THREE.MeshStandardMaterial({ color: 0x8fc9e8, transparent: true, opacity: 0.6, roughness: 0.1 }));
    water.castShadow = false;
    g.add(water);
  }

  // ---------- lights ----------
  scene.add(new THREE.HemisphereLight(0xffffff, 0xb8a58c, 1.2));
  scene.add(new THREE.AmbientLight(0xffffff, 0.35));
  const sun = new THREE.DirectionalLight(0xfff4e0, 1.6);
  sun.position.set(4, 12, 6);
  sun.target.position.set(7.1, 0, -3.8);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -10, right: 10, top: 10, bottom: -10, near: 0.5, far: 40 });
  scene.add(sun, sun.target);
  const p1 = new THREE.PointLight(0xffe8c8, 0.8, 12);
  p1.position.set(7.1, 2.3, -3.8);
  scene.add(p1);

  return scene;
}
