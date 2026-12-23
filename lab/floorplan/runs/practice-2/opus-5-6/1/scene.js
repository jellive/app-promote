export function createScene(THREE) {
  const scene = new THREE.Scene();

  // ───────── 기본 치수 (m) ─────────
  const CEIL = 2.5;
  const DOOR_HEAD = 2.1;
  const SILL = 0.9;
  const WIN_HEAD = 2.1;
  const OUT = 0.22;
  const INN = 0.13;

  // ───────── 무늬 ─────────
  let seed = 7;
  const rnd = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };

  function makeTexture(size, meters, draw) {
    const c = document.createElement("canvas");
    c.width = c.height = size;
    draw(c.getContext("2d"), size);
    const t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(1 / meters, 1 / meters); // 바닥 UV 는 m 단위
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 8;
    return t;
  }

  const woodFloorTex = makeTexture(1024, 1.6, (g, s) => {
    const rows = 10;
    const h = s / rows;
    for (let r = 0; r < rows; r++) {
      const shift = (r % 2) * (s / 4) + (r % 3) * (s / 12);
      for (let k = -1; k < 2; k++) {
        const x = shift + (k * s) / 2;
        const l = 58 + ((r * 7 + (((k + 2) % 2) * 5)) % 6) * 1.6;
        for (const dx of [0, s]) {
          g.fillStyle = `hsl(32, 38%, ${l}%)`;
          g.fillRect(x + dx, r * h, s / 2, h);
          g.fillStyle = "rgba(80,50,25,0.45)";
          g.fillRect(x + dx, r * h, 2, h);
        }
      }
      for (let i = 0; i < 26; i++) {
        g.fillStyle = `rgba(95,60,30,${0.03 + rnd() * 0.07})`;
        g.fillRect(rnd() * s, r * h + rnd() * h, 80 + rnd() * 260, 1 + rnd() * 1.5);
      }
      g.fillStyle = "rgba(80,50,25,0.45)";
      g.fillRect(0, r * h, s, 2);
    }
  });

  const tileTex = (base, line) =>
    makeTexture(512, 1.2, (g, s) => {
      const n = 2;
      const w = s / n;
      for (let i = 0; i < n; i++) {
        for (let j = 0; j < n; j++) {
          g.fillStyle = base[(i + j) % base.length];
          g.fillRect(i * w, j * w, w, w);
        }
      }
      for (let i = 0; i < 500; i++) {
        g.fillStyle = `rgba(110,105,95,${rnd() * 0.08})`;
        g.fillRect(rnd() * s, rnd() * s, 2 + rnd() * 4, 2 + rnd() * 3);
      }
      g.fillStyle = line;
      for (let i = 0; i < n; i++) {
        g.fillRect(i * w, 0, 4, s);
        g.fillRect(0, i * w, s, 4);
      }
    });

  // ───────── 재질 ─────────
  const std = (color, roughness = 0.8, metalness = 0) =>
    new THREE.MeshStandardMaterial({ color, roughness, metalness });

  const M = {
    wall: std(0xf1ece2, 0.95),
    oak: std(0xc89f6d, 0.6),
    oakDark: std(0x9a7146, 0.65),
    walnut: std(0x6f4c33, 0.55),
    white: std(0xf4f2ed, 0.55),
    offWhite: std(0xe3dfd6, 0.7),
    stone: std(0x5b5d5f, 0.35),
    black: std(0x1e1f21, 0.35),
    steel: std(0xb9bdc1, 0.35, 0.6),
    sheet: std(0xf7f5f0, 0.95),
    blue: std(0x6f8ba3, 0.95),
    green: std(0x7f927a, 0.95),
    sofa: std(0x7d8a86, 0.95),
    sofaLight: std(0x93a09b, 0.95),
    mustard: std(0xcf9f4a, 0.95),
    sage: std(0xa9b5a0, 0.7),
    glass: new THREE.MeshStandardMaterial({
      color: 0xcfe6ee,
      roughness: 0.08,
      metalness: 0,
      transparent: true,
      opacity: 0.18,
      depthWrite: false,
    }),
  };

  const floorWood = new THREE.MeshStandardMaterial({ map: woodFloorTex, roughness: 0.65 });
  const floorEntry = new THREE.MeshStandardMaterial({
    map: tileTex(["#c9c3b8", "#c3bdb1"], "#a29b8f"),
    roughness: 0.5,
  });
  const floorKitchen = new THREE.MeshStandardMaterial({
    map: tileTex(["#dedbd3", "#d6d2c9"], "#b3aea4"),
    roughness: 0.45,
  });

  // ───────── 바닥 (윗면 y = 0) ─────────
  function shapeOf(points) {
    return new THREE.Shape(points.map(([x, y]) => new THREE.Vector2(x / 1000, y / 1000)));
  }

  function floor(name, points, mat) {
    const geo = new THREE.ExtrudeGeometry(shapeOf(points), { depth: 0.1, bevelEnabled: false });
    geo.rotateX(-Math.PI / 2); // (x, y, z) → (x, z, -y)
    geo.translate(0, -0.1, 0);
    const m = new THREE.Mesh(geo, mat);
    m.name = "floor_" + name;
    m.receiveShadow = true;
    scene.add(m);
  }

  floor("bedroom", [[0, 5200], [110, 5200], [4900, 6400], [4900, 9600], [3400, 9600], [3400, 8200], [0, 8200]], floorWood);
  floor("workroom", [[0, 3700], [4900, 3700], [4900, 6400], [110, 5200], [0, 5200]], floorWood);
  floor("smallroom", [[0, 0], [3900, 0], [3900, 3700], [0, 3700]], floorWood);
  floor("entrance", [[3900, 0], [7900, 0], [7900, 110], [8800, 3700], [3900, 3700]], floorEntry);
  floor("kitchen", [[7900, 0], [12800, 0], [12800, 3700], [8800, 3700], [7900, 110]], floorKitchen);
  floor("living", [[4900, 3700], [10600, 3700], [10600, 6100], [9700, 6100], [9700, 9600], [4900, 9600]], floorWood);
  floor("study", [[10600, 3700], [12800, 3700], [12800, 6100], [10600, 6100]], floorWood);

  // ───────── 천장 (아랫면 y = 2.5, 아래에서만 보인다) ─────────
  {
    const geo = new THREE.ShapeGeometry(
      shapeOf([[0, 0], [12800, 0], [12800, 6100], [9700, 6100], [9700, 9600], [3400, 9600], [3400, 8200], [0, 8200]])
    );
    geo.rotateX(-Math.PI / 2);
    const ceiling = new THREE.Mesh(
      geo,
      new THREE.MeshBasicMaterial({ color: 0xe9e6df, side: THREE.BackSide })
    );
    ceiling.name = "ceiling";
    ceiling.position.y = CEIL;
    ceiling.castShadow = true;
    scene.add(ceiling);
  }

  // ───────── 벽 ─────────
  let wallNo = 0;
  let glassNo = 0;

  // (ax, ay) → (bx, by) 중심선, 두께 t(m), openings: [종류, 시작, 끝] (시작점부터의 거리 mm)
  function wall(ax, ay, bx, by, t, openings = []) {
    const group = new THREE.Group();
    group.name = "wall_" + ++wallNo;
    group.position.set(ax / 1000, 0, -ay / 1000);
    group.rotation.y = Math.atan2(by - ay, bx - ax);
    scene.add(group);

    const piece = (s0, s1, h0, h1, thick, mat, name) => {
      if (s1 - s0 < 1e-6 || h1 - h0 < 1e-6) return null;
      const m = new THREE.Mesh(new THREE.BoxGeometry(s1 - s0, h1 - h0, thick), mat);
      m.position.set((s0 + s1) / 2, (h0 + h1) / 2, 0);
      m.name = name;
      group.add(m);
      return m;
    };
    const solid = (s0, s1, h0, h1) => {
      const m = piece(s0, s1, h0, h1, t, M.wall, group.name + "_part");
      if (m) m.castShadow = m.receiveShadow = true;
    };

    const length = Math.hypot(bx - ax, by - ay) / 1000;
    let cur = 0;
    for (const [kind, o0, o1] of openings) {
      const s0 = o0 / 1000;
      const s1 = o1 / 1000;
      solid(cur, s0, 0, CEIL);
      if (kind === "door") {
        solid(s0, s1, DOOR_HEAD, CEIL);
      } else {
        solid(s0, s1, 0, SILL);
        solid(s0, s1, WIN_HEAD, CEIL);
        piece(s0, s1, SILL, WIN_HEAD, 0.02, M.glass, "glass_" + ++glassNo);
      }
      cur = s1;
    }
    solid(cur, length, 0, CEIL);
  }

  // 가로 벽 / 세로 벽: 개구부는 그림의 절대 좌표(mm)로 적는다
  const H = (y, x0, x1, t, ops = []) =>
    wall(x0, y, x1, y, t, ops.map(([k, a, b]) => [k, a - x0, b - x0]));
  const V = (x, y0, y1, t, ops = []) =>
    wall(x, y0, x, y1, t, ops.map(([k, a, b]) => [k, a - y0, b - y0]));

  // 바깥벽 (두께 220)
  H(110, 0, 12800, OUT, [["door", 5500, 6500]]);
  V(12690, 220, 6100, OUT, [["window", 1200, 2500]]);
  H(5990, 9480, 12580, OUT, [["window", 11200, 12200]]);
  V(9590, 6100, 9600, OUT);
  H(9490, 3400, 9480, OUT, [["window", 6600, 8900]]);
  V(3510, 7980, 9380, OUT);
  H(8090, 0, 3400, OUT);
  V(110, 220, 7980, OUT, [["window", 1300, 2600], ["window", 6500, 7600]]);

  // 안벽 (두께 130)
  H(3700, 220, 12580, INN, [["door", 5700, 6800], ["door", 9150, 10050]]);
  V(4900, 3765, 9380, INN, [["door", 4300, 5100], ["door", 7300, 8200]]);
  V(3900, 220, 3635, INN, [["door", 1460, 2260]]);
  V(10600, 3765, 5880, INN, [["door", 4600, 5450]]);

  // 비스듬한 안벽
  wall(110, 5200, 4900, 6400, INN);
  wall(7900, 110, 8800, 3700, INN);

  // ───────── 가구 ─────────
  // (x, y) = 그림에서 가구 상자의 왼쪽 아래 모서리(mm)
  // p(x0, y0, z0, x1, y1, z1, 재질): 상자 안 좌표(m), z 는 높이
  function item(name, x, y, build) {
    const g = new THREE.Group();
    g.name = name;
    g.position.set(x / 1000, 0, -y / 1000);
    build((x0, y0, z0, x1, y1, z1, mat) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, z1 - z0, y1 - y0), mat);
      m.position.set((x0 + x1) / 2, (z0 + z1) / 2, -(y0 + y1) / 2);
      m.castShadow = m.receiveShadow = true;
      g.add(m);
    });
    scene.add(g);
  }

  // 책상 1500×650
  item("item_desk", 2100, 220, (p) => {
    p(0, 0, 0.71, 1.5, 0.65, 0.75, M.oak);
    p(0.02, 0.02, 0, 0.06, 0.63, 0.71, M.white);
    p(1.02, 0.02, 0.06, 1.48, 0.6, 0.71, M.white);
    p(1.04, 0.05, 0, 1.46, 0.57, 0.06, M.black);
    p(0.06, 0.03, 0.3, 1.02, 0.05, 0.71, M.white);
    for (let i = 0; i < 3; i++) {
      const z = 0.08 + i * 0.21;
      p(1.03, 0.6, z, 1.47, 0.618, z + 0.195, M.offWhite);
      p(1.17, 0.618, z + 0.14, 1.33, 0.63, z + 0.155, M.steel);
    }
  });

  // 작은 침대 2000×950 (머리는 왼쪽)
  item("item_daybed", 220, 2685, (p) => {
    p(0, 0, 0.08, 2.0, 0.95, 0.28, M.oak);
    for (const [x, y] of [[0.05, 0.05], [1.87, 0.05], [0.05, 0.82], [1.87, 0.82]]) {
      p(x, y, 0, x + 0.08, y + 0.08, 0.08, M.oakDark);
    }
    p(0, 0, 0.28, 0.04, 0.95, 0.75, M.oak);
    p(0.05, 0.02, 0.28, 1.98, 0.93, 0.46, M.sheet);
    p(0.7, 0.01, 0.3, 1.99, 0.94, 0.49, M.green);
    p(0.1, 0.2, 0.46, 0.48, 0.75, 0.56, M.white);
  });

  // 신발장 1000×400 (앞은 그림 위쪽)
  item("item_shoes", 3965, 220, (p) => {
    p(0.02, 0.02, 0, 0.98, 0.34, 0.08, M.black);
    p(0, 0, 0.08, 1.0, 0.375, 1.07, M.offWhite);
    p(0, 0, 1.07, 1.0, 0.4, 1.1, M.oak);
    for (let i = 0; i < 3; i++) {
      const x = 0.005 + i * 0.332;
      p(x, 0.375, 0.09, x + 0.326, 0.392, 1.06, M.sage);
      p(x + 0.28, 0.392, 0.55, x + 0.292, 0.4, 0.75, M.steel);
    }
  });

  // 조리대 2880×620 (앞은 그림 위쪽)
  item("item_counter", 9700, 220, (p) => {
    p(0.02, 0.02, 0, 2.86, 0.54, 0.1, M.black);
    p(0, 0, 0.1, 2.88, 0.58, 0.86, M.white);
    p(0, 0, 0.86, 2.88, 0.62, 0.9, M.stone);
    for (let i = 0; i < 5; i++) {
      const x = 0.004 + i * 0.575;
      p(x, 0.58, 0.11, x + 0.569, 0.598, 0.84, M.sage);
      p(x + 0.18, 0.598, 0.78, x + 0.39, 0.61, 0.795, M.steel);
    }
    // 개수대
    p(1.75, 0.12, 0.9, 2.4, 0.52, 0.906, M.steel);
    p(1.79, 0.16, 0.906, 2.36, 0.48, 0.909, M.black);
    p(2.06, 0.06, 0.9, 2.09, 0.09, 1.16, M.steel);
    p(2.06, 0.09, 1.135, 2.09, 0.26, 1.16, M.steel);
    // 화구
    p(0.4, 0.08, 0.9, 1.0, 0.54, 0.908, M.black);
    for (const [x, y] of [[0.47, 0.13], [0.75, 0.13], [0.47, 0.33], [0.75, 0.33]]) {
      p(x, y, 0.908, x + 0.17, y + 0.15, 0.912, M.stone);
    }
  });

  // 냉장고 800×850 (앞은 왼쪽)
  item("item_fridge", 11780, 2785, (p) => {
    p(0.08, 0.02, 0, 0.78, 0.83, 0.05, M.black);
    p(0.06, 0, 0.05, 0.8, 0.85, 1.8, M.steel);
    p(0.02, 0.004, 0.06, 0.055, 0.846, 0.68, M.offWhite);
    p(0.02, 0.004, 0.7, 0.055, 0.846, 1.79, M.offWhite);
    p(0, 0.07, 0.42, 0.02, 0.095, 0.64, M.steel);
    p(0, 0.07, 0.76, 0.02, 0.095, 1.25, M.steel);
  });

  // 식탁 1500×900
  item("item_table", 9500, 1500, (p) => {
    p(0, 0, 0.7, 1.5, 0.9, 0.74, M.oak);
    p(0.09, 0.08, 0.62, 1.41, 0.1, 0.7, M.oakDark);
    p(0.09, 0.8, 0.62, 1.41, 0.82, 0.7, M.oakDark);
    p(0.08, 0.12, 0.62, 0.1, 0.78, 0.7, M.oakDark);
    p(1.4, 0.12, 0.62, 1.42, 0.78, 0.7, M.oakDark);
    for (const [x, y] of [[0.05, 0.05], [1.38, 0.05], [0.05, 0.78], [1.38, 0.78]]) {
      p(x, y, 0, x + 0.07, y + 0.07, 0.7, M.oakDark);
    }
  });

  // 소파 2400×950 (TV장 쪽, 그림 위쪽을 본다)
  item("item_sofa", 5600, 5900, (p) => {
    for (const [x, y] of [[0.06, 0.06], [2.28, 0.06], [0.06, 0.83], [2.28, 0.83]]) {
      p(x, y, 0, x + 0.06, y + 0.06, 0.08, M.walnut);
    }
    p(0, 0, 0.08, 2.4, 0.95, 0.28, M.sofa);
    p(0, 0, 0.28, 2.4, 0.22, 0.82, M.sofa);
    p(0, 0.22, 0.28, 0.2, 0.95, 0.6, M.sofa);
    p(2.2, 0.22, 0.28, 2.4, 0.95, 0.6, M.sofa);
    for (let i = 0; i < 2; i++) {
      const x = 0.205 + i * 1.0;
      p(x, 0.23, 0.28, x + 0.99, 0.94, 0.45, M.sofaLight);
      p(x + 0.01, 0.23, 0.45, x + 0.98, 0.4, 0.78, M.sofaLight);
    }
    p(0.24, 0.41, 0.45, 0.64, 0.53, 0.8, M.mustard);
  });

  // TV장 1500×450 (앞은 그림 아래쪽)
  item("item_tv", 4965, 8930, (p) => {
    p(0.03, 0.05, 0, 1.47, 0.43, 0.06, M.black);
    p(0, 0.025, 0.06, 1.5, 0.45, 0.42, M.walnut);
    p(0, 0, 0.42, 1.5, 0.45, 0.45, M.walnut);
    for (let i = 0; i < 3; i++) {
      const x = 0.006 + i * 0.497;
      p(x, 0.008, 0.07, x + 0.49, 0.025, 0.41, M.oak);
      p(x + 0.18, 0, 0.35, x + 0.31, 0.008, 0.362, M.black);
    }
  });

  // 책장 1500×400 (앞은 그림 위쪽)
  item("item_shelf", 11080, 3765, (p) => {
    p(0, 0, 0, 0.03, 0.4, 2.0, M.oak);
    p(1.47, 0, 0, 1.5, 0.4, 2.0, M.oak);
    p(0.03, 0, 0, 1.47, 0.02, 2.0, M.oakDark);
    p(0.735, 0.02, 0.08, 0.765, 0.39, 1.97, M.oak);
    p(0.03, 0.02, 0, 1.47, 0.4, 0.08, M.oak);
    p(0.03, 0.02, 1.97, 1.47, 0.4, 2.0, M.oak);
    const step = 0.378;
    for (let i = 1; i < 5; i++) {
      const z = 0.08 + i * step;
      p(0.03, 0.02, z - 0.025, 0.735, 0.39, z, M.oak);
      p(0.765, 0.02, z - 0.025, 1.47, 0.39, z, M.oak);
    }
    const books = [
      std(0x9c4a3c, 0.85),
      std(0x3f5f73, 0.85),
      std(0xd9c7a0, 0.85),
      std(0x5d7359, 0.85),
      std(0xc58b3f, 0.85),
      std(0x4a4550, 0.85),
    ];
    for (let r = 0; r < 5; r++) {
      const z = 0.08 + r * step;
      for (const start of [0.04, 0.775]) {
        const end = start + 0.35 + rnd() * 0.3;
        let x = start;
        while (x < end) {
          const w = 0.028 + rnd() * 0.03;
          p(x, 0.06, z, x + w, 0.27 + rnd() * 0.07, z + 0.21 + rnd() * 0.1, books[Math.floor(rnd() * books.length)]);
          x += w + 0.002;
        }
      }
    }
  });

  // 작업대 1700×700
  item("item_bench", 220, 3765, (p) => {
    p(0, 0, 0.8, 1.7, 0.7, 0.86, M.oak);
    for (const [x, y] of [[0.04, 0.04], [1.58, 0.04], [0.04, 0.58], [1.58, 0.58]]) {
      p(x, y, 0, x + 0.08, y + 0.08, 0.8, M.stone);
    }
    p(0.12, 0.05, 0.7, 1.58, 0.09, 0.8, M.stone);
    p(0.12, 0.61, 0.7, 1.58, 0.65, 0.8, M.stone);
    p(0.05, 0.13, 0.2, 1.65, 0.57, 0.23, M.oakDark);
  });

  // 침대 1500×1900 (머리는 그림 위쪽)
  item("item_bed", 1000, 6080, (p) => {
    for (const [x, y] of [[0.06, 0.06], [1.36, 0.06], [0.06, 1.76], [1.36, 1.76]]) {
      p(x, y, 0, x + 0.08, y + 0.08, 0.1, M.black);
    }
    p(0, 0, 0.1, 1.5, 1.9, 0.3, M.walnut);
    p(0, 1.84, 0.3, 1.5, 1.9, 1.0, M.walnut);
    p(0.03, 0.03, 0.3, 1.47, 1.83, 0.52, M.sheet);
    p(0.015, 0.015, 0.32, 1.485, 1.2, 0.555, M.blue);
    p(0.015, 1.2, 0.32, 1.485, 1.36, 0.565, M.white);
    p(0.1, 1.42, 0.52, 0.7, 1.8, 0.63, M.white);
    p(0.8, 1.42, 0.52, 1.4, 1.8, 0.63, M.white);
  });

  // 옷장 900×600 (앞은 그림 아래쪽)
  item("item_wardrobe", 3620, 8780, (p) => {
    p(0.02, 0.05, 0, 0.88, 0.58, 0.08, M.black);
    p(0, 0.03, 0.08, 0.9, 0.6, 2.07, M.offWhite);
    p(0, 0, 2.07, 0.9, 0.6, 2.1, M.oak);
    p(0.004, 0.01, 0.09, 0.448, 0.03, 2.06, M.oak);
    p(0.452, 0.01, 0.09, 0.896, 0.03, 2.06, M.oak);
    p(0.41, 0, 0.95, 0.425, 0.01, 1.25, M.black);
    p(0.475, 0, 0.95, 0.49, 0.01, 1.25, M.black);
  });

  // ───────── 빛 ─────────
  scene.add(new THREE.HemisphereLight(0xffffff, 0xd8c8b4, 2.0));

  const sun = new THREE.DirectionalLight(0xfff0d8, 1.8);
  sun.position.set(-3, 9, -17);
  sun.target.position.set(6.4, 0, -4.8);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.camera.left = -10;
  sun.shadow.camera.right = 10;
  sun.shadow.camera.top = 10;
  sun.shadow.camera.bottom = -10;
  sun.shadow.camera.near = 1;
  sun.shadow.camera.far = 40;
  sun.shadow.bias = -0.0005;
  sun.shadow.normalBias = 0.02;
  scene.add(sun, sun.target);

  for (const [x, y] of [
    [2.9, 7.0], // 침실
    [2.8, 4.7], // 작업실
    [2.0, 1.8], // 작은방
    [6.0, 2.1], // 현관
    [10.4, 2.0], // 부엌
    [7.2, 7.3], // 거실
    [11.6, 4.9], // 서재
  ]) {
    const lamp = new THREE.PointLight(0xffe2bd, 2.0, 7, 2);
    lamp.position.set(x, 1.9, -y);
    scene.add(lamp);
  }

  return scene;
}
