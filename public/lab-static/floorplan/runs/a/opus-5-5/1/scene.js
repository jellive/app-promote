export function createScene(THREE) {
  const scene = new THREE.Scene();

  // ---- 상수 (mm) ----
  const H = 2400;      // 천장 높이
  const DH = 2100;     // 문 머리
  const WS = 900;      // 창턱
  const WH = 2100;     // 창 머리

  const M = (c, o = {}) =>
    new THREE.MeshStandardMaterial({ color: c, roughness: 0.85, metalness: 0.0, ...o });

  const wallMat = M(0xf3efe8);
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0xa8d4ee, transparent: true, opacity: 0.3, roughness: 0.05, metalness: 0.1,
    depthWrite: false, side: THREE.DoubleSide,
  });

  // 평면 좌표(mm)의 직육면체 → 메시
  function box(name, x0, x1, y0, y1, h0, h1, mat) {
    const g = new THREE.BoxGeometry((x1 - x0) / 1000, (h1 - h0) / 1000, (y1 - y0) / 1000);
    const m = new THREE.Mesh(g, mat);
    m.position.set((x0 + x1) / 2000, (h0 + h1) / 2000, -(y0 + y1) / 2000);
    m.name = name;
    m.castShadow = true;
    m.receiveShadow = true;
    return m;
  }

  // ---- 바닥 ----
  const floorGroup = new THREE.Group();
  floorGroup.name = "floor";
  const floorMat = M(0xc9a27a, { roughness: 0.7 });
  {
    // 나뭇결 무늬
    const cv = document.createElement("canvas");
    cv.width = 256; cv.height = 256;
    const ctx = cv.getContext("2d");
    ctx.fillStyle = "#c9a27a";
    ctx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 8; i++) {
      ctx.fillStyle = i % 2 ? "#c29a71" : "#cfa984";
      ctx.fillRect(0, i * 32, 256, 30);
      ctx.fillStyle = "#a88360";
      ctx.fillRect(0, i * 32 + 30, 256, 2);
      ctx.fillRect(((i * 97) % 256), i * 32, 2, 32);
    }
    const tex = new THREE.CanvasTexture(cv);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(6, 6);
    tex.colorSpace = THREE.SRGBColorSpace;
    floorMat.map = tex;
    floorMat.color.set(0xffffff);
  }
  floorGroup.add(box("floor_a", 0, 11400, 0, 6500, -100, 0, floorMat));
  floorGroup.add(box("floor_b", 4200, 11400, 6500, 8800, -100, 0, floorMat));
  floorGroup.children.forEach((m) => { m.castShadow = false; });
  scene.add(floorGroup);

  // ---- 벽 ----
  const walls = new THREE.Group();
  walls.name = "walls";
  scene.add(walls);

  const door = (a, b) => ({ a, b, sill: 0, head: DH, glass: false });
  const win = (a, b) => ({ a, b, sill: WS, head: WH, glass: true });

  // 축에 나란한 벽: 평면 사각형 (x0..x1, y0..y1), 길이 방향 위의 개구부 목록
  function wall(name, x0, x1, y0, y1, ops = []) {
    const alongX = (x1 - x0) >= (y1 - y0);
    const s = alongX ? x0 : y0;
    const e = alongX ? x1 : y1;
    const seg = (a, b, h0, h1, tag, mat = wallMat, nm = name) => {
      if (b - a <= 0 || h1 - h0 <= 0) return;
      const m = alongX
        ? box(nm + tag, a, b, y0, y1, h0, h1, mat)
        : box(nm + tag, x0, x1, a, b, h0, h1, mat);
      walls.add(m);
      return m;
    };
    const list = ops.slice().sort((p, q) => p.a - q.a);
    let cur = s;
    list.forEach((o, i) => {
      seg(cur, o.a, 0, H, "_s" + i);
      seg(o.a, o.b, 0, o.sill, "_below" + i);
      seg(o.a, o.b, o.head, H, "_above" + i);
      if (o.glass) {
        // 벽 두께 가운데에 얇은 유리
        const t = 20;
        let g;
        if (alongX) {
          const c = (y0 + y1) / 2;
          g = box("glass_" + name + "_" + i, o.a, o.b, c - t / 2, c + t / 2, o.sill, o.head, glassMat);
        } else {
          const c = (x0 + x1) / 2;
          g = box("glass_" + name + "_" + i, c - t / 2, c + t / 2, o.a, o.b, o.sill, o.head, glassMat);
        }
        g.castShadow = false;
        walls.add(g);
      }
      cur = o.b;
    });
    seg(cur, e, 0, H, "_s" + list.length);
  }

  // 바깥벽 (두께 200)
  wall("wall_ext_bottom", 0, 11400, 0, 200, [door(5000, 6000)]);
  wall("wall_ext_right", 11200, 11400, 0, 8800, [win(900, 2000), win(5200, 6500)]);
  wall("wall_ext_top", 4200, 11400, 8600, 8800, [win(5200, 7200)]);
  wall("wall_ext_living_left", 4200, 4400, 6300, 8800, []);
  wall("wall_ext_bed_top", 0, 4400, 6300, 6500, [win(1500, 2600)]);
  wall("wall_ext_left", 0, 200, 0, 6500, [win(3900, 5300)]);

  // 안벽 (두께 120)
  wall("wall_int_h3000", 200, 11200, 2940, 3060, [door(5400, 6500), door(9300, 10150)]);
  wall("wall_int_bath_entry", 3240, 3360, 200, 2940, [door(1200, 2000)]);
  wall("wall_int_entry_kitchen", 7540, 7660, 200, 2940, [door(1500, 2400)]);
  wall("wall_int_bed_living", 4240, 4360, 3060, 6300, [door(4100, 5000)]);

  // 비스듬한 벽: 거실 / 서재, 중심선 (8000,3000) → (8900,8700)
  {
    const xAt = (y) => 8000 + (y - 3000) * 900 / 5700;
    const ya = 2965, yb = 8750;
    const xa = xAt(ya), xb = xAt(yb);
    const dx = xb - xa, dy = yb - ya;
    const L = Math.hypot(dx, dy);
    const g = new THREE.BoxGeometry(L / 1000, H / 1000, 120 / 1000);
    const m = new THREE.Mesh(g, wallMat);
    m.position.set((xa + xb) / 2000, H / 2000, -(ya + yb) / 2000);
    m.rotation.y = Math.atan2(dy, dx);
    m.name = "wall_int_slant";
    m.castShadow = true;
    m.receiveShadow = true;
    walls.add(m);
  }

  // ---- 가구 ----
  function item(name, parts) {
    const g = new THREE.Group();
    g.name = name;
    parts.forEach((p) => g.add(p));
    scene.add(g);
    return g;
  }

  const white = M(0xffffff, { roughness: 0.3 });
  const steel = M(0xd8dde2, { roughness: 0.35, metalness: 0.5 });
  const darkWood = M(0x6b4a33);
  const lightWood = M(0xb48a5e);
  const fabric = M(0x5b7a99, { roughness: 0.95 });
  const fabricLight = M(0xe9e4da, { roughness: 0.95 });
  const counterTop = M(0x3c3c3c, { roughness: 0.4 });
  const cabinet = M(0xe8e2d6);
  const blue = M(0x2c3e50, { roughness: 0.3 });

  // 욕조 x 200..1800, y 200..950
  item("item_bath", [
    box("bath_body", 200, 1800, 200, 950, 0, 500, white),
    box("bath_water", 280, 1720, 280, 870, 500, 520, M(0x9fd3ea, { roughness: 0.1 })),
    box("bath_rim_f", 200, 1800, 870, 950, 500, 560, white),
    box("bath_rim_b", 200, 1800, 200, 280, 500, 560, white),
    box("bath_rim_l", 200, 280, 280, 870, 500, 560, white),
    box("bath_rim_r", 1720, 1800, 280, 870, 500, 560, white),
  ]);

  // 세탁기 x 2540..3240, y 2240..2940
  {
    const drum = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.02, 32), blue);
    drum.rotation.x = Math.PI / 2;
    drum.position.set(2890 / 1000, 0.45, -(2240 + 10) / 1000);
    drum.name = "washer_door";
    item("item_washer", [box("washer_body", 2540, 3240, 2260, 2940, 0, 850, white), drum]);
  }

  // 신발장 x 3360..4660, y 2540..2940
  item("item_shoes", [
    box("shoes_body", 3360, 4660, 2540, 2940, 0, 1000, lightWood),
    box("shoes_split", 4005, 4015, 2535, 2545, 50, 950, darkWood),
  ]);

  // 조리대 x 8300..11200, y 200..800
  item("item_counter", [
    box("counter_cab", 8300, 11200, 200, 760, 0, 860, cabinet),
    box("counter_top", 8300, 11200, 200, 800, 860, 900, counterTop),
    box("counter_sink", 9200, 9800, 300, 700, 900, 905, steel),
  ]);

  // 냉장고 x 10400..11200, y 2200..2940
  item("item_fridge", [
    box("fridge_body", 10400, 11200, 2200, 2940, 0, 1800, steel),
    box("fridge_gap", 10400, 11200, 2195, 2205, 1150, 1165, M(0x555555)),
  ]);

  // 식탁 x 6000..7600, y 5000..5900
  {
    const p = [box("table_top", 6000, 7600, 5000, 5900, 710, 750, lightWood)];
    const legs = [[6040, 5040], [7500, 5040], [6040, 5800], [7500, 5800]];
    legs.forEach(([x, y], i) => p.push(box("table_leg" + i, x, x + 60, y, y + 60, 0, 710, darkWood)));
    item("item_table", p);
  }

  // 소파 x 4400..5250, y 6600..8400 (등받이는 벽 쪽)
  item("item_sofa", [
    box("sofa_base", 4400, 5250, 6600, 8400, 0, 420, fabric),
    box("sofa_back", 4400, 4600, 6600, 8400, 420, 800, fabric),
    box("sofa_arm_a", 4600, 5250, 6600, 6750, 420, 600, fabric),
    box("sofa_arm_b", 4600, 5250, 8250, 8400, 420, 600, fabric),
    box("sofa_cushion", 4600, 5200, 6750, 8250, 420, 480, M(0x6f8fae, { roughness: 0.95 })),
  ]);

  // 침대 x 200..2200, y 4400..5900 (머리판은 왼쪽 벽 쪽)
  item("item_bed", [
    box("bed_frame", 200, 2200, 4400, 5900, 0, 300, darkWood),
    box("bed_mattress", 280, 2180, 4420, 5880, 300, 500, fabricLight),
    box("bed_head", 200, 280, 4400, 5900, 300, 1000, darkWood),
    box("bed_pillow_a", 320, 700, 4500, 5100, 500, 600, white),
    box("bed_pillow_b", 320, 700, 5200, 5800, 500, 600, white),
    box("bed_blanket", 900, 2180, 4420, 5880, 500, 540, M(0x8fb3a0, { roughness: 0.95 })),
  ]);

  // 옷장 x 1800..3600, y 3060..3660
  item("item_wardrobe", [
    box("wardrobe_body", 1800, 3600, 3060, 3660, 0, 2100, lightWood),
    box("wardrobe_line", 2695, 2705, 3650, 3660, 50, 2050, darkWood),
  ]);

  // 책상 x 10450..11200, y 5100..6700
  {
    const p = [box("desk_top", 10450, 11200, 5100, 6700, 710, 750, lightWood)];
    const legs = [[10470, 5120], [11120, 5120], [10470, 6620], [11120, 6620]];
    legs.forEach(([x, y], i) => p.push(box("desk_leg" + i, x, x + 60, y, y + 60, 0, 710, darkWood)));
    item("item_desk", p);
  }

  // 책장 x 9400..10900, y 8200..8600
  {
    const p = [
      box("shelf_back", 9400, 10900, 8560, 8600, 0, 1800, darkWood),
      box("shelf_side_l", 9400, 9440, 8200, 8560, 0, 1800, darkWood),
      box("shelf_side_r", 10860, 10900, 8200, 8560, 0, 1800, darkWood),
    ];
    for (let i = 0; i < 5; i++) {
      const h = i * 440;
      p.push(box("shelf_board" + i, 9440, 10860, 8200, 8560, h, h + 30, darkWood));
    }
    const bookCols = [0xa83232, 0x2f6f8f, 0xd9a440, 0x4f7f4a, 0x6a4c93];
    for (let r = 0; r < 4; r++) {
      let x = 9460;
      let k = 0;
      while (x < 10780) {
        const w = 40 + ((r * 7 + k * 13) % 4) * 15;
        const ht = 260 + ((r * 5 + k * 11) % 4) * 30;
        const h0 = r * 440 + 30;
        p.push(box("book_" + r + "_" + k, x, Math.min(x + w, 10840), 8300, 8540, h0, h0 + ht,
          M(bookCols[(r + k) % bookCols.length])));
        x += w + 6;
        k++;
      }
    }
    item("item_shelf", p);
  }

  // ---- 빛 ----
  scene.add(new THREE.AmbientLight(0xffffff, 0.45));
  const hemi = new THREE.HemisphereLight(0xffffff, 0xd8c8b0, 0.6);
  hemi.position.set(5.7, 10, -4.4);
  scene.add(hemi);

  const sun = new THREE.DirectionalLight(0xfff4e0, 1.6);
  sun.position.set(2, 14, 6);
  sun.target.position.set(5.7, 0, -4.4);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  const sc = sun.shadow.camera;
  sc.left = -9; sc.right = 9; sc.top = 9; sc.bottom = -9; sc.near = 1; sc.far = 30;
  sun.shadow.bias = -0.0005;
  scene.add(sun);
  scene.add(sun.target);

  // 방마다 은은한 점광원
  const roomCenters = [
    [1650, 1500], [5450, 1500], [9450, 1500],   // 욕실, 현관, 부엌
    [2200, 4700], [6000, 6000], [9900, 6000],   // 침실, 거실, 서재
  ];
  roomCenters.forEach(([x, y]) => {
    const l = new THREE.PointLight(0xfff1dd, 0.6, 7, 2);
    l.position.set(x / 1000, 2.2, -y / 1000);
    scene.add(l);
  });

  return scene;
}
