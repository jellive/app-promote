export function createScene(THREE) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0xeef1f4);

  const S = 0.001;          // mm -> m
  const H = 2400;           // 천장 높이
  const DOOR_TOP = 2100;
  const SILL = 900, WIN_TOP = 2100;

  // ---------- 재질 ----------
  const wallMat = new THREE.MeshStandardMaterial({ color: 0xf4f1ea, roughness: 0.9 });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0xaad4ee, transparent: true, opacity: 0.28, roughness: 0.05, metalness: 0.0
  });

  let floorMat;
  try {
    const c = document.createElement("canvas");
    c.width = 256; c.height = 256;
    const g = c.getContext("2d");
    g.fillStyle = "#c89f6e"; g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 8; i++) {
      g.fillStyle = i % 2 ? "#bf9463" : "#d0a878";
      g.fillRect(0, i * 32, 256, 31);
      g.fillStyle = "rgba(90,60,30,0.35)";
      g.fillRect(0, i * 32 + 31, 256, 1);
      g.fillRect(((i * 97) % 256), i * 32, 1, 32);
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(6, 6);
    tex.colorSpace = THREE.SRGBColorSpace;
    floorMat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.8 });
  } catch (e) {
    floorMat = new THREE.MeshStandardMaterial({ color: 0xc89f6e, roughness: 0.8 });
  }

  const mat = (color, rough = 0.7, metal = 0) =>
    new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal });

  // ---------- 헬퍼: 평면 좌표(mm) 상자 ----------
  function addBox(parent, x1, y1, x2, y2, h0, h1, material, name) {
    const w = Math.abs(x2 - x1) * S, d = Math.abs(y2 - y1) * S, h = (h1 - h0) * S;
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
    m.position.set(((x1 + x2) / 2) * S, ((h0 + h1) / 2) * S, -((y1 + y2) / 2) * S);
    m.castShadow = true; m.receiveShadow = true;
    if (name) m.name = name;
    parent.add(m);
    return m;
  }

  // ---------- 헬퍼: 벽 (중심선 a→b, 두께 t, 개구부는 a로부터의 거리) ----------
  const walls = new THREE.Group();
  walls.name = "walls";
  scene.add(walls);
  let wallCount = 0, glassCount = 0;

  const D = (s, e) => ({ s, e, bottom: 0, top: DOOR_TOP, glass: false });
  const W = (s, e) => ({ s, e, bottom: SILL, top: WIN_TOP, glass: true });

  function wall(ax, ay, bx, by, t, openings = []) {
    const dx = bx - ax, dy = by - ay;
    const L = Math.hypot(dx, dy);
    const ux = dx / L, uy = dy / L;
    const angle = Math.atan2(dy, dx);

    function seg(s, e, h0, h1, material, isGlass) {
      if (e - s <= 0 || h1 - h0 <= 0) return;
      const len = e - s, mid = (s + e) / 2;
      const cx = ax + ux * mid, cy = ay + uy * mid;
      const depth = isGlass ? 12 : t;
      const m = new THREE.Mesh(new THREE.BoxGeometry(len * S, (h1 - h0) * S, depth * S), material);
      m.position.set(cx * S, ((h0 + h1) / 2) * S, -cy * S);
      m.rotation.y = angle;
      if (isGlass) {
        m.name = "glass_" + (glassCount++);
      } else {
        m.name = "wall_" + (wallCount++);
        m.castShadow = true; m.receiveShadow = true;
      }
      walls.add(m);
    }

    const ops = openings.slice().sort((p, q) => p.s - q.s);
    let cur = 0;
    for (const op of ops) {
      if (op.s > cur) seg(cur, op.s, 0, H, wallMat, false);
      if (op.bottom > 0) seg(op.s, op.e, 0, op.bottom, wallMat, false);
      if (op.top < H) seg(op.s, op.e, op.top, H, wallMat, false);
      if (op.glass) seg(op.s, op.e, op.bottom, op.top, glassMat, true);
      cur = Math.max(cur, op.e);
    }
    if (cur < L) seg(cur, L, 0, H, wallMat, false);
  }

  // ---------- 바깥벽 (두께 200, 중심선 기준) ----------
  const TO = 200, TI = 120;
  // 아래 벽 (현관문 5000–6000)
  wall(0, 100, 11400, 100, TO, [D(5000, 6000)]);
  // 오른쪽 벽 (부엌 창 900–2000, 서재 창 5200–6500)
  wall(11300, 0, 11300, 8800, TO, [W(900, 2000), W(5200, 6500)]);
  // 위 벽 (거실 창 5200–7200), x 4200..11400
  wall(4200, 8700, 11400, 8700, TO, [W(5200 - 4200, 7200 - 4200)]);
  // 거실 왼쪽 벽 x=4300, y 6300..8800
  wall(4300, 6300, 4300, 8800, TO, []);
  // 침실 위 벽 y=6400, x 0..4400 (창 1500–2600)
  wall(0, 6400, 4400, 6400, TO, [W(1500, 2600)]);
  // 왼쪽 벽 x=100, y 0..6500 (침실 창 3900–5300)
  wall(100, 0, 100, 6500, TO, [W(3900, 5300)]);

  // ---------- 안벽 (두께 120) ----------
  // 가로 안벽 y=3000 (거실 문 5400–6500, 서재 문 9300–10200)
  wall(0, 3000, 11400, 3000, TI, [D(5400, 6500), D(9300, 10200)]);
  // 욕실 | 현관  x=3300 (문 1200–2000)
  wall(3300, 0, 3300, 3000, TI, [D(1200, 2000)]);
  // 현관 | 부엌  x=7600 (문 1500–2400)
  wall(7600, 0, 7600, 3000, TI, [D(1500, 2400)]);
  // 침실 | 거실  x=4300, y 3000..6400 (문 4100–5000)
  wall(4300, 3000, 4300, 6400, TI, [D(4100 - 3000, 5000 - 3000)]);
  // 거실 | 서재 비스듬한 벽
  wall(8000, 3000, 8900, 8700, TI, []);

  // ---------- 바닥 ----------
  const floor = new THREE.Group();
  floor.name = "floor";
  addBox(floor, 0, 0, 11400, 6500, -100, 0, floorMat, "floor_main");
  addBox(floor, 4200, 6500, 11400, 8800, -100, 0, floorMat, "floor_upper");
  floor.traverse(o => { if (o.isMesh) { o.castShadow = false; o.receiveShadow = true; } });
  scene.add(floor);

  // ---------- 가구 ----------
  function item(name) {
    const g = new THREE.Group();
    g.name = name;
    scene.add(g);
    return g;
  }

  // 욕조 (200,200)-(1800,950)
  {
    const g = item("item_bath");
    addBox(g, 200, 200, 1800, 950, 0, 550, mat(0xffffff, 0.3));
    addBox(g, 300, 300, 1700, 850, 550, 556, mat(0x8ec9e6, 0.1));
  }
  // 세탁기 (2540,2240)-(3240,2940)
  {
    const g = item("item_washer");
    addBox(g, 2540, 2240, 3240, 2940, 0, 850, mat(0xf2f2f2, 0.4));
    addBox(g, 2560, 2800, 3220, 2920, 850, 870, mat(0x666a70, 0.5));
  }
  // 신발장 (3360,2540)-(4660,2940)
  {
    const g = item("item_shoes");
    addBox(g, 3360, 2540, 4660, 2940, 0, 1000, mat(0xd9c3a0, 0.7));
    addBox(g, 3360, 2540, 4660, 2940, 1000, 1030, mat(0x8a6a48, 0.6));
  }
  // 조리대 (8300,200)-(11200,800)
  {
    const g = item("item_counter");
    addBox(g, 8300, 200, 11200, 800, 0, 860, mat(0xe8e4dc, 0.6));
    addBox(g, 8300, 200, 11200, 800, 860, 900, mat(0x3c3c40, 0.3));
    addBox(g, 9300, 300, 9900, 700, 900, 905, mat(0xb8bcc2, 0.2, 0.8));
  }
  // 냉장고 (10400,2190)-(11200,2940)
  {
    const g = item("item_fridge");
    addBox(g, 10400, 2190, 11200, 2940, 0, 1800, mat(0xcfd4da, 0.3, 0.4));
  }
  // 식탁 (6000,5000)-(7600,5900)
  {
    const g = item("item_table");
    const wood = mat(0x8b5a2b, 0.6);
    addBox(g, 6000, 5000, 7600, 5900, 720, 760, wood);
    const L = 60;
    addBox(g, 6050, 5050, 6050 + L, 5050 + L, 0, 720, wood);
    addBox(g, 7550 - L, 5050, 7550, 5050 + L, 0, 720, wood);
    addBox(g, 6050, 5850 - L, 6050 + L, 5850, 0, 720, wood);
    addBox(g, 7550 - L, 5850 - L, 7550, 5850, 0, 720, wood);
  }
  // 소파 (4400,6600)-(5250,8400)
  {
    const g = item("item_sofa");
    const fab = mat(0x4f6d8a, 0.95);
    const cush = mat(0x6a88a6, 0.95);
    addBox(g, 4400, 6600, 5250, 8400, 0, 400, fab);
    addBox(g, 4400, 6600, 4620, 8400, 400, 800, fab);
    addBox(g, 4620, 6600, 5250, 6780, 400, 600, fab);
    addBox(g, 4620, 8220, 5250, 8400, 400, 600, fab);
    addBox(g, 4630, 6790, 5230, 7490, 400, 470, cush);
    addBox(g, 4630, 7510, 5230, 8210, 400, 470, cush);
  }
  // 침대 (200,4400)-(2200,5900)
  {
    const g = item("item_bed");
    addBox(g, 200, 4400, 2200, 5900, 0, 300, mat(0x7a5634, 0.7));
    addBox(g, 200, 4400, 300, 5900, 300, 950, mat(0x6b4a2c, 0.7));
    addBox(g, 300, 4420, 2180, 5880, 300, 520, mat(0xfafafa, 0.9));
    addBox(g, 380, 4520, 750, 5080, 520, 620, mat(0xffffff, 0.9));
    addBox(g, 380, 5220, 750, 5780, 520, 620, mat(0xffffff, 0.9));
    addBox(g, 1000, 4410, 2190, 5890, 520, 550, mat(0xc0d8e8, 0.95));
  }
  // 옷장 (1800,3060)-(3600,3660)
  {
    const g = item("item_wardrobe");
    addBox(g, 1800, 3060, 3600, 3660, 0, 2000, mat(0xe3d5bd, 0.6));
    addBox(g, 2690, 3060, 2710, 3660, 0, 2000, mat(0xb8a588, 0.6));
  }
  // 책상 (10450,5100)-(11200,6700)
  {
    const g = item("item_desk");
    const wood = mat(0xa0784e, 0.6);
    addBox(g, 10450, 5100, 11200, 6700, 720, 750, wood);
    addBox(g, 10470, 5120, 10520, 5170, 0, 720, wood);
    addBox(g, 11130, 5120, 11180, 5170, 0, 720, wood);
    addBox(g, 10470, 6630, 10520, 6680, 0, 720, wood);
    addBox(g, 11130, 6630, 11180, 6680, 0, 720, wood);
  }
  // 책장 (9400,8200)-(10900,8600)
  {
    const g = item("item_shelf");
    const wood = mat(0x6e4b2a, 0.7);
    addBox(g, 9400, 8580, 10900, 8600, 0, 1800, wood);   // 뒤판
    addBox(g, 9400, 8200, 9430, 8580, 0, 1800, wood);    // 옆판
    addBox(g, 10870, 8200, 10900, 8580, 0, 1800, wood);
    for (let i = 0; i <= 5; i++) {
      const h = i * 354;
      addBox(g, 9430, 8200, 10870, 8580, h, Math.min(h + 30, 1800), wood);
    }
    const bookCols = [0xb03a2e, 0x2e6cb0, 0x3a8f4a, 0xd4a017, 0x7d3c98];
    for (let r = 0; r < 4; r++) {
      let x = 9450;
      let k = r;
      while (x < 10800) {
        const w = 40 + ((k * 37) % 40);
        addBox(g, x, 8300, Math.min(x + w, 10850), 8570, r * 354 + 30, r * 354 + 30 + 220 + ((k * 13) % 80),
          mat(bookCols[k % bookCols.length], 0.8));
        x += w + 6; k++;
      }
    }
  }

  // ---------- 빛 ----------
  scene.add(new THREE.HemisphereLight(0xffffff, 0x9a8a70, 0.9));
  const sun = new THREE.DirectionalLight(0xfff3e0, 1.6);
  sun.position.set(14, 18, 6);
  sun.target.position.set(5.7, 0, -4.4);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.camera.left = -10; sun.shadow.camera.right = 10;
  sun.shadow.camera.top = 10; sun.shadow.camera.bottom = -10;
  sun.shadow.camera.near = 1; sun.shadow.camera.far = 50;
  scene.add(sun);
  scene.add(sun.target);

  const roomLights = [
    [1.7, -1.5], [5.4, -1.5], [9.5, -1.5],   // 욕실, 현관, 부엌
    [2.2, -4.7], [6.2, -6.0], [10.0, -6.0]   // 침실, 거실, 서재
  ];
  for (const [x, z] of roomLights) {
    const p = new THREE.PointLight(0xfff0d8, 3.0, 7, 2);
    p.position.set(x, 2.2, z);
    scene.add(p);
  }

  return scene;
}
