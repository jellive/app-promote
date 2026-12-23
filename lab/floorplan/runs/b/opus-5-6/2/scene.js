export function createScene(THREE) {
  const scene = new THREE.Scene();

  // ---------- 치수 (mm) ----------
  const CEILING = 2600;
  const DOOR_HEAD = 2100;
  const SILL = 900;
  const WINDOW_HEAD = 2100;
  const INNER_T = 140;
  const M = 0.001;

  // ---------- 재질 ----------
  let seed = 7;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };

  function canvasTexture(sizeMeters, draw) {
    const c = document.createElement("canvas");
    c.width = c.height = 512;
    draw(c.getContext("2d"), 512);
    const t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(1 / sizeMeters, 1 / sizeMeters);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 8;
    return t;
  }

  function woodTexture(hue, sat, light) {
    return canvasTexture(1.6, (g, s) => {
      const rows = 8;
      const h = s / rows;
      for (let r = 0; r < rows; r++) {
        const joint = Math.floor(rand() * s);
        for (let k = 0; k < 2; k++) {
          const l = light + (rand() - 0.5) * 8;
          g.fillStyle = `hsl(${hue}, ${sat}%, ${l}%)`;
          if (k === 0) {
            g.fillRect(0, r * h, joint, h);
          } else {
            g.fillRect(joint, r * h, s - joint, h);
          }
        }
        for (let i = 0; i < 14; i++) {
          g.fillStyle = `hsla(${hue}, ${sat}%, ${light - 18}%, ${0.05 + rand() * 0.1})`;
          g.fillRect(0, r * h + rand() * h, s, 1);
        }
        g.fillStyle = `hsla(${hue}, ${sat}%, ${light - 32}%, 0.6)`;
        g.fillRect(0, r * h, s, 1.5);
        g.fillRect(joint, r * h, 1.5, h);
      }
    });
  }

  function tileTexture(sizeMeters, base, grout) {
    return canvasTexture(sizeMeters, (g, s) => {
      g.fillStyle = grout;
      g.fillRect(0, 0, s, s);
      const n = 2;
      const w = s / n;
      for (let i = 0; i < n; i++) {
        for (let j = 0; j < n; j++) {
          g.fillStyle = base;
          g.fillRect(i * w + 3, j * w + 3, w - 6, w - 6);
          g.fillStyle = `rgba(0, 0, 0, ${rand() * 0.05})`;
          g.fillRect(i * w + 3, j * w + 3, w - 6, w - 6);
        }
      }
    });
  }

  const mat = (color, roughness = 0.8, metalness = 0) =>
    new THREE.MeshStandardMaterial({ color, roughness, metalness });
  const mapped = (map, roughness) =>
    new THREE.MeshStandardMaterial({ map, roughness });

  const wallMat = mat(0xf1ece2, 0.95);
  const oakFloor = mapped(woodTexture(32, 42, 62), 0.65);
  const entryFloor = mapped(tileTexture(1.2, "#c9c3b8", "#a39d92"), 0.6);
  const kitchenFloor = mapped(tileTexture(1.2, "#ded8cc", "#b9b2a5"), 0.55);
  const bathFloor = mapped(tileTexture(0.6, "#a9c0c4", "#e3eaea"), 0.45);
  const storageFloor = mat(0xb5b0a6, 0.9);

  const oak = mat(0xc79a65, 0.6);
  const walnut = mat(0x7a5236, 0.6);
  const white = mat(0xf4f2ed, 0.55);
  const cream = mat(0xe6ddcd, 0.7);
  const dark = mat(0x35383b, 0.6);
  const steel = mat(0xb4b9bd, 0.35, 0.5);
  const linen = mat(0xfaf7f0, 0.95);
  const duvet = mat(0x7d98a8, 0.95);
  const fabric = mat(0x6f8578, 0.95);
  const cushion = mat(0x86a08f, 0.95);
  const stone = mat(0xdad7d1, 0.35);
  const sage = mat(0x93a48f, 0.65);
  const ceramic = mat(0xffffff, 0.2);
  const water = mat(0x9fd0dc, 0.1);
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0xcfe6ee,
    roughness: 0.05,
    transparent: true,
    opacity: 0.18,
    depthWrite: false,
  });

  // ---------- 기본 도형 ----------
  // 평면도 좌표(mm)의 다각형을 h0~h1 높이로 세운다. (x, y) -> (x, h, -y)
  function polygonShape(points) {
    return new THREE.Shape(
      points.map(([x, y]) => new THREE.Vector2(x * M, y * M))
    );
  }

  function prism(shape, h0, h1, material, parent) {
    const geo = new THREE.ExtrudeGeometry(shape, {
      depth: (h1 - h0) * M,
      bevelEnabled: false,
      curveSegments: 10,
    });
    geo.rotateX(-Math.PI / 2);
    geo.translate(0, h0 * M, 0);
    const mesh = new THREE.Mesh(geo, material);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  }

  function box(parent, x0, y0, x1, y1, h0, h1, material) {
    const mesh = new THREE.Mesh(
      new THREE.BoxGeometry((x1 - x0) * M, (h1 - h0) * M, (y1 - y0) * M),
      material
    );
    mesh.position.set(
      ((x0 + x1) / 2) * M,
      ((h0 + h1) / 2) * M,
      (-(y0 + y1) / 2) * M
    );
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  }

  // ---------- 벽 ----------
  const walls = new THREE.Group();
  walls.name = "walls";
  scene.add(walls);
  const panes = new THREE.Group();
  panes.name = "glass_panes";
  scene.add(panes);
  let paneCount = 0;

  // axis "x": a = x, b = y / axis "y": a = y, b = x
  function wall(axis, a0, a1, b0, b1, openings = []) {
    const put = (s, e, h0, h1) =>
      axis === "x"
        ? box(walls, s, b0, e, b1, h0, h1, wallMat)
        : box(walls, b0, s, b1, e, h0, h1, wallMat);

    let cursor = a0;
    const sorted = [...openings].sort((p, q) => p.from - q.from);
    for (const o of sorted) {
      put(cursor, o.from, 0, CEILING);
      if (o.type === "door") {
        put(o.from, o.to, DOOR_HEAD, CEILING);
      } else {
        put(o.from, o.to, 0, SILL);
        put(o.from, o.to, WINDOW_HEAD, CEILING);
        const c = (b0 + b1) / 2;
        const pane =
          axis === "x"
            ? box(panes, o.from, c - 8, o.to, c + 8, SILL, WINDOW_HEAD, glassMat)
            : box(panes, c - 8, o.from, c + 8, o.to, SILL, WINDOW_HEAD, glassMat);
        pane.name = `glass_${++paneCount}`;
        pane.castShadow = false;
        pane.receiveShadow = false;
      }
      cursor = o.to;
    }
    put(cursor, a1, 0, CEILING);
  }

  const door = (from, to) => ({ type: "door", from, to });
  const win = (from, to) => ({ type: "window", from, to });

  // 바깥벽 (두께 240)
  wall("x", 0, 8600, 0, 240, [door(5200, 6200)]);
  wall("y", 240, 2040, 8360, 8600);
  wall("x", 8600, 14200, 1800, 2040);
  wall("y", 2040, 7360, 13960, 14200, [win(2700, 3400)]);
  wall("x", 0, 14200, 7360, 7600, [win(5900, 8200), win(11400, 12900)]);
  wall("y", 240, 7360, 0, 240, [win(1500, 2800), win(5200, 6600)]);

  // 안벽 (두께 140). 끝은 맞닿은 벽 속으로 조금 묻는다.
  const T = INNER_T / 2;
  wall("x", 180, 14020, 4200 - T, 4200 + T, [
    door(1300, 2150),
    door(5900, 7000),
    door(10200, 11100),
    door(12500, 13300),
  ]);
  wall("y", 4200, 7420, 4700 - T, 4700 + T, [door(5300, 6200)]);
  wall("y", 1980, 4200, 8480 - T, 8480 + T, [door(2700, 3500)]);
  wall("y", 1980, 4200, 11600 - T, 11600 + T);

  // 비스듬한 안벽: 중심선 위 두 점과 잘라낼 y 범위
  const xOnLine = (p, q, y) =>
    p[0] + ((q[0] - p[0]) * (y - p[1])) / (q[1] - p[1]);

  function slantedWall(p, q, y0, y1) {
    const dx = q[0] - p[0];
    const dy = q[1] - p[1];
    const half = (T * Math.hypot(dx, dy)) / Math.abs(dy);
    const xa = xOnLine(p, q, y0);
    const xb = xOnLine(p, q, y1);
    prism(
      polygonShape([
        [xa - half, y0],
        [xa + half, y0],
        [xb + half, y1],
        [xb - half, y1],
      ]),
      0,
      CEILING,
      wallMat,
      walls
    );
  }

  const smallA = [3000, 120];
  const smallB = [3900, 4200];
  const kitchenA = [9700, 4200];
  const kitchenB = [8900, 7480];
  slantedWall(smallA, smallB, 180, 4200);
  slantedWall(kitchenA, kitchenB, 4200, 7420);

  // ---------- 바닥 (윗면 y = 0, 벽 중심선에서 나눔) ----------
  const floors = new THREE.Group();
  floors.name = "floor";
  scene.add(floors);
  const sx = xOnLine(smallA, smallB, 0);
  const kx = xOnLine(kitchenA, kitchenB, 7600);
  const floor = (points, material) => {
    const m = prism(polygonShape(points), -100, 0, material, floors);
    m.castShadow = false;
  };
  floor([[0, 4200], [4700, 4200], [4700, 7600], [0, 7600]], oakFloor);
  floor([[0, 0], [sx, 0], [3900, 4200], [0, 4200]], oakFloor);
  floor([[4700, 4200], [9700, 4200], [kx, 7600], [4700, 7600]], oakFloor);
  floor(
    [[sx, 0], [8600, 0], [8600, 1800], [8480, 1800], [8480, 4200], [3900, 4200]],
    entryFloor
  );
  floor([[9700, 4200], [14200, 4200], [14200, 7600], [kx, 7600]], kitchenFloor);
  floor([[8480, 1800], [11600, 1800], [11600, 4200], [8480, 4200]], storageFloor);
  floor([[11600, 1800], [14200, 1800], [14200, 4200], [11600, 4200]], bathFloor);

  // ---------- 천장 (아래에서만 보이는 면, 위에서는 안이 들여다보인다) ----------
  const ceilingGeo = new THREE.ShapeGeometry(
    polygonShape([
      [0, 0], [8600, 0], [8600, 1800], [14200, 1800], [14200, 7600], [0, 7600],
    ])
  );
  ceilingGeo.rotateX(-Math.PI / 2);
  const ceiling = new THREE.Mesh(
    ceilingGeo,
    new THREE.MeshStandardMaterial({
      color: 0xfaf8f3,
      roughness: 1,
      side: THREE.BackSide,
      shadowSide: THREE.DoubleSide,
    })
  );
  ceiling.name = "ceiling";
  ceiling.position.y = CEILING * M;
  ceiling.castShadow = true;
  scene.add(ceiling);

  // ---------- 가구 ----------
  // build(b, w, d): b(u0, v0, u1, v1, h0, h1, 재질), 왼쪽 아래 모서리 기준 mm
  function item(name, x0, y0, x1, y1, build) {
    const g = new THREE.Group();
    g.name = name;
    g.position.set(x0 * M, 0, -y0 * M);
    build((...args) => box(g, ...args), x1 - x0, y1 - y0, g);
    scene.add(g);
  }

  // 침대: 머리판은 왼쪽 벽
  item("item_bed", 240, 5200, 2240, 6800, (b, w, d) => {
    b(0, 0, 60, d, 0, 850, walnut);
    b(60, 0, w, d, 0, 300, walnut);
    b(70, 30, w - 30, d - 30, 300, 520, linen);
    b(750, 12, w - 12, d - 12, 330, 560, duvet);
    b(620, 14, 750, d - 14, 340, 555, linen);
    b(120, 110, 540, 730, 520, 630, white);
    b(120, 870, 540, d - 110, 520, 630, white);
  });

  // 옷장: 앞면은 아래쪽
  item("item_wardrobe", 2400, 6760, 4630, 7360, (b, w, d) => {
    b(0, 0, w, d, 0, 70, walnut);
    b(0, 35, w, d, 70, 2160, oak);
    b(0, 0, w, d, 2160, 2200, walnut);
    const n = 4;
    const p = w / n;
    for (let i = 0; i < n; i++) {
      b(i * p + 4, 14, (i + 1) * p - 4, 35, 76, 2154, cream);
      const hx = i % 2 === 0 ? (i + 1) * p - 45 : i * p + 30;
      b(hx, 2, hx + 15, 14, 950, 1250, dark);
    }
  });

  // 책상
  item("item_desk", 240, 240, 1640, 890, (b, w, d) => {
    b(0, 0, w, d, 710, 750, oak);
    b(20, 20, 70, 70, 0, 710, dark);
    b(20, d - 70, 70, d - 20, 0, 710, dark);
    b(w - 430, 20, w - 20, d - 40, 60, 710, white);
    b(w - 410, 40, w - 40, d - 60, 0, 60, dark);
    for (let i = 0; i < 3; i++) {
      const h = 75 + i * 212;
      b(w - 424, d - 40, w - 26, d - 24, h, h + 200, cream);
      b(w - 285, d - 24, w - 165, d - 12, h + 150, h + 165, dark);
    }
  });

  // 책장: 등은 위쪽 벽
  item("item_shelf", 2350, 3730, 3550, 4130, (b, w, d) => {
    const H = 1900;
    const t = 25;
    b(0, 0, t, d, 0, H, oak);
    b(w - t, 0, w, d, 0, H, oak);
    b(t, d - 15, w - t, d, 0, H, oak);
    b(t, 0, w - t, d - 15, 0, 60, oak);
    b(t, 0, w - t, d - 15, H - t, H, oak);
    const colors = [0x9c4a3c, 0x3f5f73, 0xd0a94f, 0x5f7a5a, 0xe3dccb, 0x54455c];
    const bookMats = colors.map((c) => mat(c, 0.85));
    const levels = [60, 425, 790, 1155, 1520];
    levels.forEach((h, i) => {
      if (i > 0) b(t, 0, w - t, d - 15, h - t, h, oak);
      let u = t + 15;
      const end = w - t - 80 - rand() * 420;
      while (u < end) {
        const bw = 24 + rand() * 28;
        const bh = 200 + rand() * 90;
        const depth = 170 + rand() * 60;
        b(u, d - 20 - depth, u + bw, d - 20, h, h + bh,
          bookMats[Math.floor(rand() * bookMats.length)]);
        u += bw + 2;
      }
    });
  });

  // 신발장: 등은 아래쪽 벽, 앞면은 위쪽
  item("item_shoes", 6960, 240, 8360, 640, (b, w, d) => {
    b(0, 0, w, d, 0, 60, walnut);
    b(0, 0, w, d - 25, 60, 965, white);
    b(0, 0, w, d, 965, 1000, walnut);
    const p = w / 3;
    for (let i = 0; i < 3; i++) {
      b(i * p + 4, d - 25, (i + 1) * p - 4, d - 8, 66, 940, cream);
      b(i * p + p / 2 - 60, d - 8, i * p + p / 2 + 60, d - 1, 870, 885, dark);
    }
  });

  // 선반
  item("item_rack", 8550, 2040, 10050, 2490, (b, w, d) => {
    const H = 1800;
    const p = 35;
    for (const u of [0, w - p]) {
      for (const v of [0, d - p]) b(u, v, u + p, v + p, 0, H, dark);
    }
    for (const h of [150, 680, 1210, 1740]) {
      b(4, 4, w - 4, d - 4, h, h + 30, steel);
    }
  });

  // 욕조: 둥근 안쪽을 판 입체
  item("item_bath", 11670, 2040, 13270, 2790, (b, w, d, g) => {
    const H = 560;
    const outer = polygonShape([[0, 0], [w, 0], [w, d], [0, d]]);
    const e = 75 * M;
    const r = 180 * M;
    const W = w * M;
    const D = d * M;
    const hole = new THREE.Path();
    hole.moveTo(e + r, e);
    hole.lineTo(W - e - r, e);
    hole.absarc(W - e - r, e + r, r, -Math.PI / 2, 0, false);
    hole.lineTo(W - e, D - e - r);
    hole.absarc(W - e - r, D - e - r, r, 0, Math.PI / 2, false);
    hole.lineTo(e + r, D - e);
    hole.absarc(e + r, D - e - r, r, Math.PI / 2, Math.PI, false);
    hole.lineTo(e, e + r);
    hole.absarc(e + r, e + r, r, Math.PI, Math.PI * 1.5, false);
    outer.holes.push(hole);
    prism(outer, 100, H, ceramic, g);
    b(0, 0, w, d, 0, 100, ceramic);
    b(60, 60, w - 60, d - 60, 100, 380, water);
  });

  // 소파: 등받이는 아래쪽, TV장이 있는 위쪽을 본다
  item("item_sofa", 5600, 5600, 7800, 6500, (b, w, d) => {
    b(0, 0, w, d, 60, 280, fabric);
    for (const u of [40, w - 100]) {
      for (const v of [40, d - 100]) b(u, v, u + 60, v + 60, 0, 60, walnut);
    }
    b(0, 0, w, 200, 280, 800, fabric);
    b(0, 200, 180, d, 280, 600, fabric);
    b(w - 180, 200, w, d, 280, 600, fabric);
    const p = (w - 360) / 3;
    for (let i = 0; i < 3; i++) {
      const u = 180 + i * p;
      b(u + 5, 200, u + p - 5, d - 10, 280, 440, cushion);
      b(u + 12, 200, u + p - 12, 350, 440, 760, cushion);
    }
  });

  // TV장: 앞면은 아래쪽
  item("item_tv", 4770, 6910, 5770, 7360, (b, w, d) => {
    b(20, 30, w - 20, d - 20, 0, 60, dark);
    b(0, 22, w, d, 60, 420, walnut);
    b(0, 0, w, d, 420, 450, oak);
    for (let i = 0; i < 2; i++) {
      const u = (i * w) / 2;
      b(u + 5, 6, u + w / 2 - 5, 22, 68, 400, oak);
    }
  });

  // 조리대: 앞면은 아래쪽, 창 앞에 개수대
  item("item_counter", 10900, 6740, 13960, 7360, (b, w, d) => {
    b(0, 60, w, d, 0, 90, dark);
    b(0, 25, w, d, 90, 720, white);
    const s0 = 900;
    const s1 = 1600;
    const v0 = 120;
    const v1 = 520;
    b(0, 25, s0, d, 720, 860, white);
    b(s1, 25, w, d, 720, 860, white);
    b(s0, 25, s1, v0, 720, 860, white);
    b(s0, v1, s1, d, 720, 860, white);
    b(s0, v0, s1, v1, 720, 735, steel);
    b(0, 0, s0, d, 860, 900, stone);
    b(s1, 0, w, d, 860, 900, stone);
    b(s0, 0, s1, v0, 860, 900, stone);
    b(s0, v1, s1, d, 860, 900, stone);
    b(2150, 90, 2750, 530, 900, 906, dark);
    const n = 5;
    const p = w / n;
    for (let i = 0; i < n; i++) {
      b(i * p + 4, 8, (i + 1) * p - 4, 25, 96, 850, sage);
      b(i * p + p / 2 - 80, 1, i * p + p / 2 + 80, 8, 790, 803, dark);
    }
  });

  // 냉장고: 등은 오른쪽 벽, 앞면은 왼쪽
  item("item_fridge", 13110, 5640, 13960, 6440, (b, w, d) => {
    b(50, 0, w, d, 0, 1800, steel);
    b(15, 3, 50, d - 3, 40, 640, white);
    b(15, 3, 50, d - 3, 652, 1795, white);
    b(0, 50, 15, 75, 400, 600, dark);
    b(0, 50, 15, 75, 720, 1150, dark);
  });

  // 식탁
  item("item_table", 10600, 5200, 12000, 6100, (b, w, d) => {
    b(0, 0, w, d, 700, 740, oak);
    b(70, 70, w - 70, d - 70, 630, 700, walnut);
    for (const u of [40, w - 110]) {
      for (const v of [40, d - 110]) b(u, v, u + 70, v + 70, 0, 700, walnut);
    }
  });

  // ---------- 빛 ----------
  scene.add(new THREE.HemisphereLight(0xffffff, 0xd8cfc2, 1.7));

  const sun = new THREE.DirectionalLight(0xfff0d8, 2.0);
  sun.position.set(-5, 9, 7);
  sun.target.position.set(7.1, 0, -3.8);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.camera.left = -11;
  sun.shadow.camera.right = 11;
  sun.shadow.camera.top = 11;
  sun.shadow.camera.bottom = -11;
  sun.shadow.camera.near = 0.5;
  sun.shadow.camera.far = 45;
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.02;
  scene.add(sun);
  scene.add(sun.target);

  const lamps = [
    [3200, 5700, 3.0], // 침실
    [1900, 2200, 3.0], // 작은방
    [6000, 2300, 3.4], // 현관
    [7300, 5300, 3.2], // 거실
    [12400, 5000, 3.0], // 부엌
    [10200, 3200, 2.2], // 창고
    [12800, 3300, 2.2], // 욕실
  ];
  for (const [x, y, power] of lamps) {
    const lamp = new THREE.PointLight(0xffe9cc, power, 6, 2);
    lamp.position.set(x * M, 1.5, -y * M);
    scene.add(lamp);
  }

  return scene;
}
