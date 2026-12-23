export function createScene(THREE) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0xeef1f4);

  const H = 2.6;          // 천장 높이 (m)
  const DOOR_HEAD = 2.1;
  const SILL = 0.9;
  const WIN_HEAD = 2.1;

  // ---------- 재질 ----------
  const wallMat = new THREE.MeshStandardMaterial({ color: 0xf4f1ea, roughness: 0.9 });
  const innerWallMat = new THREE.MeshStandardMaterial({ color: 0xfaf8f3, roughness: 0.9 });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0xbfe3ff, transparent: true, opacity: 0.3, roughness: 0.05, metalness: 0.0,
    transmission: 0.0, side: THREE.DoubleSide, depthWrite: false,
  });

  // 바닥 무늬 (원목)
  function woodTexture() {
    const c = document.createElement("canvas");
    c.width = 256; c.height = 256;
    const g = c.getContext("2d");
    g.fillStyle = "#c9a27a";
    g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 8; i++) {
      const y = i * 32;
      g.fillStyle = i % 2 ? "#c29a71" : "#cfa983";
      g.fillRect(0, y, 256, 31);
      g.fillStyle = "#a9835d";
      g.fillRect(0, y + 31, 256, 1);
      const off = (i * 97) % 256;
      g.fillRect(off, y, 1, 32);
      for (let k = 0; k < 6; k++) {
        g.strokeStyle = "rgba(120,85,50,0.15)";
        g.beginPath();
        const yy = y + 4 + k * 4.5;
        g.moveTo(0, yy);
        g.bezierCurveTo(80, yy + 2, 170, yy - 2, 256, yy + 1);
        g.stroke();
      }
    }
    const t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }
  const floorTex = woodTexture();

  function std(color, rough = 0.7, metal = 0.0) {
    return new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal });
  }

  // ---------- 보조 함수 (평면 mm 좌표) ----------
  // 평면 사각형(x0..x1, y0..y1 mm), 높이 yb..yt (m) 상자
  function rectBox(x0, x1, y0, y1, yb, yt, mat, name) {
    const geo = new THREE.BoxGeometry((x1 - x0) / 1000, yt - yb, (y1 - y0) / 1000);
    const m = new THREE.Mesh(geo, mat);
    m.position.set((x0 + x1) / 2000, (yb + yt) / 2, -(y0 + y1) / 2000);
    m.castShadow = true;
    m.receiveShadow = true;
    if (name) m.name = name;
    return m;
  }

  // 벽: 중심선 A→B (mm), 두께 t (mm), 개구부 [{a, b, sill, head, glass}] (A에서 잰 거리 mm)
  let wallCount = 0;
  function wall(ax, ay, bx, by, t, ops = [], mat = wallMat) {
    const dx = bx - ax, dy = by - ay;
    const L = Math.hypot(dx, dy);
    const th = Math.atan2(dy, dx);
    const g = new THREE.Group();
    g.name = "wall_" + (wallCount++);
    g.position.set(ax / 1000, 0, -ay / 1000);
    g.rotation.y = th;
    const T = t / 1000;
    function piece(s0, s1, y0, y1) {
      if (s1 - s0 <= 0.5 || y1 - y0 <= 0.0005) return;
      const m = new THREE.Mesh(new THREE.BoxGeometry((s1 - s0) / 1000, y1 - y0, T), mat);
      m.position.set((s0 + s1) / 2000, (y0 + y1) / 2, 0);
      m.castShadow = true;
      m.receiveShadow = true;
      g.add(m);
    }
    const sorted = ops.slice().sort((p, q) => p.a - q.a);
    let cur = 0;
    for (const op of sorted) {
      piece(cur, op.a, 0, H);
      if (op.sill > 0) piece(op.a, op.b, 0, op.sill);
      piece(op.a, op.b, op.head, H);
      if (op.glass) {
        const gl = new THREE.Mesh(
          new THREE.BoxGeometry((op.b - op.a) / 1000, op.head - op.sill, 0.012),
          glassMat
        );
        gl.name = "glass_" + g.name + "_" + Math.round(op.a);
        gl.position.set((op.a + op.b) / 2000, (op.sill + op.head) / 2, 0);
        g.add(gl);
      }
      cur = op.b;
    }
    piece(cur, L, 0, H);
    scene.add(g);
    return g;
  }
  const door = (a, b) => ({ a, b, sill: 0, head: DOOR_HEAD, glass: false });
  const win = (a, b) => ({ a, b, sill: SILL, head: WIN_HEAD, glass: true });

  // ---------- 바닥 ----------
  const floorMat = new THREE.MeshStandardMaterial({ map: floorTex, roughness: 0.75 });
  floorTex.repeat.set(4, 4);
  const shape = new THREE.Shape();
  // 평면 (x, y) → 도형 (x, y); 나중에 -90° 회전으로 y → -z
  shape.moveTo(0, 0);
  shape.lineTo(8.6, 0);
  shape.lineTo(8.6, 1.8);
  shape.lineTo(14.2, 1.8);
  shape.lineTo(14.2, 7.6);
  shape.lineTo(0, 7.6);
  shape.lineTo(0, 0);
  const floorGeo = new THREE.ExtrudeGeometry(shape, { depth: 0.1, bevelEnabled: false });
  // 도형 평면 xy, 돌출 +z. x축으로 -90° 돌리면 (x, y, z) → (x, z, -y): 도형 y → 장면 -z, 돌출 → +y
  floorGeo.rotateX(-Math.PI / 2);
  floorGeo.translate(0, -0.1, 0); // 윗면 y = 0
  const floor = new THREE.Mesh(floorGeo, floorMat);
  floor.name = "floor";
  floor.receiveShadow = true;
  scene.add(floor);

  // ---------- 바깥벽 (240) ----------
  // 아래쪽 (왼쪽 부분) y=120, 현관문 x 5200..6200
  wall(0, 120, 8600, 120, 240, [door(5200, 6200)]);
  // 꺾인 부분의 세로벽 x=8480, y 0..2040
  wall(8480, 0, 8480, 2040, 240);
  // 오른쪽 부분의 아래 벽 y=1920, x 8360..14200
  wall(8360, 1920, 14200, 1920, 240);
  // 오른쪽 벽 x=14080, y 1800..7600, 창 y 2700..3400
  wall(14080, 1800, 14080, 7600, 240, [win(2700 - 1800, 3400 - 1800)]);
  // 위쪽 벽 y=7480, 창 x 5900..8200, 11400..12900
  wall(0, 7480, 14200, 7480, 240, [win(5900, 8200), win(11400, 12900)]);
  // 왼쪽 벽 x=120, 창 y 1500..2800, 5200..6600
  wall(120, 0, 120, 7600, 240, [win(1500, 2800), win(5200, 6600)]);

  // ---------- 안벽 (140) ----------
  // 가로 주벽 y=4200, x 120..14080
  wall(120, 4200, 14080, 4200, 140, [
    door(1300 - 120, 2150 - 120),
    door(5900 - 120, 7000 - 120),
    door(10200 - 120, 11100 - 120),
    door(12500 - 120, 13300 - 120),
  ], innerWallMat);
  // 침실 | 거실 x=4700, y 4200..7480, 문 y 5300..6200
  wall(4700, 4200, 4700, 7480, 140, [door(5300 - 4200, 6200 - 4200)], innerWallMat);
  // 거실 | 부엌 빗벽
  wall(9700, 4200, 8900, 7480, 140, [], innerWallMat);
  // 작은방 | 현관 빗벽
  wall(3000, 120, 3900, 4200, 140, [], innerWallMat);
  // 현관 | 창고 x=8480, y 1920..4200, 문 y 2700..3500
  wall(8480, 1920, 8480, 4200, 140, [door(2700 - 1920, 3500 - 1920)], innerWallMat);
  // 창고 | 욕실 x=11600
  wall(11600, 1920, 11600, 4200, 140, [], innerWallMat);

  // ---------- 가구 ----------
  function item(name) {
    const g = new THREE.Group();
    g.name = name;
    scene.add(g);
    return g;
  }

  // 침대 (240..2240, 5200..6800), 머리는 왼쪽 벽
  {
    const g = item("item_bed");
    g.add(rectBox(240, 2240, 5200, 6800, 0, 0.3, std(0x8a6a4c, 0.8)));
    g.add(rectBox(260, 2220, 5220, 6780, 0.3, 0.52, std(0xf3f3f0, 0.95)));
    g.add(rectBox(240, 330, 5200, 6800, 0.3, 0.9, std(0x7a5b40, 0.8)));       // 머리판
    g.add(rectBox(380, 780, 5300, 5950, 0.52, 0.64, std(0xffffff, 0.9)));    // 베개
    g.add(rectBox(380, 780, 6050, 6700, 0.52, 0.64, std(0xffffff, 0.9)));
    g.add(rectBox(1000, 2230, 5210, 6790, 0.52, 0.58, std(0x6d8fb3, 0.9)));  // 이불
  }
  // 옷장 (2400..4630, 6760..7360)
  {
    const g = item("item_wardrobe");
    g.add(rectBox(2400, 4630, 6760, 7360, 0, 2.2, std(0xdcc7a6, 0.6)));
    const hMat = std(0x555555, 0.3, 0.8);
    for (const x of [2930, 3500, 4070]) g.add(rectBox(x - 10, x + 10, 6760, 6780, 0.9, 1.3, hMat));
  }
  // TV장 (4770..5770, 6920..7360)
  {
    const g = item("item_tv");
    g.add(rectBox(4770, 5770, 6920, 7360, 0, 0.45, std(0x4a3a2e, 0.6)));
    g.add(rectBox(4870, 5670, 7100, 7160, 0.45, 1.05, std(0x111111, 0.3, 0.2)));
  }
  // 소파 (5600..7800, 5600..6500), 등받이는 위쪽
  {
    const g = item("item_sofa");
    const m = std(0x5f7a8c, 0.9);
    g.add(rectBox(5600, 7800, 5600, 6500, 0.0, 0.42, m));
    g.add(rectBox(5600, 7800, 6250, 6500, 0.42, 0.85, m));
    g.add(rectBox(5600, 5800, 5600, 6250, 0.42, 0.62, m));
    g.add(rectBox(7600, 7800, 5600, 6250, 0.42, 0.62, m));
    g.add(rectBox(5820, 6680, 5620, 6240, 0.42, 0.5, std(0x6f8b9c, 0.95)));
    g.add(rectBox(6720, 7580, 5620, 6240, 0.42, 0.5, std(0x6f8b9c, 0.95)));
  }
  // 조리대 (10900..13960, 6760..7360)
  {
    const g = item("item_counter");
    g.add(rectBox(10900, 13960, 6760, 7360, 0, 0.86, std(0xe9e4da, 0.6)));
    g.add(rectBox(10900, 13960, 6760, 7360, 0.86, 0.9, std(0x333333, 0.3)));
    g.add(rectBox(12000, 12600, 6900, 7250, 0.9, 0.91, std(0xaaaaaa, 0.2, 0.9)));
  }
  // 냉장고 (13100..13960, 5650..6450)
  {
    const g = item("item_fridge");
    g.add(rectBox(13100, 13960, 5650, 6450, 0, 1.85, std(0xd9dde0, 0.3, 0.4)));
    g.add(rectBox(13090, 13110, 5800, 5830, 0.9, 1.5, std(0x777777, 0.3, 0.8)));
  }
  // 식탁 (10600..12000, 5200..6100)
  {
    const g = item("item_table");
    const wood = std(0xa77c52, 0.6);
    g.add(rectBox(10600, 12000, 5200, 6100, 0.71, 0.75, wood));
    const l = 60;
    for (const [x, y] of [[10620, 5220], [11980 - l, 5220], [10620, 6080 - l], [11980 - l, 6080 - l]])
      g.add(rectBox(x, x + l, y, y + l, 0, 0.71, wood));
  }
  // 책장 (2350..3550, 3730..4130)
  {
    const g = item("item_shelf");
    const wood = std(0x9b7653, 0.7);
    g.add(rectBox(2350, 3550, 4080, 4130, 0, 1.8, wood));     // 뒷판
    g.add(rectBox(2350, 2390, 3730, 4080, 0, 1.8, wood));
    g.add(rectBox(3510, 3550, 3730, 4080, 0, 1.8, wood));
    for (const y of [0, 0.45, 0.9, 1.35, 1.76]) g.add(rectBox(2390, 3510, 3730, 4080, y, y + 0.04, wood));
    const cols = [0xb03a2e, 0x2e6fb0, 0x3a9a4a, 0xd4a017];
    for (let s = 0; s < 3; s++)
      for (let i = 0; i < 8; i++)
        g.add(rectBox(2420 + i * 130, 2520 + i * 130, 3800, 4060,
          0.04 + s * 0.45, 0.34 + s * 0.45, std(cols[(i + s) % 4], 0.8)));
  }
  // 책상 (240..1640, 240..880)
  {
    const g = item("item_desk");
    const wood = std(0xc8a57d, 0.6);
    g.add(rectBox(240, 1640, 240, 880, 0.72, 0.75, wood));
    g.add(rectBox(260, 310, 260, 860, 0, 0.72, wood));
    g.add(rectBox(1570, 1620, 260, 860, 0, 0.72, wood));
  }
  // 신발장 (6960..8360, 240..640)
  {
    const g = item("item_shoes");
    g.add(rectBox(6960, 8360, 240, 640, 0, 1.0, std(0xe6dccb, 0.6)));
    g.add(rectBox(7650, 7670, 240, 640, 0.05, 0.95, std(0xb8ab96, 0.6)));
  }
  // 선반 (8550..10050, 2040..2490)
  {
    const g = item("item_rack");
    const metal = std(0x9aa0a6, 0.4, 0.7);
    for (const [x, y] of [[8550, 2040], [10020, 2040], [8550, 2460], [10020, 2460]])
      g.add(rectBox(x, x + 30, y, y + 30, 0, 1.6, metal));
    for (const h of [0.15, 0.6, 1.05, 1.55]) g.add(rectBox(8550, 10050, 2040, 2490, h, h + 0.03, metal));
    g.add(rectBox(8700, 9100, 2100, 2420, 0.63, 0.93, std(0xc9a46b, 0.9)));
    g.add(rectBox(9300, 9800, 2100, 2420, 1.08, 1.33, std(0xb08a55, 0.9)));
  }
  // 욕조 (11670..13270, 2040..2790)
  {
    const g = item("item_bath");
    const white = std(0xfafafa, 0.25);
    g.add(rectBox(11670, 13270, 2040, 2790, 0, 0.1, white));
    g.add(rectBox(11670, 13270, 2040, 2120, 0.1, 0.55, white));
    g.add(rectBox(11670, 13270, 2710, 2790, 0.1, 0.55, white));
    g.add(rectBox(11670, 11750, 2120, 2710, 0.1, 0.55, white));
    g.add(rectBox(13190, 13270, 2120, 2710, 0.1, 0.55, white));
    const water = new THREE.MeshStandardMaterial({ color: 0x9fd3e8, roughness: 0.1, transparent: true, opacity: 0.7 });
    g.add(rectBox(11750, 13190, 2120, 2710, 0.1, 0.42, water));
  }

  // ---------- 빛 ----------
  scene.add(new THREE.AmbientLight(0xffffff, 0.45));
  const hemi = new THREE.HemisphereLight(0xffffff, 0xd8c8b0, 0.6);
  hemi.position.set(7.1, 10, -3.8);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xfff4e0, 1.6);
  sun.position.set(3, 14, 4);
  sun.target.position.set(7.1, 0, -3.8);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  const sc = sun.shadow.camera;
  sc.left = -10; sc.right = 10; sc.top = 10; sc.bottom = -10; sc.near = 1; sc.far = 40;
  scene.add(sun);
  scene.add(sun.target);
  const fill = new THREE.DirectionalLight(0xdde8ff, 0.5);
  fill.position.set(16, 8, -10);
  scene.add(fill);

  return scene;
}
