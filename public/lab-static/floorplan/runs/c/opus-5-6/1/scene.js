export function createScene(THREE) {
  const scene = new THREE.Scene();

  // ───────── 공통 치수 (mm) ─────────
  const CEIL = 2400;
  const DOOR_HEAD = 2100;
  const SILL = 900;
  const WIN_HEAD = 2100;
  const T_OUT = 180;
  const T_IN = 100;

  // ───────── 재질 ─────────
  const std = (color, roughness = 0.8, metalness = 0) =>
    new THREE.MeshStandardMaterial({ color, roughness, metalness });

  const M = {
    wall: std(0xf3efe7, 0.95),
    slab: std(0x8d8880, 0.95),
    oak: std(0xc49a6c, 0.65),
    walnut: std(0x7a5638, 0.6),
    darkWood: std(0x55402f, 0.7),
    white: std(0xf5f4f0, 0.5),
    cream: std(0xe6ddcd, 0.7),
    stone: std(0x4b4e52, 0.35),
    steel: std(0xb9bec3, 0.35, 0.6),
    black: std(0x24262a, 0.4),
    sage: std(0x7f9483, 0.7),
    sofa: std(0x5f7f8c, 0.95),
    sofaLight: std(0x7899a5, 0.95),
    linen: std(0xf4f1ea, 0.95),
    blanket: std(0x8fa3b5, 0.95),
    ceramic: std(0xfbfbfa, 0.2),
    glass: new THREE.MeshStandardMaterial({
      color: 0xcfe6ee,
      roughness: 0.08,
      metalness: 0,
      transparent: true,
      opacity: 0.22,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
  };

  // ───────── 바닥 무늬 ─────────
  let seed = 7;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };

  function finishTexture(canvas, meters) {
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(1 / meters, 1 / meters); // 바닥의 UV 단위는 m
    tex.anisotropy = 8;
    return tex;
  }

  function woodFloor(hue, sat, light) {
    const c = document.createElement("canvas");
    c.width = c.height = 512;
    const g = c.getContext("2d");
    const rows = 8;
    const h = 512 / rows;
    for (let r = 0; r < rows; r++) {
      const cut = Math.floor(rand() * 400) + 56;
      const l1 = light + (rand() - 0.5) * 8;
      const l2 = light + (rand() - 0.5) * 8;
      g.fillStyle = `hsl(${hue},${sat}%,${l1}%)`;
      g.fillRect(0, r * h, cut, h);
      g.fillStyle = `hsl(${hue},${sat}%,${l2}%)`;
      g.fillRect(cut, r * h, 512 - cut, h);
      for (let i = 0; i < 9; i++) {
        g.fillStyle = `rgba(70,40,15,${0.03 + rand() * 0.05})`;
        g.fillRect(0, r * h + rand() * h, 512, 1);
      }
      g.fillStyle = "rgba(50,30,15,0.4)";
      g.fillRect(0, r * h, 512, 1.5);
      g.fillRect(cut, r * h, 1.5, h);
      g.fillRect(0, r * h, 1.5, h);
    }
    return new THREE.MeshStandardMaterial({
      map: finishTexture(c, 1.2),
      roughness: 0.7,
    });
  }

  function tileFloor(base, grout, meters) {
    const c = document.createElement("canvas");
    c.width = c.height = 256;
    const g = c.getContext("2d");
    g.fillStyle = grout;
    g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 2; i++) {
      for (let j = 0; j < 2; j++) {
        g.fillStyle = base;
        g.fillRect(i * 128 + 2, j * 128 + 2, 124, 124);
        g.fillStyle = `rgba(0,0,0,${rand() * 0.05})`;
        g.fillRect(i * 128 + 2, j * 128 + 2, 124, 124);
      }
    }
    return new THREE.MeshStandardMaterial({
      map: finishTexture(c, meters),
      roughness: 0.5,
    });
  }

  const oakFloor = woodFloor(32, 42, 64);
  const warmFloor = woodFloor(28, 38, 54);
  const kitchenTile = tileFloor("#ddd6c8", "#b9b1a2", 0.8);
  const hallTile = tileFloor("#c3c0b9", "#9d9a93", 1.0);
  const bathTile = tileFloor("#c5d6d8", "#93a6a9", 0.5);

  // ───────── 기본 도구 ─────────
  // 평면도 좌표(mm)로 상자를 놓는다: x0..x1, y0..y1, 높이 h0..h1
  function box(parent, mat, x0, x1, y0, y1, h0, h1) {
    const geo = new THREE.BoxGeometry(
      (x1 - x0) / 1000,
      (h1 - h0) / 1000,
      (y1 - y0) / 1000
    );
    const m = new THREE.Mesh(geo, mat);
    m.position.set((x0 + x1) / 2000, (h0 + h1) / 2000, -(y0 + y1) / 2000);
    m.castShadow = true;
    m.receiveShadow = true;
    parent.add(m);
    return m;
  }

  // ───────── 바닥 ─────────
  const floors = new THREE.Group();
  floors.name = "floors";
  scene.add(floors);

  function floorPoly(name, pts, mat, top, depth) {
    const shape = new THREE.Shape(
      pts.map(([x, y]) => new THREE.Vector2(x / 1000, y / 1000))
    );
    const geo = new THREE.ExtrudeGeometry(shape, {
      depth: depth / 1000,
      bevelEnabled: false,
    });
    geo.rotateX(-Math.PI / 2);
    geo.translate(0, (top - depth) / 1000, 0);
    const m = new THREE.Mesh(geo, mat);
    m.name = name;
    m.receiveShadow = true;
    floors.add(m);
  }

  floorPoly("floor_base", [
    [0, 0], [10600, 0], [10600, 9800], [6100, 9800],
    [6100, 7200], [3600, 7200], [3600, 9000], [0, 9000],
  ], M.slab, -50, 100);

  floorPoly("floor_kitchen", [
    [0, 0], [4100, 0], [4100, 3400], [0, 3400],
  ], kitchenTile, 0, 50);

  floorPoly("floor_hall", [
    [4100, 0], [7000, 0], [7000, 90], [8200, 3400], [4100, 3400],
  ], hallTile, 0, 50);

  floorPoly("floor_bath", [
    [7000, 0], [10600, 0], [10600, 3400], [8200, 3400], [7000, 90],
  ], bathTile, 0, 50);

  floorPoly("floor_workroom", [
    [0, 3400], [3510, 3400], [3510, 6000], [0, 6000],
  ], warmFloor, 0, 50);

  floorPoly("floor_study", [
    [0, 6000], [3510, 6000], [3510, 7200], [3600, 7200],
    [3600, 9000], [0, 9000],
  ], warmFloor, 0, 50);

  floorPoly("floor_living", [
    [3510, 3400], [7000, 3400], [6190, 7110], [6100, 7200], [3510, 7200],
  ], oakFloor, 0, 50);

  floorPoly("floor_bedroom", [
    [7000, 3400], [10600, 3400], [10600, 9800], [6100, 9800],
    [6100, 7200], [6190, 7110],
  ], oakFloor, 0, 50);

  // ───────── 벽 ─────────
  const walls = new THREE.Group();
  walls.name = "walls";
  scene.add(walls);
  let glassNo = 0;

  // 중심선 (x1,y1)→(x2,y2), 두께 t
  // openings: [시작 거리, 끝 거리, "door" | "window"] (시작점에서 잰 mm)
  function wall(name, x1, y1, x2, y2, t, openings = []) {
    const dx = x2 - x1;
    const dy = y2 - y1;
    const len = Math.hypot(dx, dy);
    const g = new THREE.Group();
    g.name = name;
    g.position.set(x1 / 1000, 0, -y1 / 1000);
    g.rotation.y = Math.atan2(dy, dx);
    walls.add(g);

    const piece = (a, b, h0, h1) => {
      if (b - a > 0.5 && h1 - h0 > 0.5) {
        box(g, M.wall, a, b, -t / 2, t / 2, h0, h1);
      }
    };

    let cur = 0;
    for (const [a, b, kind] of openings) {
      piece(cur, a, 0, CEIL);
      if (kind === "door") {
        piece(a, b, DOOR_HEAD, CEIL);
      } else {
        piece(a, b, 0, SILL);
        piece(a, b, WIN_HEAD, CEIL);
        const pane = box(g, M.glass, a, b, -6, 6, SILL, WIN_HEAD);
        pane.name = "glass_" + ++glassNo;
        pane.castShadow = false;
        pane.receiveShadow = false;
      }
      cur = b;
    }
    piece(cur, len, 0, CEIL);
  }

  // 가로벽·세로벽: 개구부는 평면도의 절대 좌표로 적는다
  const hWall = (name, y, x0, x1, t, ops = []) =>
    wall(name, x0, y, x1, y, t, ops.map(([a, b, k]) => [a - x0, b - x0, k]));
  const vWall = (name, x, y0, y1, t, ops = []) =>
    wall(name, x, y0, x, y1, t, ops.map(([a, b, k]) => [a - y0, b - y0, k]));

  // 바깥벽 (두께 180)
  hWall("wall_out_south", 90, 0, 10600, T_OUT, [[4900, 5900, "door"]]);
  vWall("wall_out_west", 90, 180, 8820, T_OUT, [
    [1000, 2400, "window"],
    [7000, 8200, "window"],
  ]);
  hWall("wall_out_north_study", 8910, 0, 3600, T_OUT);
  vWall("wall_out_study_east", 3510, 7020, 8820, T_OUT);
  hWall("wall_out_north_living", 7110, 3600, 6100, T_OUT, [
    [4100, 5600, "window"],
  ]);
  vWall("wall_out_bedroom_west", 6190, 7020, 9620, T_OUT);
  hWall("wall_out_north_bedroom", 9710, 6100, 10600, T_OUT);
  vWall("wall_out_east", 10510, 180, 9620, T_OUT, [
    [1300, 2000, "window"],
    [6000, 7800, "window"],
  ]);

  // 안벽 (두께 100)
  hWall("wall_in_middle", 3400, 180, 10420, T_IN, [
    [5000, 6100, "door"],
    [7150, 7950, "door"],
    [9100, 9850, "door"],
  ]);
  vWall("wall_in_work_living", 3510, 3450, 7020, T_IN, [
    [4200, 5050, "door"],
  ]);
  hWall("wall_in_study_work", 6000, 180, 3460, T_IN, [
    [1900, 2700, "door"],
  ]);
  vWall("wall_in_kitchen_hall", 4100, 180, 3350, T_IN, [
    [1400, 2300, "door"],
  ]);
  // 비스듬한 안벽
  wall("wall_in_living_bedroom", 7000, 3400, 6190, 7110, T_IN);
  wall("wall_in_hall_bath", 7000, 90, 8200, 3400, T_IN);

  // ───────── 가구 ─────────
  function item(name) {
    const g = new THREE.Group();
    g.name = name;
    scene.add(g);
    return (mat, x0, x1, y0, y1, h0, h1) =>
      box(g, mat, x0, x1, y0, y1, h0, h1);
  }

  // 조리대: x 180–2780, y 180–780 (앞면은 +y)
  {
    const b = item("item_counter");
    b(M.black, 180, 2780, 180, 710, 0, 90);
    b(M.sage, 180, 2780, 180, 735, 90, 860);
    b(M.stone, 180, 2780, 180, 780, 860, 900);
    const n = 4;
    const w = 2600 / n;
    for (let i = 0; i < n; i++) {
      const x = 180 + i * w;
      b(M.sage, x + 6, x + w - 6, 735, 755, 100, 850);
      b(M.steel, x + w / 2 - 90, x + w / 2 + 90, 755, 770, 770, 785);
    }
    b(M.steel, 520, 1120, 280, 680, 900, 904);
    b(M.black, 1880, 2460, 260, 700, 900, 906);
  }

  // 식탁: x 1300–2700, y 1700–2550
  {
    const b = item("item_table");
    b(M.oak, 1300, 2700, 1700, 2550, 705, 740);
    b(M.oak, 1370, 2630, 1770, 2480, 635, 705);
    for (const x of [1330, 2610]) {
      for (const y of [1730, 2460]) {
        b(M.walnut, x, x + 60, y, y + 60, 0, 705);
      }
    }
  }

  // 냉장고: x 180–930, y 2550–3350 (앞면은 +x)
  {
    const b = item("item_fridge");
    b(M.steel, 180, 880, 2550, 3350, 0, 1800);
    b(M.white, 880, 910, 2555, 3345, 40, 680);
    b(M.white, 880, 910, 2555, 3345, 692, 1795);
    b(M.steel, 910, 930, 2610, 2635, 380, 640);
    b(M.steel, 910, 930, 2610, 2635, 740, 1240);
  }

  // 신발장: x 4150–4950, y 2950–3350 (앞면은 -y)
  {
    const b = item("item_shoes");
    b(M.darkWood, 4150, 4950, 2990, 3350, 0, 80);
    b(M.cream, 4150, 4950, 2980, 3350, 80, 970);
    b(M.oak, 4150, 4950, 2950, 3350, 970, 1000);
    b(M.white, 4156, 4546, 2962, 2980, 90, 960);
    b(M.white, 4554, 4944, 2962, 2980, 90, 960);
    b(M.walnut, 4510, 4525, 2952, 2962, 480, 620);
    b(M.walnut, 4575, 4590, 2952, 2962, 480, 620);
  }

  // 욕조: x 8820–10420, y 180–930
  {
    const b = item("item_bath");
    b(M.ceramic, 8820, 10420, 180, 930, 0, 140);
    b(M.ceramic, 8820, 8900, 180, 930, 140, 560);
    b(M.ceramic, 10300, 10420, 180, 930, 140, 560);
    b(M.ceramic, 8900, 10300, 180, 250, 140, 560);
    b(M.ceramic, 8900, 10300, 860, 930, 140, 560);
  }

  // 소파: x 4400–6100, y 5300–6150 (등받이는 +y 쪽)
  {
    const b = item("item_sofa");
    b(M.sofa, 4400, 6100, 5300, 6150, 80, 280);
    b(M.sofa, 4400, 6100, 5950, 6150, 280, 800);
    b(M.sofa, 4400, 4560, 5300, 5950, 280, 600);
    b(M.sofa, 5940, 6100, 5300, 5950, 280, 600);
    b(M.sofaLight, 4566, 5247, 5310, 5944, 280, 430);
    b(M.sofaLight, 5253, 5934, 5310, 5944, 280, 430);
    b(M.sofaLight, 4576, 5242, 5800, 5944, 430, 740);
    b(M.sofaLight, 5258, 5924, 5800, 5944, 430, 740);
    for (const x of [4440, 6000]) {
      for (const y of [5340, 6050]) {
        b(M.walnut, x, x + 60, y, y + 60, 0, 80);
      }
    }
  }

  // 작업대: x 180–1780, y 3450–4150
  {
    const b = item("item_bench");
    b(M.oak, 180, 1780, 3450, 4150, 830, 890);
    for (const x of [200, 1680]) {
      for (const y of [3470, 4050]) {
        b(M.black, x, x + 80, y, y + 80, 0, 830);
      }
    }
    b(M.walnut, 280, 1680, 3490, 4110, 220, 250);
    b(M.black, 280, 1680, 3490, 3520, 740, 830);
    b(M.black, 280, 1680, 4080, 4110, 740, 830);
  }

  // 책상: x 180–1680, y 8170–8820 (앞쪽은 -y)
  {
    const b = item("item_desk");
    b(M.walnut, 180, 1680, 8170, 8820, 705, 740);
    b(M.white, 190, 590, 8210, 8810, 0, 705);
    for (let i = 0; i < 3; i++) {
      const h = 20 + i * 228;
      b(M.cream, 198, 582, 8192, 8210, h, h + 218);
      b(M.steel, 340, 440, 8182, 8192, h + 170, h + 182);
    }
    b(M.white, 1640, 1670, 8190, 8810, 0, 705);
    b(M.white, 590, 1640, 8785, 8805, 380, 705);
  }

  // 책장: x 1920–3420, y 8420–8820 (앞쪽은 -y)
  {
    const b = item("item_shelf");
    b(M.oak, 1920, 1950, 8420, 8820, 0, 1900);
    b(M.oak, 3390, 3420, 8420, 8820, 0, 1900);
    b(M.cream, 1950, 3390, 8800, 8820, 0, 1900);
    for (const h of [40, 500, 840, 1180, 1520, 1870]) {
      b(M.oak, 1950, 3390, 8420, 8800, h, h + 30);
    }
    b(M.oak, 2655, 2685, 8430, 8800, 530, 840);
    b(M.oak, 2655, 2685, 8430, 8800, 870, 1180);
    b(M.oak, 2655, 2685, 8430, 8800, 1210, 1520);
    b(M.oak, 2655, 2685, 8430, 8800, 1550, 1870);
    b(M.walnut, 1954, 2667, 8430, 8450, 74, 496);
    b(M.walnut, 2673, 3386, 8430, 8450, 74, 496);
  }

  // 침대: x 8420–10420, y 6800–8500 (머리는 +x 쪽)
  {
    const b = item("item_bed");
    b(M.walnut, 10360, 10420, 6800, 8500, 0, 880);
    b(M.walnut, 8420, 10360, 6800, 8500, 100, 280);
    for (const x of [8480, 10240]) {
      for (const y of [6860, 8360]) {
        b(M.darkWood, x, x + 80, y, y + 80, 0, 100);
      }
    }
    b(M.linen, 8450, 10355, 6830, 8470, 280, 480);
    b(M.blanket, 8435, 9700, 6815, 8485, 300, 510);
    b(M.linen, 9700, 9820, 6815, 8485, 300, 515);
    b(M.white, 9900, 10330, 6920, 7590, 480, 590);
    b(M.white, 9900, 10330, 7710, 8380, 480, 590);
  }

  // 옷장: x 6280–8080, y 9020–9620 (앞면은 -y)
  {
    const b = item("item_wardrobe");
    b(M.darkWood, 6280, 8080, 9020, 9620, 0, 80);
    b(M.oak, 6280, 8080, 9060, 9620, 80, 2070);
    b(M.oak, 6280, 8080, 9020, 9620, 2070, 2100);
    for (let i = 0; i < 4; i++) {
      const x = 6280 + i * 450;
      b(M.cream, x + 5, x + 445, 9040, 9060, 88, 2062);
      const hx = i % 2 === 0 ? x + 405 : x + 30;
      b(M.walnut, hx, hx + 15, 9026, 9040, 950, 1200);
    }
  }

  // ───────── 빛 ─────────
  scene.add(new THREE.HemisphereLight(0xffffff, 0xcfc3b2, 1.7));
  scene.add(new THREE.AmbientLight(0xffffff, 0.35));

  const sun = new THREE.DirectionalLight(0xfff1dc, 2.0);
  sun.position.set(-1.5, 15, 3.5);
  sun.target.position.set(5.3, 0, -4.9);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.camera.left = -9;
  sun.shadow.camera.right = 9;
  sun.shadow.camera.top = 9;
  sun.shadow.camera.bottom = -9;
  sun.shadow.camera.near = 1;
  sun.shadow.camera.far = 40;
  sun.shadow.bias = -0.0003;
  sun.shadow.normalBias = 0.02;
  scene.add(sun);
  scene.add(sun.target);

  const fill = new THREE.DirectionalLight(0xdfeaff, 0.5);
  fill.position.set(13, 9, -13);
  fill.target.position.set(5.3, 0, -4.9);
  scene.add(fill);
  scene.add(fill.target);

  scene.updateMatrixWorld(true);
  return scene;
}
