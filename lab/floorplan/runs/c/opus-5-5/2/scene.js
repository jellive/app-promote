export function createScene(THREE) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0xeef1f5);

  // ---------- 상수 (mm) ----------
  const H = 2400;      // 천장
  const DOOR_H = 2100; // 문 머리
  const SILL = 900;    // 창턱
  const WIN_H = 2100;  // 창 머리
  const OUT = 180;     // 바깥벽
  const IN = 100;      // 안벽

  // ---------- 재질 ----------
  const wallMat = new THREE.MeshStandardMaterial({ color: 0xf4f1ea, roughness: 0.9 });
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0x9fd3ff, transparent: true, opacity: 0.3, roughness: 0.05, metalness: 0.1,
    side: THREE.DoubleSide, depthWrite: false
  });
  const mat = (c, r = 0.7, m = 0.0) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m });

  // ---------- 빛 ----------
  scene.add(new THREE.HemisphereLight(0xffffff, 0xb8a888, 1.2));
  scene.add(new THREE.AmbientLight(0xffffff, 0.35));
  const sun = new THREE.DirectionalLight(0xffffff, 1.6);
  sun.position.set(2, 14, 4);
  sun.target.position.set(5.3, 0, -4.9);
  scene.add(sun);
  scene.add(sun.target);

  // ---------- 바닥 ----------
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
  const floorDepth = 0.1;
  const floorGeo = new THREE.ExtrudeGeometry(shape, { depth: floorDepth, bevelEnabled: false });
  floorGeo.rotateX(-Math.PI / 2);     // (x, y, z) -> (x, z, -y)
  floorGeo.translate(0, -floorDepth, 0); // 윗면 = 0
  const floor = new THREE.Mesh(floorGeo, mat(0xc9a77c, 0.8));
  floor.name = "floor";
  scene.add(floor);

  // ---------- 벽 ----------
  let wallCount = 0;
  // a -> b 중심선, 두께 t, openings: {s, e, type:'door'|'window'} (a로부터 거리 mm)
  function wall(ax, ay, bx, by, t, openings = []) {
    const dx = bx - ax, dy = by - ay;
    const L = Math.hypot(dx, dy);
    const ux = dx / L, uy = dy / L;
    const rot = Math.atan2(dy, dx);
    const id = wallCount++;

    const piece = (u0, u1, h0, h1, material, name) => {
      if (u1 - u0 < 1 || h1 - h0 < 1) return;
      const thick = material === glassMat ? 0.01 : t / 1000;
      const g = new THREE.BoxGeometry((u1 - u0) / 1000, (h1 - h0) / 1000, thick);
      const m = new THREE.Mesh(g, material);
      const uc = (u0 + u1) / 2;
      m.position.set((ax + ux * uc) / 1000, (h0 + h1) / 2000, -(ay + uy * uc) / 1000);
      m.rotation.y = rot;
      m.name = name;
      scene.add(m);
    };

    const ops = openings.slice().sort((p, q) => p.s - q.s);
    let cur = 0;
    ops.forEach((o, k) => {
      piece(cur, o.s, 0, H, wallMat, `wall_${id}_${k}a`);
      if (o.type === "door") {
        piece(o.s, o.e, DOOR_H, H, wallMat, `wall_${id}_${k}_doorhead`);
      } else {
        piece(o.s, o.e, 0, SILL, wallMat, `wall_${id}_${k}_sill`);
        piece(o.s, o.e, WIN_H, H, wallMat, `wall_${id}_${k}_winhead`);
        piece(o.s, o.e, SILL, WIN_H, glassMat, `glass_${id}_${k}`);
      }
      cur = o.e;
    });
    piece(cur, L, 0, H, wallMat, `wall_${id}_end`);
  }
  const D = (s, e) => ({ s, e, type: "door" });
  const W = (s, e) => ({ s, e, type: "window" });

  // 바깥벽 (180)
  wall(0, 90, 10600, 90, OUT, [D(4900, 5900)]);                        // 아래 (현관문)
  wall(10510, 0, 10510, 9800, OUT, [W(1300, 2000), W(6000, 7800)]);    // 오른쪽
  wall(6100, 9710, 10600, 9710, OUT);                                  // 침실 위
  wall(6190, 7020, 6190, 9800, OUT);                                   // 침실 왼쪽
  wall(3420, 7110, 6280, 7110, OUT, [W(4100 - 3420, 5600 - 3420)]);    // 거실 위
  wall(3510, 7020, 3510, 9000, OUT);                                   // 서재 오른쪽
  wall(0, 8910, 3600, 8910, OUT);                                      // 서재 위
  wall(90, 0, 90, 9000, OUT, [W(1000, 2400), W(7000, 8200)]);          // 왼쪽

  // 안벽 (100)
  wall(90, 3400, 10510, 3400, IN, [
    D(5000 - 90, 6100 - 90),   // 거실-현관
    D(7150 - 90, 7950 - 90),   // 침실
    D(9100 - 90, 9850 - 90)    // 욕실
  ]);
  wall(4100, 90, 4100, 3400, IN, [D(1400 - 90, 2300 - 90)]);           // 부엌-현관
  wall(3500, 3400, 3500, 7110, IN, [D(4200 - 3400, 5100 - 3400)]);     // 작업실-거실
  wall(90, 6000, 3500, 6000, IN, [D(1900 - 90, 2700 - 90)]);           // 서재-작업실
  wall(6190, 7110, 7000, 3400, IN);                                    // 거실-침실 빗벽
  wall(7000, 90, 8200, 3400, IN);                                      // 현관-욕실 빗벽

  // ---------- 가구 ----------
  // 그림 좌표(mm) 상자 → 장면 상자
  function box(group, x0, x1, y0, y1, h0, h1, material) {
    const g = new THREE.BoxGeometry((x1 - x0) / 1000, (h1 - h0) / 1000, (y1 - y0) / 1000);
    const m = new THREE.Mesh(g, material);
    m.position.set((x0 + x1) / 2000, (h0 + h1) / 2000, -(y0 + y1) / 2000);
    group.add(m);
    return m;
  }
  function furniture(name, build) {
    const g = new THREE.Group();
    g.name = name;
    build(g);
    scene.add(g);
  }
  function legs(g, x0, x1, y0, y1, h, s, material) {
    box(g, x0, x0 + s, y0, y0 + s, 0, h, material);
    box(g, x1 - s, x1, y0, y0 + s, 0, h, material);
    box(g, x0, x0 + s, y1 - s, y1, 0, h, material);
    box(g, x1 - s, x1, y1 - s, y1, 0, h, material);
  }

  const wood = mat(0x9b6b43, 0.6);
  const lightWood = mat(0xd2b48c, 0.6);
  const white = mat(0xf5f5f5, 0.4);
  const grey = mat(0x7a7f87, 0.6);
  const dark = mat(0x3b3b3b, 0.5);

  // 조리대 180–2780 × 180–780
  furniture("item_counter", g => {
    box(g, 180, 2780, 180, 760, 0, 860, mat(0xe8e2d6, 0.6));
    box(g, 180, 2780, 180, 780, 860, 900, mat(0x5a5a5a, 0.3));
    box(g, 1700, 2200, 300, 650, 880, 901, mat(0xb0b5ba, 0.2, 0.8));
  });

  // 식탁 1300–2700 × 1700–2550
  furniture("item_table", g => {
    box(g, 1300, 2700, 1700, 2550, 720, 750, wood);
    legs(g, 1340, 2660, 1740, 2510, 720, 60, wood);
  });

  // 냉장고 180–930 × 2550–3350
  furniture("item_fridge", g => {
    box(g, 180, 930, 2570, 3350, 0, 1850, mat(0xdfe3e6, 0.3, 0.3));
    box(g, 180, 930, 2550, 2570, 0, 1100, mat(0xcfd4d8, 0.3, 0.3));
    box(g, 180, 930, 2550, 2570, 1120, 1850, mat(0xcfd4d8, 0.3, 0.3));
  });

  // 신발장 4150–4950 × 2950–3350
  furniture("item_shoes", g => {
    box(g, 4150, 4950, 2970, 3350, 0, 1000, lightWood);
    box(g, 4160, 4545, 2950, 2970, 50, 980, wood);
    box(g, 4555, 4940, 2950, 2970, 50, 980, wood);
  });

  // 욕조 8820–10420 × 180–930
  furniture("item_bath", g => {
    box(g, 8820, 10420, 180, 930, 0, 150, white);
    box(g, 8820, 10420, 180, 260, 150, 550, white);
    box(g, 8820, 10420, 850, 930, 150, 550, white);
    box(g, 8820, 8900, 260, 850, 150, 550, white);
    box(g, 10340, 10420, 260, 850, 150, 550, white);
    box(g, 8900, 10340, 260, 850, 150, 450, mat(0x8ccbe8, 0.1));
  });

  // 소파 4400–6100 × 5300–6150
  furniture("item_sofa", g => {
    const fabric = mat(0x5a7184, 0.9);
    box(g, 4400, 6100, 5300, 6150, 0, 420, fabric);
    box(g, 4400, 6100, 5950, 6150, 420, 820, fabric);
    box(g, 4400, 4580, 5300, 5950, 420, 620, fabric);
    box(g, 5920, 6100, 5300, 5950, 420, 620, fabric);
    box(g, 4600, 5240, 5320, 5930, 420, 500, mat(0x6d879c, 0.9));
    box(g, 5260, 5900, 5320, 5930, 420, 500, mat(0x6d879c, 0.9));
  });

  // 작업대 180–1780 × 3450–4150
  furniture("item_bench", g => {
    box(g, 180, 1780, 3450, 4150, 850, 900, lightWood);
    legs(g, 200, 1760, 3470, 4130, 850, 70, grey);
    box(g, 200, 1760, 3470, 4130, 200, 230, lightWood);
  });

  // 책상 180–1680 × 8170–8820
  furniture("item_desk", g => {
    box(g, 180, 1680, 8170, 8820, 720, 750, wood);
    legs(g, 200, 1660, 8190, 8800, 720, 50, dark);
  });

  // 책장 1920–3420 × 8420–8820
  furniture("item_shelf", g => {
    box(g, 1920, 3420, 8800, 8820, 0, 2000, wood);   // 뒷판
    box(g, 1920, 1950, 8420, 8800, 0, 2000, wood);
    box(g, 3390, 3420, 8420, 8800, 0, 2000, wood);
    for (let i = 0; i < 6; i++) {
      const h = i * 394;
      box(g, 1950, 3390, 8420, 8800, h, h + 25, wood);
    }
    const bookCols = [0xa33b3b, 0x3b5ea3, 0x3ba35a, 0xd4a23a, 0x6b4a8c];
    for (let r = 0; r < 4; r++) {
      let x = 1980;
      let k = r;
      while (x < 3300) {
        const w = 40 + ((k * 37) % 40);
        const bh = 220 + ((k * 53) % 100);
        if (x + w > 3370) break;
        box(g, x, x + w, 8460, 8780, r * 394 + 25, r * 394 + 25 + bh, mat(bookCols[k % 5], 0.8));
        x += w + 6;
        k++;
      }
    }
  });

  // 침대 8420–10420 × 6800–8500 (머리 쪽 = 오른쪽 벽)
  furniture("item_bed", g => {
    box(g, 8420, 10420, 6800, 8500, 0, 350, wood);
    box(g, 10320, 10420, 6800, 8500, 350, 1000, wood);
    box(g, 8450, 10320, 6830, 8470, 350, 550, mat(0xfafafa, 0.9));
    box(g, 8450, 9500, 6830, 8470, 550, 600, mat(0x8fa8c8, 0.9));
    box(g, 9850, 10280, 6900, 7600, 550, 680, white);
    box(g, 9850, 10280, 7700, 8400, 550, 680, white);
  });

  // 옷장 6280–8080 × 9020–9620
  furniture("item_wardrobe", g => {
    box(g, 6280, 8080, 9040, 9620, 0, 2100, lightWood);
    box(g, 6290, 7175, 9020, 9040, 20, 2080, mat(0xc8a678, 0.6));
    box(g, 7185, 8070, 9020, 9040, 20, 2080, mat(0xc8a678, 0.6));
  });

  return scene;
}
