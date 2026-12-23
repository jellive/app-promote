export function createScene(THREE) {
  const scene = new THREE.Scene();
  const M = 0.001; // mm -> m

  // ---------- 무늬 ----------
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
    t.colorSpace = THREE.SRGBColorSpace;
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(1 / meters, 1 / meters);
    t.anisotropy = 8;
    return t;
  }

  // 2m x 2m 마루
  const woodTex = makeTexture(1024, 2, (g, s) => {
    const rows = 12;
    const h = s / rows;
    for (let i = 0; i < rows; i++) {
      const cut = Math.floor(rnd() * s);
      for (let k = 0; k < 2; k++) {
        const l = 60 + rnd() * 9;
        g.fillStyle = `hsl(${30 + rnd() * 4}, 42%, ${l}%)`;
        if (k === 0) g.fillRect(0, i * h, cut, h);
        else g.fillRect(cut, i * h, s - cut, h);
      }
      for (let n = 0; n < 16; n++) {
        g.fillStyle = `rgba(110, 70, 35, ${0.03 + rnd() * 0.06})`;
        g.fillRect(0, i * h + rnd() * h, s, 1 + rnd() * 1.5);
      }
      g.fillStyle = "rgba(75, 45, 20, 0.45)";
      g.fillRect(0, i * h, s, 1.5);
      g.fillRect(cut, i * h, 1.5, h);
    }
  });

  // 1.2m x 1.2m 타일 (600각 4장)
  const tileTex = makeTexture(512, 1.2, (g, s) => {
    const h = s / 2;
    g.fillStyle = "#b3aea5";
    g.fillRect(0, 0, s, s);
    for (let i = 0; i < 2; i++) {
      for (let j = 0; j < 2; j++) {
        g.fillStyle = `hsl(38, 10%, ${80 + rnd() * 4}%)`;
        g.fillRect(i * h + 1.5, j * h + 1.5, h - 3, h - 3);
      }
    }
    for (let n = 0; n < 1200; n++) {
      g.fillStyle = `rgba(120, 112, 100, ${rnd() * 0.12})`;
      g.fillRect(rnd() * s, rnd() * s, 2, 2);
    }
  });

  // ---------- 재질 ----------
  const std = (color, roughness = 0.8, extra = {}) =>
    new THREE.MeshStandardMaterial({ color, roughness, metalness: 0, ...extra });

  const mat = {
    wall: std(0xf3efe7, 0.95),
    wood: std(0xffffff, 0.6, { map: woodTex }),
    tile: std(0xffffff, 0.5, { map: tileTex }),
    oak: std(0xb98a58, 0.6),
    oakDark: std(0x7d5735, 0.65),
    cream: std(0xeee8dc, 0.65),
    creamDoor: std(0xf7f3ea, 0.55),
    linen: std(0xfaf8f3, 0.95),
    duvet: std(0x7f98a6, 0.95),
    duvetFold: std(0xdfe6e8, 0.95),
    sofa: std(0x6f8573, 0.95),
    sofaCushion: std(0x829a86, 0.95),
    dark: std(0x3a3632, 0.5),
    glass: new THREE.MeshStandardMaterial({
      color: 0xcfe6ee,
      roughness: 0.05,
      metalness: 0,
      transparent: true,
      opacity: 0.2,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
  };

  // ---------- 도우미 (모든 값은 그림의 mm) ----------
  function addMesh(parent, geometry, material, name) {
    const m = new THREE.Mesh(geometry, material);
    if (name) m.name = name;
    m.castShadow = true;
    m.receiveShadow = true;
    parent.add(m);
    return m;
  }

  // 그림 x0..x1, y0..y1, 높이 h0..h1 의 상자
  function box(parent, material, x0, x1, y0, y1, h0, h1, name) {
    const g = new THREE.BoxGeometry((x1 - x0) * M, (h1 - h0) * M, (y1 - y0) * M);
    g.translate(((x0 + x1) / 2) * M, ((h0 + h1) / 2) * M, (-(y0 + y1) / 2) * M);
    return addMesh(parent, g, material, name);
  }

  // 그림의 다각형을 h0..h1 로 세운 기둥꼴
  function prism(parent, material, points, h0, h1, name) {
    const shape = new THREE.Shape(
      points.map((p) => new THREE.Vector2(p[0] * M, p[1] * M))
    );
    const g = new THREE.ExtrudeGeometry(shape, {
      depth: (h1 - h0) * M,
      bevelEnabled: false,
    });
    g.rotateX(-Math.PI / 2);
    g.translate(0, h0 * M, 0);
    return addMesh(parent, g, material, name);
  }

  // 모서리가 둥근 상자 (바깥 크기는 box 와 같다)
  function soft(parent, material, x0, x1, y0, y1, h0, h1, r) {
    const a = (x0 + r) * M;
    const b = (x1 - r) * M;
    const c = (y0 + r) * M;
    const d = (y1 - r) * M;
    const q = r * M;
    const s = new THREE.Shape();
    s.moveTo(a + q, c);
    s.lineTo(b - q, c);
    s.quadraticCurveTo(b, c, b, c + q);
    s.lineTo(b, d - q);
    s.quadraticCurveTo(b, d, b - q, d);
    s.lineTo(a + q, d);
    s.quadraticCurveTo(a, d, a, d - q);
    s.lineTo(a, c + q);
    s.quadraticCurveTo(a, c, a + q, c);
    const g = new THREE.ExtrudeGeometry(s, {
      depth: (h1 - h0 - 2 * r) * M,
      bevelEnabled: true,
      bevelThickness: q,
      bevelSize: q,
      bevelSegments: 4,
      curveSegments: 5,
    });
    g.rotateX(-Math.PI / 2);
    g.translate(0, (h0 + r) * M, 0);
    return addMesh(parent, g, material);
  }

  function group(name) {
    const g = new THREE.Group();
    g.name = name;
    scene.add(g);
    return g;
  }

  // ---------- 바닥 (윗면 y = 0) ----------
  const floor = group("floor");
  prism(floor, mat.tile, [[0, 0], [9000, 0], [9000, 2300], [0, 2300]], -100, 0, "floor_entry");
  prism(
    floor,
    mat.wood,
    [[0, 2300], [9000, 2300], [9000, 4800], [5200, 4800], [5200, 7400], [0, 7400]],
    -100,
    0,
    "floor_rooms"
  );

  // ---------- 벽 ----------
  const CEIL = 2400;
  const HEAD = 2100;
  const SILL = 900;
  const walls = group("walls");

  // axis "x": 가로 벽(a = x, b = y), axis "y": 세로 벽(a = y, b = x)
  function wall(name, axis, a0, a1, b0, b1, openings = []) {
    const put = (s, e, h0, h1, suffix) => {
      if (e <= s) return;
      if (axis === "x") box(walls, mat.wall, s, e, b0, b1, h0, h1, name + suffix);
      else box(walls, mat.wall, b0, b1, s, e, h0, h1, name + suffix);
    };
    let cur = a0;
    openings.forEach((o, i) => {
      put(cur, o.from, 0, CEIL, "_part" + i);
      put(o.from, o.to, HEAD, CEIL, "_head" + i);
      if (o.type === "window") put(o.from, o.to, 0, SILL, "_sill" + i);
      cur = o.to;
    });
    put(cur, a1, 0, CEIL, "_end");
  }

  // 바깥벽 (두께 200)
  wall("wall_south", "x", 0, 9000, 0, 200, [{ type: "door", from: 4300, to: 5300 }]);
  wall("wall_north", "x", 0, 5200, 7200, 7400, [{ type: "window", from: 3000, to: 4600 }]);
  wall("wall_west", "y", 200, 7200, 0, 200, [{ type: "window", from: 4800, to: 6300 }]);
  wall("wall_east", "y", 200, 4800, 8800, 9000);
  wall("wall_notch_v", "y", 4600, 7200, 5000, 5200);
  wall("wall_notch_h", "x", 5200, 8800, 4600, 4800);

  // 안벽 (두께 120, 중심선 y = 2300)
  wall("wall_inner", "x", 200, 8800, 2240, 2360, [
    { type: "door", from: 1500, to: 2400 },
    { type: "door", from: 5600, to: 6600 },
  ]);

  // 비스듬한 안벽 (두께 120, 중심선 (2300, 7300) - (3800, 2300))
  {
    const ax = 2300, ay = 7300, bx = 3800, by = 2300;
    const slope = (bx - ax) / (by - ay);
    const half = (60 * Math.hypot(bx - ax, by - ay)) / Math.abs(by - ay);
    const cx = (y) => ax + (y - ay) * slope;
    const top = 7200; // 북쪽 벽 안쪽 면
    const bottom = 2360; // 가로 안벽 윗면
    prism(
      walls,
      mat.wall,
      [
        [cx(bottom) - half, bottom],
        [cx(bottom) + half, bottom],
        [cx(top) + half, top],
        [cx(top) - half, top],
      ],
      0,
      CEIL,
      "wall_diagonal"
    );
  }

  // ---------- 유리 ----------
  const glassN = box(scene, mat.glass, 3000, 4600, 7294, 7306, SILL, HEAD, "glass_north");
  const glassW = box(scene, mat.glass, 94, 106, 4800, 6300, SILL, HEAD, "glass_west");
  for (const g of [glassN, glassW]) {
    g.castShadow = false;
    g.receiveShadow = false;
  }

  // ---------- 침대: x 200..2200, y 5200..6700 ----------
  {
    const g = group("item_bed");
    box(g, mat.oak, 200, 260, 5200, 6700, 0, 850);
    box(g, mat.oak, 260, 2200, 5200, 6700, 80, 300);
    for (const y of [5260, 6560]) box(g, mat.oakDark, 2060, 2140, y, y + 80, 0, 80);
    soft(g, mat.linen, 265, 2180, 5220, 6680, 300, 500, 40);
    soft(g, mat.duvet, 850, 2190, 5210, 6690, 310, 540, 40);
    soft(g, mat.duvetFold, 780, 1000, 5205, 6695, 315, 560, 40);
    soft(g, mat.linen, 300, 700, 5300, 5900, 485, 610, 50);
    soft(g, mat.linen, 300, 700, 6000, 6600, 485, 610, 50);
  }

  // ---------- 옷장: x 200..1400, y 2360..2960 ----------
  {
    const g = group("item_wardrobe");
    box(g, mat.dark, 220, 1380, 2360, 2900, 0, 60);
    box(g, mat.cream, 200, 1400, 2360, 2935, 60, 2050);
    for (let i = 0; i < 3; i++) {
      const x = 200 + i * 400;
      box(g, mat.creamDoor, x + 4, x + 396, 2935, 2950, 66, 2044);
      box(g, mat.oakDark, x + 345, x + 360, 2950, 2960, 900, 1200);
    }
  }

  // ---------- 식탁: x 3300..4500, y 5600..6400 ----------
  {
    const g = group("item_table");
    box(g, mat.oak, 3300, 4500, 5600, 6400, 710, 750);
    for (const x of [3340, 4400]) {
      for (const y of [5640, 6300]) box(g, mat.oakDark, x, x + 60, y, y + 60, 0, 710);
    }
    box(g, mat.oakDark, 3400, 4400, 5655, 5680, 630, 710);
    box(g, mat.oakDark, 3400, 4400, 6320, 6345, 630, 710);
    box(g, mat.oakDark, 3355, 3380, 5700, 6300, 630, 710);
    box(g, mat.oakDark, 4420, 4445, 5700, 6300, 630, 710);
  }

  // ---------- 소파: x 7900..8800, y 2700..4400 (등받이는 동쪽 벽) ----------
  {
    const g = group("item_sofa");
    for (const x of [7960, 8690]) {
      for (const y of [2760, 4290]) box(g, mat.oakDark, x, x + 50, y, y + 50, 0, 110);
    }
    box(g, mat.sofa, 7925, 8790, 2870, 4230, 110, 300);
    soft(g, mat.sofa, 7900, 8800, 2700, 2880, 100, 600, 35);
    soft(g, mat.sofa, 7900, 8800, 4220, 4400, 100, 600, 35);
    soft(g, mat.sofa, 8590, 8800, 2870, 4230, 280, 820, 40);
    soft(g, mat.sofaCushion, 7912, 8600, 2884, 3548, 295, 450, 35);
    soft(g, mat.sofaCushion, 7912, 8600, 3552, 4216, 295, 450, 35);
    soft(g, mat.sofaCushion, 8430, 8610, 2894, 3544, 440, 780, 45);
    soft(g, mat.sofaCushion, 8430, 8610, 3556, 4206, 440, 780, 45);
  }

  // ---------- 신발장: x 2200..3600, y 200..650 ----------
  {
    const g = group("item_shoes");
    box(g, mat.dark, 2240, 3560, 200, 600, 0, 100);
    box(g, mat.cream, 2200, 3600, 200, 630, 100, 930);
    box(g, mat.oak, 2200, 3600, 200, 650, 930, 960);
    for (let i = 0; i < 4; i++) {
      const x = 2200 + i * 350;
      box(g, mat.creamDoor, x + 4, x + 346, 630, 642, 106, 924);
      const hx = i % 2 === 0 ? x + 310 : x + 28;
      box(g, mat.oakDark, hx, hx + 12, 642, 650, 600, 760);
    }
  }

  // ---------- 빛 ----------
  scene.add(new THREE.HemisphereLight(0xffffff, 0xcdbfae, 1.7));

  const sun = new THREE.DirectionalLight(0xfff1dc, 2.0);
  sun.position.set(1.5, 11, 1.5);
  sun.target.position.set(4.5, 0, -3.7);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.camera.left = -7;
  sun.shadow.camera.right = 7;
  sun.shadow.camera.top = 7;
  sun.shadow.camera.bottom = -7;
  sun.shadow.camera.near = 1;
  sun.shadow.camera.far = 22;
  sun.shadow.bias = -0.0003;
  sun.shadow.normalBias = 0.02;
  scene.add(sun, sun.target);

  const fill = new THREE.DirectionalLight(0xdfeaff, 0.5);
  fill.position.set(9, 7, -9);
  fill.target.position.set(4.5, 0, -3.7);
  scene.add(fill, fill.target);

  scene.updateMatrixWorld(true);
  return scene;
}
