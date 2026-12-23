export function createScene(THREE) {
  const scene = new THREE.Scene();

  // ───────── 그림에 적힌 치수 (m) ─────────
  const CEIL = 2.4;
  const DOOR_HEAD = 2.1;
  const SILL = 0.9;
  const WIN_HEAD = 2.1;
  const T_OUT = 0.2;
  const T_IN = 0.12;

  // ───────── 재질 ─────────
  const mat = (color, roughness = 0.8, metalness = 0) =>
    new THREE.MeshStandardMaterial({ color, roughness, metalness });

  const M = {
    wall: mat(0xf1ece2, 0.95),
    ceiling: mat(0xf7f5f0, 1),
    slab: mat(0x9a948a, 1),
    white: mat(0xf4f5f5, 0.35),
    offWhite: mat(0xe6e3dc, 0.6),
    steel: mat(0xb9bec2, 0.35, 0.5),
    dark: mat(0x25292d, 0.35),
    grayDoor: mat(0xccd1d3, 0.4, 0.2),
    wood: mat(0xb98a5a, 0.65),
    woodDark: mat(0x7d5638, 0.65),
    woodLight: mat(0xd8b98e, 0.7),
    green: mat(0x6f8a78, 0.7),
    stone: mat(0x54585a, 0.4),
    sofa: mat(0x5f7d8c, 0.95),
    sofaLight: mat(0x7896a4, 0.95),
    mattress: mat(0xf5f2ea, 0.95),
    blanket: mat(0x8d9fb8, 0.95),
    pillow: mat(0xffffff, 0.95),
  };
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0xcfe6ee,
    roughness: 0.1,
    transparent: true,
    opacity: 0.18,
    depthWrite: false,
  });

  // ───────── 바닥 무늬 ─────────
  let seed = 7;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };

  function finishTexture(canvas, sizeM) {
    const t = new THREE.CanvasTexture(canvas);
    t.wrapS = THREE.RepeatWrapping;
    t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(1 / sizeM, 1 / sizeM);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 8;
    return t;
  }

  function woodFloor(h, s, l) {
    const c = document.createElement("canvas");
    c.width = c.height = 512;
    const g = c.getContext("2d");
    const rows = 8;
    const rh = 512 / rows;
    for (let r = 0; r < rows; r++) {
      const split = Math.floor(80 + rand() * 350);
      const parts = [[0, split], [split, 512]];
      for (const [a, b] of parts) {
        g.fillStyle = `hsl(${h}, ${s}%, ${l + (rand() - 0.5) * 9}%)`;
        g.fillRect(a, r * rh, b - a, rh);
        for (let i = 0; i < 9; i++) {
          g.fillStyle = `rgba(70, 40, 15, ${0.03 + rand() * 0.05})`;
          g.fillRect(a, r * rh + rand() * rh, b - a, 1.5);
        }
        g.fillStyle = "rgba(50, 30, 15, 0.35)";
        g.fillRect(a, r * rh, 1.5, rh);
      }
      g.fillStyle = "rgba(50, 30, 15, 0.35)";
      g.fillRect(0, r * rh, 512, 1.5);
    }
    return new THREE.MeshStandardMaterial({
      map: finishTexture(c, 1.2),
      roughness: 0.7,
    });
  }

  function tileFloor(h, s, l, tileM) {
    const c = document.createElement("canvas");
    c.width = c.height = 512;
    const g = c.getContext("2d");
    g.fillStyle = `hsl(${h}, ${s}%, ${l - 14}%)`;
    g.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 4; i++) {
      for (let j = 0; j < 4; j++) {
        g.fillStyle = `hsl(${h}, ${s}%, ${l + (rand() - 0.5) * 4}%)`;
        g.fillRect(i * 128 + 2, j * 128 + 2, 124, 124);
      }
    }
    return new THREE.MeshStandardMaterial({
      map: finishTexture(c, tileM * 4),
      roughness: 0.5,
    });
  }

  // ───────── 바닥 (윗면 y = 0) ─────────
  const floorGroup = new THREE.Group();
  floorGroup.name = "floor";
  scene.add(floorGroup);

  function addFloor(name, pts, material) {
    const shape = new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y)));
    const depth = 0.1;
    const geo = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false });
    geo.translate(0, 0, -depth);
    geo.rotateX(-Math.PI / 2); // (x, y, z) → (x, z, -y)
    const mesh = new THREE.Mesh(geo, [material, M.slab]);
    mesh.name = "floor_" + name;
    mesh.receiveShadow = true;
    floorGroup.add(mesh);
  }

  const oak = woodFloor(32, 42, 62);
  const walnut = woodFloor(26, 36, 47);
  const SLANT_TOP = 8 + (0.9 / 5.7) * 5.8; // 비스듬한 벽 중심선을 y = 8.8 까지 연장

  addFloor("bath", [[0, 0], [3.3, 0], [3.3, 3], [0, 3]], tileFloor(195, 18, 76, 0.2));
  addFloor("hall", [[3.3, 0], [7.6, 0], [7.6, 3], [3.3, 3]], tileFloor(35, 14, 74, 0.45));
  addFloor("kitchen", [[7.6, 0], [11.4, 0], [11.4, 3], [7.6, 3]], tileFloor(40, 22, 80, 0.3));
  addFloor("bedroom", [[0, 3], [4.3, 3], [4.3, 6.4], [4.2, 6.5], [0, 6.5]], oak);
  addFloor(
    "living",
    [[4.3, 3], [8, 3], [SLANT_TOP, 8.8], [4.2, 8.8], [4.2, 6.5], [4.3, 6.4]],
    oak
  );
  addFloor("study", [[8, 3], [11.4, 3], [11.4, 8.8], [SLANT_TOP, 8.8]], walnut);

  // ───────── 천장 (아랫면 y = 2.4, 아래에서만 보인다) ─────────
  {
    const outline = [[0, 0], [11.4, 0], [11.4, 8.8], [4.2, 8.8], [4.2, 6.5], [0, 6.5]];
    // 도형의 y 를 장면의 +Z 로 눕히면 앞면이 아래를 본다
    const shape = new THREE.Shape(outline.map(([x, y]) => new THREE.Vector2(x, -y)));
    const geo = new THREE.ShapeGeometry(shape);
    geo.rotateX(Math.PI / 2); // (x, y, 0) → (x, 0, y)
    const ceiling = new THREE.Mesh(geo, M.ceiling);
    ceiling.name = "ceiling";
    ceiling.position.y = CEIL;
    ceiling.castShadow = true;
    scene.add(ceiling);
  }

  // ───────── 벽 ─────────
  const walls = new THREE.Group();
  walls.name = "walls";
  scene.add(walls);

  // a → b 는 중심선(그림 좌표, m). openings 의 from/to 는 a 에서 잰 거리.
  function addWall(name, a, b, thick, openings = []) {
    const dx = b[0] - a[0];
    const dy = b[1] - a[1];
    const len = Math.hypot(dx, dy);
    const g = new THREE.Group();
    g.name = "wall_" + name;
    g.position.set(a[0], 0, -a[1]);
    g.rotation.y = Math.atan2(dy, dx);
    walls.add(g);

    const piece = (s0, s1, h0, h1) => {
      if (s1 - s0 < 1e-6 || h1 - h0 < 1e-6) return;
      const m = new THREE.Mesh(
        new THREE.BoxGeometry(s1 - s0, h1 - h0, thick),
        M.wall
      );
      m.position.set((s0 + s1) / 2, (h0 + h1) / 2, 0);
      m.castShadow = true;
      m.receiveShadow = true;
      g.add(m);
    };

    let cur = 0;
    const sorted = [...openings].sort((p, q) => p.from - q.from);
    for (const o of sorted) {
      piece(cur, o.from, 0, CEIL);
      if (o.type === "door") {
        piece(o.from, o.to, DOOR_HEAD, CEIL);
      } else {
        piece(o.from, o.to, 0, SILL);
        piece(o.from, o.to, WIN_HEAD, CEIL);
        const pane = new THREE.Mesh(
          new THREE.BoxGeometry(o.to - o.from, WIN_HEAD - SILL, 0.012),
          glassMat
        );
        pane.name = "glass_" + name;
        pane.position.set((o.from + o.to) / 2, (SILL + WIN_HEAD) / 2, 0);
        g.add(pane);
      }
      cur = o.to;
    }
    piece(cur, len, 0, CEIL);
  }

  // start 는 벽이 시작하는 좌표, p0/p1 은 그림에서의 절대 좌표
  const door = (start, p0, p1) => ({ type: "door", from: p0 - start, to: p1 - start });
  const win = (start, p0, p1) => ({ type: "window", from: p0 - start, to: p1 - start });

  // 바깥벽 200
  addWall("south", [0, 0.1], [11.4, 0.1], T_OUT, [door(0, 5.0, 6.0)]);
  addWall("east", [11.3, 0.2], [11.3, 8.6], T_OUT, [
    win(0.2, 0.9, 2.0),
    win(0.2, 5.2, 6.5),
  ]);
  addWall("north_living", [4.2, 8.7], [11.4, 8.7], T_OUT, [win(4.2, 5.2, 7.2)]);
  addWall("west_living", [4.3, 6.3], [4.3, 8.6], T_OUT);
  addWall("north_bedroom", [0, 6.4], [4.2, 6.4], T_OUT, [win(0, 1.5, 2.6)]);
  addWall("west", [0.1, 0.2], [0.1, 6.3], T_OUT, [win(0.2, 3.9, 5.3)]);

  // 안벽 120
  addWall("middle", [0.1, 3], [11.3, 3], T_IN, [
    door(0.1, 5.4, 6.5),
    door(0.1, 9.3, 10.15),
  ]);
  addWall("bath_hall", [3.3, 0.1], [3.3, 3], T_IN, [door(0.1, 1.2, 2.0)]);
  addWall("hall_kitchen", [7.6, 0.1], [7.6, 3], T_IN, [door(0.1, 1.5, 2.4)]);
  addWall("bedroom_living", [4.3, 3], [4.3, 6.4], T_IN, [door(3, 4.1, 5.0)]);
  addWall("living_study", [8, 3], [8.9, 8.7], T_IN);

  // ───────── 가구 ─────────
  // 묶음의 원점은 그림 상자의 왼쪽 아래 모서리
  function item(name, x0, y0) {
    const g = new THREE.Group();
    g.name = name;
    g.position.set(x0, 0, -y0);
    scene.add(g);
    return g;
  }

  // 상자 안 좌표: x0~x1, y0~y1 은 그림 방향, h0~h1 은 높이
  function box(g, material, x0, x1, y0, y1, h0, h1) {
    const m = new THREE.Mesh(
      new THREE.BoxGeometry(x1 - x0, h1 - h0, y1 - y0),
      material
    );
    m.position.set((x0 + x1) / 2, (h0 + h1) / 2, -(y0 + y1) / 2);
    m.castShadow = true;
    m.receiveShadow = true;
    g.add(m);
    return m;
  }

  // 축이 그림의 y 방향인 원판
  function disc(g, material, x, h, r, y0, y1) {
    const m = new THREE.Mesh(
      new THREE.CylinderGeometry(r, r, y1 - y0, 40),
      material
    );
    m.rotation.x = Math.PI / 2;
    m.position.set(x, h, -(y0 + y1) / 2);
    m.castShadow = true;
    m.receiveShadow = true;
    g.add(m);
  }

  // 욕조 1600 × 750
  {
    const g = item("item_bath", 0.2, 0.2);
    const W = 1.6, D = 0.75, t = 0.07, H = 0.55;
    box(g, M.white, 0, W, 0, t, 0, H);
    box(g, M.white, 0, W, D - t, D, 0, H);
    box(g, M.white, 0, t, t, D - t, 0, H);
    box(g, M.white, W - t, W, t, D - t, 0, H);
    box(g, M.white, t, W - t, t, D - t, 0, 0.14);
    box(g, M.steel, 0.02, 0.05, 0.36, 0.39, H, 0.68);
    box(g, M.steel, 0.05, 0.17, 0.36, 0.39, 0.65, 0.68);
  }

  // 세탁기 700 × 700
  {
    const g = item("item_washer", 2.54, 2.24);
    box(g, M.white, 0, 0.7, 0.03, 0.7, 0, 0.88);
    box(g, M.grayDoor, 0.04, 0.66, 0.018, 0.03, 0.74, 0.84);
    disc(g, M.steel, 0.35, 0.42, 0.23, 0.01, 0.03);
    disc(g, M.dark, 0.35, 0.42, 0.17, 0, 0.03);
  }

  // 신발장 1300 × 400
  {
    const g = item("item_shoes", 3.36, 2.54);
    box(g, M.woodLight, 0, 1.3, 0.025, 0.4, 0, 0.97);
    box(g, M.wood, 0, 1.3, 0, 0.4, 0.97, 1.0);
    for (let i = 0; i < 3; i++) {
      const x = 0.01 + i * 0.43;
      box(g, M.offWhite, x, x + 0.42, 0.005, 0.025, 0.06, 0.95);
    }
  }

  // 조리대 2900 × 600
  {
    const g = item("item_counter", 8.3, 0.2);
    box(g, M.offWhite, 0, 2.9, 0, 0.55, 0, 0.86);
    box(g, M.stone, 0, 2.9, 0, 0.6, 0.86, 0.9);
    for (let i = 0; i < 5; i++) {
      const x = 0.01 + i * 0.577;
      box(g, M.green, x, x + 0.567, 0.55, 0.57, 0.08, 0.84);
      box(g, M.steel, x + 0.2, x + 0.367, 0.57, 0.585, 0.76, 0.775);
    }
    // 개수대
    box(g, M.steel, 1.75, 2.4, 0.12, 0.5, 0.9, 0.908);
    box(g, M.dark, 1.79, 2.36, 0.16, 0.46, 0.9, 0.911);
    box(g, M.steel, 2.06, 2.09, 0.05, 0.08, 0.9, 1.16);
    box(g, M.steel, 2.06, 2.09, 0.08, 0.26, 1.13, 1.16);
    // 화구
    box(g, M.dark, 0.35, 0.95, 0.08, 0.52, 0.9, 0.912);
  }

  // 냉장고 800 × 750
  {
    const g = item("item_fridge", 10.4, 2.19);
    box(g, M.steel, 0, 0.8, 0.045, 0.75, 0, 1.8);
    box(g, M.grayDoor, 0.005, 0.795, 0.02, 0.045, 0.04, 0.68);
    box(g, M.grayDoor, 0.005, 0.795, 0.02, 0.045, 0.7, 1.79);
    box(g, M.dark, 0.06, 0.085, 0, 0.02, 0.4, 0.64);
    box(g, M.dark, 0.06, 0.085, 0, 0.02, 0.76, 1.2);
  }

  // 식탁 1600 × 900
  {
    const g = item("item_table", 6.0, 5.0);
    box(g, M.wood, 0, 1.6, 0, 0.9, 0.71, 0.75);
    box(g, M.woodDark, 0.1, 1.5, 0.1, 0.8, 0.64, 0.71);
    for (const x of [0.05, 1.48]) {
      for (const y of [0.05, 0.78]) {
        box(g, M.woodDark, x, x + 0.07, y, y + 0.07, 0, 0.71);
      }
    }
  }

  // 소파 850 × 1800 (등받이가 왼쪽 벽)
  {
    const g = item("item_sofa", 4.4, 6.6);
    box(g, M.sofa, 0, 0.85, 0, 1.8, 0.08, 0.32);
    for (const x of [0.05, 0.74]) {
      for (const y of [0.05, 1.69]) {
        box(g, M.woodDark, x, x + 0.06, y, y + 0.06, 0, 0.08);
      }
    }
    box(g, M.sofa, 0, 0.2, 0, 1.8, 0.32, 0.8);
    box(g, M.sofa, 0.2, 0.85, 0, 0.16, 0.32, 0.58);
    box(g, M.sofa, 0.2, 0.85, 1.64, 1.8, 0.32, 0.58);
    for (const y of [0.165, 0.905]) {
      box(g, M.sofaLight, 0.2, 0.83, y, y + 0.73, 0.32, 0.45);
      box(g, M.sofaLight, 0.2, 0.34, y + 0.02, y + 0.71, 0.45, 0.76);
    }
  }

  // 침대 2000 × 1500 (머리가 왼쪽 벽)
  {
    const g = item("item_bed", 0.2, 4.4);
    box(g, M.woodDark, 0, 0.06, 0, 1.5, 0, 0.85);
    box(g, M.wood, 0.06, 2.0, 0, 1.5, 0, 0.26);
    box(g, M.mattress, 0.06, 1.96, 0.03, 1.47, 0.26, 0.47);
    box(g, M.blanket, 0.7, 1.985, 0.015, 1.485, 0.26, 0.5);
    box(g, M.pillow, 0.13, 0.52, 0.12, 0.7, 0.47, 0.58);
    box(g, M.pillow, 0.13, 0.52, 0.8, 1.38, 0.47, 0.58);
  }

  // 옷장 1800 × 600
  {
    const g = item("item_wardrobe", 1.8, 3.06);
    box(g, M.woodLight, 0, 1.8, 0, 0.56, 0, 2.1);
    for (let i = 0; i < 4; i++) {
      const x = 0.01 + i * 0.446;
      box(g, M.offWhite, x, x + 0.44, 0.56, 0.582, 0.06, 2.08);
      const hx = i % 2 === 0 ? x + 0.4 : x + 0.02;
      box(g, M.dark, hx, hx + 0.02, 0.582, 0.6, 0.95, 1.2);
    }
  }

  // 책상 750 × 1600 (오른쪽 벽)
  {
    const g = item("item_desk", 10.45, 5.1);
    box(g, M.wood, 0, 0.75, 0, 1.6, 0.715, 0.75);
    box(g, M.woodDark, 0.04, 0.72, 0.03, 0.07, 0, 0.715);
    box(g, M.woodDark, 0.06, 0.72, 1.13, 1.57, 0.05, 0.715);
    for (let i = 0; i < 3; i++) {
      const h = 0.07 + i * 0.212;
      box(g, M.offWhite, 0.04, 0.06, 1.14, 1.56, h, h + 0.2);
      box(g, M.dark, 0.025, 0.04, 1.28, 1.42, h + 0.13, h + 0.145);
    }
    box(g, M.woodDark, 0.08, 0.7, 1.15, 1.55, 0, 0.05);
    box(g, M.woodDark, 0.68, 0.7, 0.07, 1.13, 0.35, 0.715);
  }

  // 책장 1500 × 400
  {
    const g = item("item_shelf", 9.4, 8.2);
    const H = 2.0;
    box(g, M.woodDark, 0, 0.03, 0, 0.4, 0, H);
    box(g, M.woodDark, 1.47, 1.5, 0, 0.4, 0, H);
    box(g, M.wood, 0.03, 1.47, 0.38, 0.4, 0, H);
    const books = [0xa94f43, 0x3f6078, 0xd2a354, 0x5f7f63, 0xe5dcc8, 0x70556f].map((c) =>
      mat(c, 0.85)
    );
    const levels = 5;
    const step = (H - 0.03) / levels;
    for (let i = 0; i <= levels; i++) {
      const h = i * step;
      box(g, M.woodDark, 0.03, 1.47, 0.005, 0.38, h, h + 0.03);
      if (i === levels) break;
      let x = 0.05;
      const end = 0.8 + rand() * 0.6;
      while (x < end) {
        const w = 0.03 + rand() * 0.035;
        const bh = 0.21 + rand() * 0.1;
        const b = books[Math.floor(rand() * books.length)];
        box(g, b, x, x + w, 0.1 + rand() * 0.03, 0.36, h + 0.03, h + 0.03 + bh);
        x += w + 0.003;
      }
    }
  }

  // ───────── 빛 ─────────
  scene.add(new THREE.HemisphereLight(0xffffff, 0xd9cdbb, 1.7));

  const sun = new THREE.DirectionalLight(0xfff0d6, 2.6);
  sun.position.set(17, 9, -12);
  sun.target.position.set(5.7, 0, -4.4);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.camera.left = -9;
  sun.shadow.camera.right = 9;
  sun.shadow.camera.top = 9;
  sun.shadow.camera.bottom = -9;
  sun.shadow.camera.near = 1;
  sun.shadow.camera.far = 35;
  sun.shadow.bias = -0.0003;
  sun.shadow.normalBias = 0.02;
  scene.add(sun, sun.target);

  const lamps = [
    [1.7, 1.6, 1.8], // 욕실
    [5.5, 1.5, 2.2], // 현관
    [9.3, 1.7, 2.0], // 부엌
    [3.1, 4.8, 2.2], // 침실
    [5.6, 4.3, 2.0], // 거실 아래쪽
    [6.8, 7.2, 2.4], // 거실 위쪽
    [9.7, 5.4, 2.4], // 서재
  ];
  for (const [x, y, power] of lamps) {
    const p = new THREE.PointLight(0xffe6c4, power, 7, 2);
    p.position.set(x, 1.4, -y);
    scene.add(p);
  }

  return scene;
}
