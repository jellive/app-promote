export function createScene(THREE) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0xdfe6ee);

  // ---- constants (mm) ----
  const H = 2400;      // ceiling
  const DH = 2100;     // door head
  const SILL = 900;    // window sill
  const WH = 2100;     // window head
  const EXT = 180, INT = 100;

  // ---- materials ----
  const wallMat = new THREE.MeshStandardMaterial({ color: 0xf3efe7, roughness: 0.9 });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0xbfe3ff, transparent: true, opacity: 0.3, roughness: 0.05, metalness: 0, depthWrite: false
  });

  // floor texture (planks)
  const cv = document.createElement("canvas");
  cv.width = 256; cv.height = 256;
  const cx = cv.getContext("2d");
  for (let i = 0; i < 8; i++) {
    const c = 180 + ((i * 37) % 30);
    cx.fillStyle = `rgb(${c},${Math.round(c * 0.78)},${Math.round(c * 0.55)})`;
    cx.fillRect(0, i * 32, 256, 32);
    cx.fillStyle = "rgba(60,40,20,0.35)";
    cx.fillRect(0, i * 32, 256, 1);
    cx.fillRect(((i * 97) % 256), i * 32, 1, 32);
  }
  const floorTex = new THREE.CanvasTexture(cv);
  floorTex.wrapS = floorTex.wrapT = THREE.RepeatWrapping;
  floorTex.repeat.set(0.5, 0.5);
  floorTex.colorSpace = THREE.SRGBColorSpace;
  const floorMat = new THREE.MeshStandardMaterial({ map: floorTex, roughness: 0.8 });

  // ---- helpers ----
  // plan box (mm): x0..x1, y0..y1 (plan), h0..h1 (height)
  function boxMesh(x0, x1, y0, y1, h0, h1, mat) {
    const g = new THREE.BoxGeometry((x1 - x0) / 1000, (h1 - h0) / 1000, (y1 - y0) / 1000);
    const m = new THREE.Mesh(g, mat);
    m.position.set((x0 + x1) / 2000, (h0 + h1) / 2000, -(y0 + y1) / 2000);
    m.castShadow = true;
    m.receiveShadow = true;
    return m;
  }

  const walls = new THREE.Group();
  walls.name = "walls";
  scene.add(walls);
  let glassN = 0;

  function wallSeg(x0, x1, y0, y1, h0, h1) {
    if (x1 - x0 < 1 || y1 - y0 < 1 || h1 - h0 < 1) return;
    const m = boxMesh(x0, x1, y0, y1, h0, h1, wallMat);
    m.name = "wall";
    walls.add(m);
  }

  // axis 'x': wall runs along x from a0..a1, occupying plan y f0..f1
  // axis 'y': wall runs along y from a0..a1, occupying plan x f0..f1
  function wallRun(axis, f0, f1, a0, a1, openings = []) {
    const seg = (a, b, h0, h1) => {
      if (axis === "x") wallSeg(a, b, f0, f1, h0, h1);
      else wallSeg(f0, f1, a, b, h0, h1);
    };
    const ops = openings.slice().sort((p, q) => p.a - q.a);
    let cur = a0;
    for (const o of ops) {
      seg(cur, o.a, 0, H);
      if (o.t === "door") {
        seg(o.a, o.b, DH, H);
      } else {
        seg(o.a, o.b, 0, SILL);
        seg(o.a, o.b, WH, H);
        const mid = (f0 + f1) / 2;
        const gm = axis === "x"
          ? boxMesh(o.a, o.b, mid - 10, mid + 10, SILL, WH, glassMat)
          : boxMesh(mid - 10, mid + 10, o.a, o.b, SILL, WH, glassMat);
        gm.castShadow = false;
        gm.name = "glass_" + (glassN++);
        scene.add(gm);
      }
      cur = o.b;
    }
    seg(cur, a1, 0, H);
  }

  function slantWall(x0, y0, x1, y1, t) {
    const dx = x1 - x0, dy = y1 - y0;
    const L = Math.hypot(dx, dy);
    const g = new THREE.BoxGeometry(L / 1000, H / 1000, t / 1000);
    const m = new THREE.Mesh(g, wallMat);
    m.position.set((x0 + x1) / 2000, H / 2000, -(y0 + y1) / 2000);
    m.rotation.y = Math.atan2(dy, dx);
    m.castShadow = true;
    m.receiveShadow = true;
    m.name = "wall_slant";
    walls.add(m);
  }

  const door = (a, b) => ({ a, b, t: "door" });
  const win = (a, b) => ({ a, b, t: "win" });

  // ---- floor ----
  const outline = [
    [0, 0], [10600, 0], [10600, 9800], [6100, 9800],
    [6100, 7200], [3600, 7200], [3600, 9000], [0, 9000]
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
  const floor = new THREE.Mesh(floorGeo, floorMat);
  floor.name = "floor";
  floor.receiveShadow = true;
  scene.add(floor);

  // ---- exterior walls (180) ----
  // bottom (front door)
  wallRun("x", 0, EXT, 0, 10600, [door(4900, 5900)]);
  // right
  wallRun("y", 10600 - EXT, 10600, 0, 9800, [win(1300, 2000), win(6000, 7800)]);
  // bedroom top
  wallRun("x", 9800 - EXT, 9800, 6100, 10600);
  // bedroom left (exterior notch)
  wallRun("y", 6100, 6100 + EXT, 7200 - EXT, 9800);
  // living top
  wallRun("x", 7200 - EXT, 7200, 3600 - EXT, 6100 + EXT, [win(4100, 5600)]);
  // study right (exterior)
  wallRun("y", 3600 - EXT, 3600, 7200 - EXT, 9000);
  // study top
  wallRun("x", 9000 - EXT, 9000, 0, 3600);
  // left
  wallRun("y", 0, EXT, 0, 9000, [win(1000, 2400), win(7000, 8200)]);

  // ---- interior walls (100) ----
  const hi = INT / 2;
  // main horizontal wall y=3400
  wallRun("x", 3400 - hi, 3400 + hi, EXT, 10600 - EXT,
    [door(5000, 6100), door(7150, 7950), door(9100, 9850)]);
  // study / workroom y=6000
  wallRun("x", 6000 - hi, 6000 + hi, EXT, 3500, [door(1900, 2700)]);
  // workroom / living x=3500
  wallRun("y", 3500 - hi, 3500 + hi, 3400, 7110, [door(4200, 5000)]);
  // kitchen / hall x=4100
  wallRun("y", 4100 - hi, 4100 + hi, 90, 3400, [door(1400, 2300)]);
  // slanted: living / bedroom
  slantWall(6190, 7110, 7000, 3400, INT);
  // slanted: hall / bath
  slantWall(8200, 3400, 7000, 90, INT);

  // ---- furniture ----
  const M = (c, r = 0.7) => new THREE.MeshStandardMaterial({ color: c, roughness: r });

  function item(name, x0, x1, y0, y1, build) {
    const g = new THREE.Group();
    g.name = name;
    build(g, x0, x1, y0, y1);
    scene.add(g);
    return g;
  }
  const add = (g, ...args) => { const m = boxMesh(...args); g.add(m); return m; };

  // counter
  item("item_counter", 180, 2780, 180, 780, (g, x0, x1, y0, y1) => {
    add(g, x0, x1, y0, y1, 0, 850, M(0xe8e4dc));
    add(g, x0, x1, y0, y1, 850, 900, M(0x555a60, 0.4));
    add(g, x0 + 900, x0 + 1400, y0 + 80, y1 - 80, 900, 910, M(0x9aa3ab, 0.3)); // sink inset
  });
  // dining table
  item("item_table", 1300, 2700, 1700, 2550, (g, x0, x1, y0, y1) => {
    const wood = M(0x9b6b43);
    add(g, x0, x1, y0, y1, 700, 750, wood);
    const l = 60;
    for (const [lx, ly] of [[x0 + 40, y0 + 40], [x1 - 40 - l, y0 + 40], [x0 + 40, y1 - 40 - l], [x1 - 40 - l, y1 - 40 - l]])
      add(g, lx, lx + l, ly, ly + l, 0, 700, wood);
  });
  // fridge
  item("item_fridge", 180, 930, 2550, 3350, (g, x0, x1, y0, y1) => {
    add(g, x0, x1, y0, y1, 0, 1800, M(0xd9dde2, 0.3));
    add(g, x1 - 30, x1, y0 + 100, y0 + 140, 900, 1500, M(0x777777, 0.3));
  });
  // shoe cabinet
  item("item_shoes", 4150, 4950, 2950, 3350, (g, x0, x1, y0, y1) => {
    add(g, x0, x1, y0, y1, 0, 1000, M(0xc8a77e));
  });
  // bath
  item("item_bath", 8820, 10420, 180, 930, (g, x0, x1, y0, y1) => {
    const w = M(0xf8f8f8, 0.2);
    add(g, x0, x1, y0, y1, 0, 100, w);
    add(g, x0, x1, y0, y0 + 80, 100, 550, w);
    add(g, x0, x1, y1 - 80, y1, 100, 550, w);
    add(g, x0, x0 + 80, y0 + 80, y1 - 80, 100, 550, w);
    add(g, x1 - 80, x1, y0 + 80, y1 - 80, 100, 550, w);
    add(g, x0 + 80, x1 - 80, y0 + 80, y1 - 80, 100, 380, M(0x8fd0e8, 0.1));
  });
  // sofa
  item("item_sofa", 4400, 6100, 5300, 6150, (g, x0, x1, y0, y1) => {
    const fab = M(0x5f7a8c, 0.95);
    add(g, x0, x1, y0, y1, 0, 420, fab);
    add(g, x0, x1, y1 - 200, y1, 420, 850, fab);
    add(g, x0, x0 + 150, y0, y1 - 200, 420, 620, fab);
    add(g, x1 - 150, x1, y0, y1 - 200, 420, 620, fab);
  });
  // workbench
  item("item_bench", 180, 1780, 3450, 4150, (g, x0, x1, y0, y1) => {
    const wd = M(0x8a6a4a);
    add(g, x0, x1, y0, y1, 850, 900, wd);
    add(g, x0, x1, y0, y1, 150, 190, wd);
    for (const lx of [x0 + 20, x1 - 80]) for (const ly of [y0 + 20, y1 - 80])
      add(g, lx, lx + 60, ly, ly + 60, 0, 850, M(0x444444, 0.5));
  });
  // desk
  item("item_desk", 180, 1680, 8170, 8820, (g, x0, x1, y0, y1) => {
    const wd = M(0xb08a62);
    add(g, x0, x1, y0, y1, 720, 750, wd);
    add(g, x0, x0 + 40, y0, y1, 0, 720, wd);
    add(g, x1 - 40, x1, y0, y1, 0, 720, wd);
  });
  // bookshelf
  item("item_shelf", 1920, 3420, 8420, 8820, (g, x0, x1, y0, y1) => {
    const wd = M(0x7a5638);
    add(g, x0, x1, y1 - 20, y1, 0, 2000, wd);
    add(g, x0, x0 + 25, y0, y1 - 20, 0, 2000, wd);
    add(g, x1 - 25, x1, y0, y1 - 20, 0, 2000, wd);
    const colors = [0xa23b3b, 0x3b6ea2, 0x4f8a4a, 0xc9a33b];
    for (let i = 0; i <= 5; i++) {
      const h = i * 395;
      add(g, x0 + 25, x1 - 25, y0, y1 - 20, h, h + 25, wd);
      if (i < 5) {
        for (let b = 0; b < 6; b++) {
          const bx = x0 + 60 + b * 220;
          add(g, bx, bx + 160, y0 + 60, y1 - 40, h + 25, h + 300, M(colors[(b + i) % 4]));
        }
      }
    }
  });
  // bed
  item("item_bed", 8420, 10420, 6800, 8500, (g, x0, x1, y0, y1) => {
    add(g, x0, x1, y0, y1, 0, 300, M(0x6b4a33));
    add(g, x0 + 30, x1 - 30, y0 + 30, y1 - 30, 300, 520, M(0xf4f1ea, 0.95));
    add(g, x1 - 100, x1, y0, y1, 300, 900, M(0x6b4a33)); // headboard (against right wall)
    add(g, x1 - 550, x1 - 150, y0 + 150, y0 + 750, 520, 620, M(0xffffff, 0.95));
    add(g, x1 - 550, x1 - 150, y1 - 750, y1 - 150, 520, 620, M(0xffffff, 0.95));
    add(g, x0 + 30, x1 - 600, y0 + 20, y1 - 20, 520, 560, M(0x8aa6c1, 0.95)); // blanket
  });
  // wardrobe
  item("item_wardrobe", 6280, 8080, 9020, 9620, (g, x0, x1, y0, y1) => {
    add(g, x0, x1, y0, y1, 0, 2200, M(0xd6c4a8));
    const xm = (x0 + x1) / 2;
    add(g, xm - 5, xm + 5, y0 - 0, y0 + 5, 50, 2150, M(0x8c7a60)); // seam (inside box)
  });

  // ---- lights ----
  scene.add(new THREE.AmbientLight(0xffffff, 0.35));
  const hemi = new THREE.HemisphereLight(0xffffff, 0xb0a090, 0.6);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xfff4e0, 1.4);
  sun.position.set(2, 12, 4);
  sun.target.position.set(5.3, 0, -4.9);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  const sc = sun.shadow.camera;
  sc.left = -9; sc.right = 9; sc.top = 9; sc.bottom = -9; sc.near = 0.5; sc.far = 30;
  scene.add(sun);
  scene.add(sun.target);

  const roomLights = [
    [1.8, -7.5], [1.8, -4.7], [5.0, -5.3], [8.3, -6.5],
    [2.0, -1.7], [5.8, -1.7], [9.0, -1.7]
  ];
  for (const [x, z] of roomLights) {
    const p = new THREE.PointLight(0xfff0d8, 0.6, 7, 1.5);
    p.position.set(x, 2.2, z);
    scene.add(p);
  }

  return scene;
}
