export function createScene(THREE) {
  const scene = new THREE.Scene();

  // ---------- 상수 (mm 단위 평면, m 단위 높이) ----------
  const H = 2.5;        // 천장 높이
  const DOOR_H = 2.1;   // 문 머리
  const SILL = 0.9;     // 창턱
  const WIN_H = 2.1;    // 창 머리
  const OUT = 220;      // 바깥벽 두께
  const IN = 130;       // 안벽 두께
  const hIn = IN / 2;

  // ---------- 재질 ----------
  const wallMat = new THREE.MeshStandardMaterial({ color: 0xf3efe8, roughness: 0.92 });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0xbfe0f2, transparent: true, opacity: 0.28, roughness: 0.05,
    metalness: 0.0, depthWrite: false, side: THREE.DoubleSide
  });
  const woodMat = new THREE.MeshStandardMaterial({ color: 0xb5835a, roughness: 0.7 });
  const darkWoodMat = new THREE.MeshStandardMaterial({ color: 0x6b4a32, roughness: 0.7 });
  const whiteMat = new THREE.MeshStandardMaterial({ color: 0xf7f7f5, roughness: 0.5 });
  const greyMat = new THREE.MeshStandardMaterial({ color: 0x8a8f96, roughness: 0.6 });
  const metalMat = new THREE.MeshStandardMaterial({ color: 0xc9ccd1, roughness: 0.3, metalness: 0.8 });
  const blackMat = new THREE.MeshStandardMaterial({ color: 0x1d1f22, roughness: 0.4 });
  const fabricMat = new THREE.MeshStandardMaterial({ color: 0x55708f, roughness: 0.95 });
  const fabricLight = new THREE.MeshStandardMaterial({ color: 0xe9e4da, roughness: 0.95 });
  const blanketMat = new THREE.MeshStandardMaterial({ color: 0x9fb7a0, roughness: 0.95 });
  const stoneMat = new THREE.MeshStandardMaterial({ color: 0xdedbd5, roughness: 0.35 });

  // 바닥 나무 무늬
  function makeFloorTexture() {
    const c = document.createElement("canvas");
    c.width = 256; c.height = 256;
    const g = c.getContext("2d");
    const plankH = 256 / 5;
    for (let i = 0; i < 5; i++) {
      const base = 170 + ((i * 37) % 30);
      g.fillStyle = `rgb(${base + 20},${base - 25},${base - 75})`;
      g.fillRect(0, i * plankH, 256, plankH);
      for (let k = 0; k < 14; k++) {
        g.strokeStyle = `rgba(90,55,25,${0.06 + 0.05 * ((k * 7 + i) % 3)})`;
        g.beginPath();
        const yy = i * plankH + 4 + ((k * 13 + i * 5) % (plankH - 8));
        g.moveTo(0, yy);
        g.bezierCurveTo(80, yy + 3, 170, yy - 3, 256, yy + 1);
        g.stroke();
      }
      g.fillStyle = "rgba(60,35,15,0.55)";
      g.fillRect(0, i * plankH, 256, 1.5);
      const off = (i * 97) % 256;
      g.fillRect(off, i * plankH, 1.5, plankH);
    }
    const t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }
  const floorMat = new THREE.MeshStandardMaterial({ map: makeFloorTexture(), roughness: 0.75 });

  // ---------- 도우미 ----------
  // 평면 직사각형 (x0..x1, y0..y1 mm), 높이 h0..h1 m
  function box(x0, x1, y0, y1, h0, h1, mat, name) {
    const w = (x1 - x0) / 1000, d = (y1 - y0) / 1000, h = h1 - h0;
    if (w <= 1e-6 || d <= 1e-6 || h <= 1e-6) return null;
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set((x0 + x1) / 2000, (h0 + h1) / 2, -(y0 + y1) / 2000);
    if (name) m.name = name;
    m.castShadow = true;
    m.receiveShadow = true;
    return m;
  }

  // 평면 다각형(mm)을 h0..h1 m 로 세운 입체
  function prism(pts, h0, h1, mat, name) {
    const shape = new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x / 1000, y / 1000)));
    const geo = new THREE.ExtrudeGeometry(shape, { depth: h1 - h0, bevelEnabled: false });
    geo.rotateX(-Math.PI / 2);   // (x, y, z) -> (x, z, -y)
    geo.translate(0, h0, 0);
    const m = new THREE.Mesh(geo, mat);
    if (name) m.name = name;
    m.castShadow = true;
    m.receiveShadow = true;
    return m;
  }

  // 축에 나란한 벽. axis 'x' 면 x 방향(a0..a1)으로 달리고 y 는 c0..c1.
  // openings: [s, e, bottom, top, isWindow]
  let glassCount = 0;
  function wall(name, axis, a0, a1, c0, c1, openings = []) {
    const g = new THREE.Group();
    g.name = name;
    const seg = (s, e, h0, h1, mat = wallMat, nm) => {
      const m = axis === "x" ? box(s, e, c0, c1, h0, h1, mat, nm) : box(c0, c1, s, e, h0, h1, mat, nm);
      if (m) g.add(m);
      return m;
    };
    const ops = openings.slice().sort((p, q) => p[0] - q[0]);
    let cur = a0;
    for (const [s, e, b, t, isWin] of ops) {
      seg(cur, s, 0, H);
      if (b > 0) seg(s, e, 0, b);
      if (t < H) seg(s, e, t, H);
      if (isWin) {
        const mid = (c0 + c1) / 2;
        const gm = axis === "x"
          ? box(s, e, mid - 5, mid + 5, b, t, glassMat, "glass_" + name + "_" + glassCount++)
          : box(mid - 5, mid + 5, s, e, b, t, glassMat, "glass_" + name + "_" + glassCount++);
        if (gm) { gm.castShadow = false; g.add(gm); }
      }
      cur = e;
    }
    seg(cur, a1, 0, H);
    scene.add(g);
    return g;
  }
  const door = (s, e) => [s, e, 0, DOOR_H, false];
  const win = (s, e) => [s, e, SILL, WIN_H, true];

  // ---------- 바닥 ----------
  const footprint = [
    [0, 0], [12800, 0], [12800, 6100], [9700, 6100],
    [9700, 9600], [3400, 9600], [3400, 8200], [0, 8200]
  ];
  const floor = prism(footprint, -0.1, 0, floorMat, "floor");
  floor.castShadow = false;
  scene.add(floor);

  // ---------- 바깥벽 (두께 220, 치수는 바깥면 기준) ----------
  wall("wall_south", "x", 0, 12800, 0, OUT, [door(5500, 6500)]);
  wall("wall_east_low", "y", OUT, 6100 - OUT, 12800 - OUT, 12800, [win(1200, 2500)]);
  wall("wall_study_north", "x", 9700 - OUT, 12800, 6100 - OUT, 6100, [win(11200, 12200)]);
  wall("wall_living_east", "y", 6100, 9600 - OUT, 9700 - OUT, 9700);
  wall("wall_north", "x", 3400, 9700, 9600 - OUT, 9600, [win(6600, 8900)]);
  wall("wall_notch_west", "y", 8200 - OUT, 9600 - OUT, 3400, 3400 + OUT);
  wall("wall_bed_north", "x", 0, 3400 + OUT, 8200 - OUT, 8200);
  wall("wall_west", "y", OUT, 8200 - OUT, 0, OUT, [win(1300, 2600), win(6500, 7600)]);

  // ---------- 안벽 (두께 130, 치수는 중심선 기준) ----------
  // 가로 벽 y = 3700
  wall("wall_mid_h", "x", OUT, 12800 - OUT, 3700 - hIn, 3700 + hIn,
    [door(5700, 6800), door(9150, 10050)]);
  // 작은방 | 현관  x = 3900
  wall("wall_x3900", "y", OUT, 3700 - hIn, 3900 - hIn, 3900 + hIn, [door(1460, 2260)]);
  // 작업실·침실 | 거실  x = 4900
  wall("wall_x4900", "y", 3700 + hIn, 9600 - OUT, 4900 - hIn, 4900 + hIn,
    [door(4300, 5100), door(7300, 8200)]);
  // 거실 | 서재  x = 10600
  wall("wall_x10600", "y", 3700 + hIn, 6100 - OUT, 10600 - hIn, 10600 + hIn, [door(4600, 5450)]);

  // 비스듬한 벽 1: 현관 | 부엌, 중심선 (7900,110) -> (8800,3700)
  {
    const P0 = [7900, OUT / 2], P1 = [8800, 3700];
    const dx = P1[0] - P0[0], dy = P1[1] - P0[1];
    const L = Math.hypot(dx, dy);
    const hw = hIn * L / dy;               // 가로 방향 반두께
    const xAt = (y) => P0[0] + (y - P0[1]) * dx / dy;
    const ya = OUT, yb = 3700 - hIn;       // 맞닿은 벽 면에서 자름
    const pts = [
      [xAt(ya) - hw, ya], [xAt(ya) + hw, ya],
      [xAt(yb) + hw, yb], [xAt(yb) - hw, yb]
    ];
    const g = new THREE.Group();
    g.name = "wall_slant_entry";
    g.add(prism(pts, 0, H, wallMat));
    scene.add(g);
  }
  // 비스듬한 벽 2: 침실 | 작업실, 중심선 (110,5200) -> (4900,6400)
  {
    const P0 = [OUT / 2, 5200], P1 = [4900, 6400];
    const dx = P1[0] - P0[0], dy = P1[1] - P0[1];
    const L = Math.hypot(dx, dy);
    const hw = hIn * L / dx;               // 세로 방향 반두께
    const yAt = (x) => P0[1] + (x - P0[0]) * dy / dx;
    const xa = OUT, xb = 4900 - hIn;
    const pts = [
      [xa, yAt(xa) - hw], [xb, yAt(xb) - hw],
      [xb, yAt(xb) + hw], [xa, yAt(xa) + hw]
    ];
    const g = new THREE.Group();
    g.name = "wall_slant_bedroom";
    g.add(prism(pts, 0, H, wallMat));
    scene.add(g);
  }

  // ---------- 가구 ----------
  function group(name) {
    const g = new THREE.Group();
    g.name = name;
    scene.add(g);
    return g;
  }
  const add = (g, m) => { if (m) g.add(m); return m; };

  // 다리 넷 달린 탁자
  function tableLike(g, x0, x1, y0, y1, topH, topT, legW, topMat, legMat) {
    add(g, box(x0, x1, y0, y1, topH - topT, topH, topMat));
    const lx = [x0 + 30, x1 - 30 - legW], ly = [y0 + 30, y1 - 30 - legW];
    for (const a of lx) for (const b of ly)
      add(g, box(a, a + legW, b, b + legW, 0, topH - topT, legMat));
  }

  // 책상 1500×650 (2100..3600, 220..870)
  {
    const g = group("item_desk");
    tableLike(g, 2100, 3600, 220, 870, 0.75, 0.035, 45, woodMat, darkWoodMat);
    add(g, box(3150, 3550, 260, 800, 0.15, 0.715, whiteMat)); // 서랍장
    add(g, box(2500, 3000, 260, 300, 0.75, 1.05, blackMat)); // 모니터
    add(g, box(2700, 2800, 300, 380, 0.75, 0.8, greyMat));
  }

  // 작은 침대 2000×950 (220..2220, 2685..3635)
  {
    const g = group("item_daybed");
    add(g, box(220, 2220, 2685, 3635, 0, 0.3, darkWoodMat));
    add(g, box(250, 2190, 2700, 3530, 0.3, 0.45, fabricLight));
    add(g, box(220, 2220, 3535, 3635, 0.3, 0.75, darkWoodMat)); // 등판
    add(g, box(300, 800, 3350, 3530, 0.45, 0.6, fabricMat));     // 쿠션
    add(g, box(1100, 2150, 2710, 3520, 0.45, 0.48, blanketMat));
  }

  // 신발장 1000×400 (3965..4965, 220..620)
  {
    const g = group("item_shoes");
    add(g, box(3965, 4965, 240, 620, 0, 1.0, whiteMat));
    add(g, box(3965, 4965, 220, 240, 0.08, 0.98, woodMat)); // 문짝 면
    add(g, box(4460, 4470, 220, 240, 0.08, 0.98, darkWoodMat));
  }

  // 조리대 2880×620 (9700..12580, 220..840)
  {
    const g = group("item_counter");
    add(g, box(9700, 12580, 220, 820, 0, 0.86, whiteMat));
    add(g, box(9700, 12580, 820, 840, 0.1, 0.86, woodMat)); // 문짝 면
    add(g, box(9700, 12580, 220, 840, 0.86, 0.9, stoneMat)); // 상판
    add(g, box(10200, 10800, 320, 740, 0.9, 0.905, metalMat)); // 개수대
    add(g, box(11500, 12100, 320, 740, 0.9, 0.905, blackMat)); // 쿡탑
  }

  // 냉장고 800×850 (11780..12580, 2785..3635)
  {
    const g = group("item_fridge");
    add(g, box(11780, 12580, 2805, 3635, 0, 1.85, metalMat));
    add(g, box(11790, 12570, 2795, 2805, 1.2, 1.205, greyMat)); // 문 경계
    add(g, box(11820, 11850, 2785, 2805, 0.6, 1.1, blackMat));  // 손잡이
    add(g, box(11820, 11850, 2785, 2805, 1.3, 1.7, blackMat));
  }

  // 식탁 1500×900 (9500..11000, 1500..2400)
  {
    const g = group("item_table");
    tableLike(g, 9500, 11000, 1500, 2400, 0.75, 0.04, 60, woodMat, darkWoodMat);
  }

  // 소파 2400×950 (5600..8000, 5900..6850) — TV 쪽(북)을 봄
  {
    const g = group("item_sofa");
    add(g, box(5600, 8000, 5900, 6850, 0, 0.42, fabricMat));          // 받침
    add(g, box(5600, 8000, 5900, 6120, 0.42, 0.85, fabricMat));       // 등받이
    add(g, box(5600, 5800, 6120, 6850, 0.42, 0.62, fabricMat));       // 팔걸이
    add(g, box(7800, 8000, 6120, 6850, 0.42, 0.62, fabricMat));
    add(g, box(5810, 6790, 6130, 6830, 0.42, 0.5, fabricLight));      // 방석
    add(g, box(6810, 7790, 6130, 6830, 0.42, 0.5, fabricLight));
  }

  // TV장 1500×450 (4965..6465, 8930..9380)
  {
    const g = group("item_tv");
    add(g, box(4965, 6465, 8930, 9380, 0.05, 0.5, darkWoodMat));
    add(g, box(5015, 6415, 8980, 9330, 0, 0.05, blackMat));
    add(g, box(5615, 5815, 9100, 9250, 0.5, 0.55, greyMat));         // 받침
    add(g, box(5165, 6265, 9160, 9200, 0.55, 1.2, blackMat));        // 화면
  }

  // 책장 1500×400 (11080..12580, 3765..4165)
  {
    const g = group("item_shelf");
    const x0 = 11080, x1 = 12580, y0 = 3765, y1 = 4165, h = 1.8, t = 20;
    add(g, box(x0, x0 + t, y0, y1, 0, h, woodMat));
    add(g, box(x1 - t, x1, y0, y1, 0, h, woodMat));
    add(g, box(x0 + t, x1 - t, y0, y0 + 15, 0, h, darkWoodMat)); // 뒤판(벽 쪽)
    for (let i = 0; i < 5; i++) {
      const hh = i * (h - 0.02) / 4;
      add(g, box(x0 + t, x1 - t, y0, y1, hh, hh + 0.02, woodMat));
    }
    const bookColors = [0x9b3d3d, 0x3d5f9b, 0xd1a33a, 0x4f8a5b, 0x7a5a9b];
    for (let i = 0; i < 4; i++) {
      const hh = i * (h - 0.02) / 4 + 0.02;
      let x = x0 + 60;
      let k = i;
      while (x < x1 - 300) {
        const w = 30 + ((k * 17) % 25);
        const bh = 0.22 + ((k * 7) % 5) * 0.02;
        add(g, box(x, x + w, y0 + 40, y0 + 260, hh, hh + bh,
          new THREE.MeshStandardMaterial({ color: bookColors[k % 5], roughness: 0.8 })));
        x += w + 4;
        k++;
      }
    }
  }

  // 작업대 1700×700 (220..1920, 3765..4465)
  {
    const g = group("item_bench");
    tableLike(g, 220, 1920, 3765, 4465, 0.9, 0.05, 60, woodMat, greyMat);
    add(g, box(260, 1880, 3805, 4425, 0.2, 0.23, woodMat)); // 아래 선반
  }

  // 침대 1500×1900 (1000..2500, 6080..7980) — 머리는 북쪽 벽
  {
    const g = group("item_bed");
    add(g, box(1000, 2500, 6080, 7980, 0, 0.3, darkWoodMat));
    add(g, box(1030, 2470, 6100, 7880, 0.3, 0.52, fabricLight));
    add(g, box(1000, 2500, 7900, 7980, 0.3, 1.0, darkWoodMat));   // 머리판
    add(g, box(1100, 1700, 7500, 7860, 0.52, 0.64, whiteMat));    // 베개
    add(g, box(1800, 2400, 7500, 7860, 0.52, 0.64, whiteMat));
    add(g, box(1020, 2480, 6090, 7300, 0.52, 0.56, blanketMat));  // 이불
  }

  // 옷장 900×600 (3620..4520, 8780..9380)
  {
    const g = group("item_wardrobe");
    add(g, box(3620, 4520, 8800, 9380, 0, 2.1, whiteMat));
    add(g, box(4065, 4075, 8790, 8800, 0.05, 2.05, greyMat));     // 문 틈
    add(g, box(4020, 4040, 8780, 8800, 0.9, 1.3, metalMat));      // 손잡이
    add(g, box(4100, 4120, 8780, 8800, 0.9, 1.3, metalMat));
  }

  // ---------- 빛 ----------
  scene.add(new THREE.HemisphereLight(0xffffff, 0xb09a80, 0.9));
  scene.add(new THREE.AmbientLight(0xffffff, 0.25));

  const sun = new THREE.DirectionalLight(0xfff3e0, 1.6);
  sun.position.set(2, 14, 6);
  sun.target.position.set(6.4, 0, -4.8);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  const sc = sun.shadow.camera;
  sc.left = -10; sc.right = 10; sc.top = 10; sc.bottom = -10; sc.near = 1; sc.far = 40;
  sun.shadow.bias = -0.0005;
  scene.add(sun);
  scene.add(sun.target);

  // 방마다 은은한 점광원 (x, y mm)
  const roomLights = [
    [2000, 1900],  // 작은방
    [6000, 1800],  // 현관
    [10600, 2000], // 부엌
    [2400, 4400],  // 작업실
    [2200, 7000],  // 침실
    [7200, 7400],  // 거실
    [7200, 4800],  // 거실 아래쪽
    [11700, 5000]  // 서재
  ];
  for (const [x, y] of roomLights) {
    const p = new THREE.PointLight(0xffe8c8, 2.2, 7, 1.6);
    p.position.set(x / 1000, 2.3, -y / 1000);
    scene.add(p);
  }

  return scene;
}
