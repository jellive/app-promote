export function createScene(THREE) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0xe9e6e0);

  // ───────── 공통 치수 (mm) ─────────
  const CEIL = 2400;
  const DOOR_HEAD = 2100;
  const SILL = 900;
  const WIN_HEAD = 2100;
  const M = 0.001;

  // 항상 같은 결과가 나오는 난수
  let seed = 20240607;
  const rnd = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  // ───────── 재질 ─────────
  const mat = (color, roughness = 0.8, metalness = 0) =>
    new THREE.MeshStandardMaterial({ color, roughness, metalness });

  const wallMat = mat(0xf3efe7, 0.95);
  const white = mat(0xf7f7f5, 0.35);
  const offWhite = mat(0xe8e4dc, 0.6);
  const steel = mat(0xb9bec3, 0.35, 0.6);
  const dark = mat(0x2b2f34, 0.4);
  const oak = mat(0xc79a68, 0.65);
  const walnut = mat(0x80583a, 0.6);
  const stone = mat(0x55585c, 0.4);
  const sage = mat(0x8ea08c, 0.7);
  const sofaBase = mat(0x4f6b7a, 0.95);
  const sofaSoft = mat(0x64838f, 0.95);
  const linen = mat(0xfaf8f3, 0.95);
  const blanket = mat(0xc98f6b, 0.95);
  const water = mat(0x9fd0dc, 0.15);
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0xcfe6ee,
    roughness: 0.05,
    transparent: true,
    opacity: 0.18,
    depthWrite: false,
  });

  // ───────── 도우미: 평면도 좌표(mm) 상자 ─────────
  // (x0,y0)-(x1,y1) 은 평면도 좌표, h0-h1 은 높이
  function box(parent, x0, y0, x1, y1, h0, h1, material, name) {
    const geo = new THREE.BoxGeometry((x1 - x0) * M, (h1 - h0) * M, (y1 - y0) * M);
    const mesh = new THREE.Mesh(geo, material);
    mesh.position.set(((x0 + x1) / 2) * M, ((h0 + h1) / 2) * M, (-(y0 + y1) / 2) * M);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    if (name) mesh.name = name;
    parent.add(mesh);
    return mesh;
  }

  // 평면도 y 방향으로 누운 원판
  function discY(parent, cx, y0, y1, h, r, material) {
    const geo = new THREE.CylinderGeometry(r * M, r * M, (y1 - y0) * M, 40);
    geo.rotateX(Math.PI / 2);
    const mesh = new THREE.Mesh(geo, material);
    mesh.position.set(cx * M, h * M, (-(y0 + y1) / 2) * M);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  }

  function shapeOf(points, ySign = 1) {
    const s = new THREE.Shape();
    points.forEach(([x, y], i) => {
      if (i === 0) s.moveTo(x * M, y * M * ySign);
      else s.lineTo(x * M, y * M * ySign);
    });
    s.closePath();
    return s;
  }

  // 평면도 다각형을 h0 에서 h1 까지 세운 기둥꼴
  function prism(parent, points, h0, h1, material, name) {
    const geo = new THREE.ExtrudeGeometry(shapeOf(points), {
      depth: (h1 - h0) * M,
      bevelEnabled: false,
    });
    geo.rotateX(-Math.PI / 2);
    const mesh = new THREE.Mesh(geo, material);
    mesh.position.y = h0 * M;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    if (name) mesh.name = name;
    parent.add(mesh);
    return mesh;
  }

  // ───────── 바닥 무늬 ─────────
  function canvasTexture(sizeM, draw) {
    const c = document.createElement("canvas");
    c.width = c.height = 512;
    draw(c.getContext("2d"), 512);
    const t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(1 / sizeM, 1 / sizeM);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 4;
    return t;
  }

  function woodFloor(hue, sat, light) {
    const map = canvasTexture(1.2, (g, S) => {
      const rows = 8;
      const h = S / rows;
      for (let r = 0; r < rows; r++) {
        const cut = Math.floor(rnd() * S);
        for (let k = 0; k < 2; k++) {
          const l = light + (rnd() - 0.5) * 7;
          g.fillStyle = `hsl(${hue}, ${sat}%, ${l}%)`;
          if (k === 0) g.fillRect(0, r * h, cut, h);
          else g.fillRect(cut, r * h, S - cut, h);
        }
        for (let i = 0; i < 9; i++) {
          g.fillStyle = `rgba(70, 40, 15, ${0.03 + rnd() * 0.05})`;
          g.fillRect(0, r * h + rnd() * h, S, 1);
        }
        g.fillStyle = "rgba(50, 30, 15, 0.35)";
        g.fillRect(0, r * h, S, 1.5);
        g.fillRect(cut, r * h, 1.5, h);
      }
    });
    return new THREE.MeshStandardMaterial({ map, roughness: 0.65 });
  }

  function tileFloor(base, grout, sizeM) {
    const map = canvasTexture(sizeM, (g, S) => {
      g.fillStyle = grout;
      g.fillRect(0, 0, S, S);
      const n = 2;
      const t = S / n;
      for (let i = 0; i < n; i++) {
        for (let j = 0; j < n; j++) {
          g.fillStyle = base;
          g.fillRect(i * t + 2, j * t + 2, t - 4, t - 4);
          g.fillStyle = `rgba(0, 0, 0, ${rnd() * 0.05})`;
          g.fillRect(i * t + 2, j * t + 2, t - 4, t - 4);
        }
      }
    });
    return new THREE.MeshStandardMaterial({ map, roughness: 0.45 });
  }

  // ───────── 바닥 (윗면 y = 0) ─────────
  const floor = new THREE.Group();
  floor.name = "floor";
  scene.add(floor);

  // 비스듬한 벽 중심선: (8000, 3000) → (8900, 8700)
  const slantX = (y) => 8000 + (900 * (y - 3000)) / 5700;

  const woodLiving = woodFloor(32, 45, 62);
  const woodBed = woodFloor(28, 40, 56);
  const woodStudy = woodFloor(25, 38, 48);
  const tileBath = tileFloor("#cfdcde", "#9fadb0", 0.6);
  const tileEntry = tileFloor("#d8d2c6", "#aaa395", 1.2);
  const tileKitchen = tileFloor("#e2ddd2", "#b5ae9f", 0.9);

  prism(floor, [[0, 0], [3300, 0], [3300, 3000], [0, 3000]], -100, 0, tileBath, "floor_bath");
  prism(floor, [[3300, 0], [7600, 0], [7600, 3000], [3300, 3000]], -100, 0, tileEntry, "floor_entry");
  prism(floor, [[7600, 0], [11400, 0], [11400, 3000], [7600, 3000]], -100, 0, tileKitchen, "floor_kitchen");
  prism(floor, [[0, 3000], [4300, 3000], [4300, 6500], [0, 6500]], -100, 0, woodBed, "floor_bedroom");
  prism(
    floor,
    [[4300, 3000], [8000, 3000], [slantX(8800), 8800], [4200, 8800], [4200, 6500], [4300, 6500]],
    -100, 0, woodLiving, "floor_living"
  );
  prism(
    floor,
    [[8000, 3000], [11400, 3000], [11400, 8800], [slantX(8800), 8800]],
    -100, 0, woodStudy, "floor_study"
  );

  // ───────── 벽 ─────────
  const walls = new THREE.Group();
  walls.name = "walls";
  scene.add(walls);

  // dir "x": 가로 벽(두께 t0-t1 은 y), dir "y": 세로 벽(두께 t0-t1 은 x)
  // openings: [시작, 끝, "door" | "window"] 을 작은 값부터
  function wall(name, dir, t0, t1, from, to, openings = []) {
    const put = (a, b, h0, h1, material, n, inset = 0) => {
      if (b - a <= 0) return null;
      return dir === "x"
        ? box(walls, a, t0 + inset, b, t1 - inset, h0, h1, material, n)
        : box(walls, t0 + inset, a, t1 - inset, b, h0, h1, material, n);
    };
    let cur = from;
    openings.forEach(([a, b, kind], i) => {
      put(cur, a, 0, CEIL, wallMat, `wall_${name}_${i}`);
      if (kind === "door") {
        put(a, b, DOOR_HEAD, CEIL, wallMat, `wall_${name}_${i}_head`);
      } else {
        put(a, b, 0, SILL, wallMat, `wall_${name}_${i}_sill`);
        put(a, b, WIN_HEAD, CEIL, wallMat, `wall_${name}_${i}_head`);
        const pane = put(a, b, SILL, WIN_HEAD, glassMat, `glass_${name}_${i}`, (t1 - t0) / 2 - 5);
        pane.castShadow = false;
        pane.receiveShadow = false;
      }
      cur = b;
    });
    put(cur, to, 0, CEIL, wallMat, `wall_${name}_end`);
  }

  // 바깥벽 (두께 200)
  wall("south", "x", 0, 200, 0, 11400, [[5000, 6000, "door"]]);
  wall("west", "y", 0, 200, 200, 6300, [[3900, 5300, "window"]]);
  wall("bedNorth", "x", 6300, 6500, 0, 4200, [[1500, 2600, "window"]]);
  wall("livingWest", "y", 4200, 4400, 6300, 8600);
  wall("north", "x", 8600, 8800, 4200, 11400, [[5200, 7200, "window"]]);
  wall("east", "y", 11200, 11400, 200, 8600, [
    [900, 2000, "window"],
    [5200, 6500, "window"],
  ]);

  // 안벽 (두께 120)
  wall("middle", "x", 2940, 3060, 200, 11200, [
    [5400, 6500, "door"],
    [9300, 10150, "door"],
  ]);
  wall("bedLiving", "y", 4240, 4360, 3060, 6300, [[4100, 5000, "door"]]);
  wall("bathEntry", "y", 3240, 3360, 200, 2940, [[1200, 2000, "door"]]);
  wall("entryKitchen", "y", 7540, 7660, 200, 2940, [[1500, 2400, "door"]]);

  // 비스듬한 안벽 (거실 | 서재), 중심선에 직각으로 두께 120
  {
    const half = (60 * Math.hypot(900, 5700)) / 5700;
    const yA = 3060;
    const yB = 8600;
    prism(
      walls,
      [
        [slantX(yA) - half, yA],
        [slantX(yA) + half, yA],
        [slantX(yB) + half, yB],
        [slantX(yB) - half, yB],
      ],
      0, CEIL, wallMat, "wall_slant"
    );
  }

  // ───────── 천장 (아랫면 2400, 아래에서만 보인다) ─────────
  {
    const outline = [[0, 0], [11400, 0], [11400, 8800], [4200, 8800], [4200, 6500], [0, 6500]];
    const geo = new THREE.ShapeGeometry(shapeOf(outline, -1));
    geo.rotateX(Math.PI / 2);
    const ceiling = new THREE.Mesh(geo, mat(0xfbfaf7, 0.95));
    ceiling.position.y = CEIL * M;
    ceiling.name = "ceiling";
    ceiling.castShadow = true;
    scene.add(ceiling);
  }

  // ───────── 가구 ─────────
  function item(name) {
    const g = new THREE.Group();
    g.name = name;
    scene.add(g);
    return g;
  }

  // 욕조 (200,200)-(1800,950)
  {
    const g = item("item_bath");
    box(g, 200, 200, 270, 950, 0, 560, white);
    box(g, 1730, 200, 1800, 950, 0, 560, white);
    box(g, 270, 200, 1730, 270, 0, 560, white);
    box(g, 270, 880, 1730, 950, 0, 560, white);
    box(g, 270, 270, 1730, 880, 0, 120, white);
    box(g, 270, 270, 1730, 880, 120, 400, water);
    box(g, 215, 550, 255, 600, 560, 680, steel);
    box(g, 215, 555, 370, 595, 680, 710, steel);
  }

  // 세탁기 (2540,2240)-(3240,2940)
  {
    const g = item("item_washer");
    box(g, 2540, 2270, 3240, 2940, 0, 850, white);
    discY(g, 2890, 2250, 2270, 400, 230, steel);
    discY(g, 2890, 2240, 2250, 400, 180, dark);
    box(g, 2590, 2262, 3190, 2270, 730, 810, offWhite);
    box(g, 2960, 2256, 3160, 2262, 745, 795, dark);
  }

  // 신발장 (3360,2540)-(4660,2940)
  {
    const g = item("item_shoes");
    box(g, 3360, 2560, 4660, 2940, 0, 970, oak);
    box(g, 3360, 2540, 4660, 2940, 970, 1000, walnut);
    const w = 1300 / 4;
    for (let i = 0; i < 4; i++) {
      box(g, 3360 + i * w + 4, 2542, 3360 + (i + 1) * w - 4, 2560, 60, 960, offWhite);
    }
  }

  // 조리대 (8300,200)-(11200,800)
  {
    const g = item("item_counter");
    box(g, 8300, 200, 11200, 720, 0, 100, dark);
    box(g, 8300, 200, 11200, 765, 100, 840, offWhite);
    box(g, 8300, 200, 11200, 800, 840, 880, stone);
    const w = 2900 / 5;
    for (let i = 0; i < 5; i++) {
      const a = 8300 + i * w;
      box(g, a + 4, 765, a + w - 4, 783, 105, 832, sage);
      box(g, a + w / 2 - 80, 783, a + w / 2 + 80, 795, 770, 785, steel);
    }
    box(g, 8700, 270, 9300, 720, 880, 888, dark);
    box(g, 10000, 300, 10600, 700, 880, 886, steel);
    box(g, 10040, 340, 10560, 660, 886, 889, stone);
    box(g, 10280, 235, 10320, 275, 880, 1120, steel);
    box(g, 10280, 235, 10320, 430, 1120, 1145, steel);
  }

  // 냉장고 (10400,2190)-(11200,2940)
  {
    const g = item("item_fridge");
    box(g, 10400, 2245, 11200, 2940, 0, 1800, steel);
    box(g, 10402, 2210, 11198, 2245, 30, 1150, white);
    box(g, 10402, 2210, 11198, 2245, 1160, 1798, white);
    box(g, 10450, 2190, 10475, 2210, 750, 1110, steel);
    box(g, 10450, 2190, 10475, 2210, 1200, 1500, steel);
  }

  // 식탁 (6000,5000)-(7600,5900)
  {
    const g = item("item_table");
    box(g, 6000, 5000, 7600, 5900, 710, 750, oak);
    box(g, 6090, 5090, 7510, 5120, 630, 710, walnut);
    box(g, 6090, 5780, 7510, 5810, 630, 710, walnut);
    for (const x of [6050, 7480]) {
      for (const y of [5050, 5780]) box(g, x, y, x + 70, y + 70, 0, 710, walnut);
    }
  }

  // 소파 (4400,6600)-(5250,8400), 등받이는 왼쪽 벽
  {
    const g = item("item_sofa");
    box(g, 4400, 6600, 4600, 8400, 0, 800, sofaBase);
    box(g, 4600, 6600, 5250, 6770, 0, 590, sofaBase);
    box(g, 4600, 8230, 5250, 8400, 0, 590, sofaBase);
    box(g, 4600, 6770, 5235, 8230, 0, 270, sofaBase);
    for (const [a, b] of [[6775, 7495], [7505, 8225]]) {
      box(g, 4600, a, 5245, b, 270, 440, sofaSoft);
      box(g, 4600, a + 10, 4740, b - 10, 440, 770, sofaSoft);
    }
  }

  // 침대 (200,4400)-(2200,5900), 머리는 왼쪽 벽
  {
    const g = item("item_bed");
    box(g, 200, 4400, 260, 5900, 0, 880, walnut);
    box(g, 260, 4400, 2200, 5900, 0, 290, walnut);
    box(g, 260, 4430, 2175, 5870, 290, 500, linen);
    box(g, 950, 4415, 2190, 5885, 292, 530, blanket);
    box(g, 310, 4500, 700, 5090, 500, 600, white);
    box(g, 310, 5210, 700, 5800, 500, 600, white);
  }

  // 옷장 (1800,3060)-(3600,3660)
  {
    const g = item("item_wardrobe");
    box(g, 1800, 3060, 3600, 3625, 0, 2100, oak);
    for (let i = 0; i < 3; i++) {
      const a = 1800 + i * 600;
      box(g, a + 4, 3625, a + 596, 3645, 60, 2095, offWhite);
      box(g, a + 530, 3645, a + 550, 3660, 900, 1200, walnut);
    }
  }

  // 책상 (10450,5100)-(11200,6700)
  {
    const g = item("item_desk");
    box(g, 10450, 5100, 11200, 6700, 700, 735, oak);
    box(g, 10480, 5110, 11190, 5145, 0, 700, walnut);
    box(g, 10480, 6655, 11190, 6690, 0, 700, walnut);
    box(g, 11160, 5145, 11185, 6655, 300, 700, walnut);
    box(g, 10510, 5145, 11160, 5545, 120, 700, offWhite);
    for (let i = 0; i < 3; i++) {
      const h = 130 + i * 190;
      box(g, 10495, 5150, 10510, 5540, h, h + 180, white);
      box(g, 10485, 5285, 10495, 5405, h + 130, h + 142, steel);
    }
  }

  // 책장 (9400,8200)-(10900,8600)
  {
    const g = item("item_shelf");
    const top = 1760;
    box(g, 9400, 8200, 9430, 8600, 0, top, walnut);
    box(g, 10870, 8200, 10900, 8600, 0, top, walnut);
    box(g, 9430, 8580, 10870, 8600, 0, top, oak);
    box(g, 10135, 8212, 10165, 8580, 10, top - 10, walnut);
    const plates = [[0, 60], [460, 485], [885, 910], [1310, 1335], [1735, 1760]];
    for (const [a, b] of plates) box(g, 9430, 8202, 10870, 8580, a, b, walnut);

    const bookMats = [0xa6483c, 0x35566b, 0xd9b25f, 0x5c7a5a, 0xe5ddcc, 0x6d4a63, 0x3a3d42].map(
      (c) => mat(c, 0.85)
    );
    for (let s = 0; s < 4; s++) {
      const base = plates[s][1];
      for (const [a, b] of [[9440, 10125], [10175, 10860]]) {
        const end = a + (b - a) * (0.6 + rnd() * 0.35);
        let x = a;
        while (x < end) {
          const w = 35 + rnd() * 45;
          if (x + w > b) break;
          const front = 8250 + rnd() * 50;
          const h = 220 + rnd() * 120;
          const m = bookMats[Math.floor(rnd() * bookMats.length)];
          box(g, x, front, x + w - 2, 8570, base, base + h, m);
          x += w;
        }
      }
    }
  }

  // ───────── 빛 ─────────
  scene.add(new THREE.HemisphereLight(0xffffff, 0xd8cfc2, 1.7));

  const sun = new THREE.DirectionalLight(0xfff0d8, 2.2);
  sun.position.set(-4, 11, -16);
  sun.target.position.set(5.7, 0, -4.4);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.camera.left = -10;
  sun.shadow.camera.right = 10;
  sun.shadow.camera.top = 10;
  sun.shadow.camera.bottom = -10;
  sun.shadow.camera.near = 1;
  sun.shadow.camera.far = 40;
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.02;
  scene.add(sun, sun.target);

  // 방마다 은은한 실내등 (Light 만, 기구 없음)
  const lamps = [
    [1700, 1500, 2.2], // 욕실
    [5450, 1600, 2.6], // 현관
    [9400, 1500, 2.6], // 부엌
    [2400, 4700, 2.6], // 침실
    [6300, 6200, 3.6], // 거실
    [9900, 6000, 3.0], // 서재
  ];
  for (const [x, y, power] of lamps) {
    const lamp = new THREE.PointLight(0xffe6c4, power, 6, 2);
    lamp.position.set(x * M, 1.9, -y * M);
    scene.add(lamp);
  }

  return scene;
}
