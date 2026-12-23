export function createScene(THREE) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0xe8edf2);

  // ---------- 재질 ----------
  const wallMat = new THREE.MeshStandardMaterial({ color: 0xf4f1ea, roughness: 0.9 });
  const innerWallMat = new THREE.MeshStandardMaterial({ color: 0xefe9df, roughness: 0.9 });

  let floorMat;
  if (typeof document !== "undefined") {
    const cv = document.createElement("canvas");
    cv.width = 256; cv.height = 256;
    const g = cv.getContext("2d");
    g.fillStyle = "#c79a6b"; g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 8; i++) {
      g.fillStyle = i % 2 ? "#be9062" : "#cfa676";
      g.fillRect(0, i * 32, 256, 31);
      g.fillStyle = "#a87d52";
      g.fillRect(0, i * 32 + 31, 256, 1);
      g.fillRect(((i * 97) % 256), i * 32, 1, 32);
    }
    const tex = new THREE.CanvasTexture(cv);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(6, 6);
    tex.colorSpace = THREE.SRGBColorSpace;
    floorMat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.7 });
  } else {
    floorMat = new THREE.MeshStandardMaterial({ color: 0xc79a6b, roughness: 0.7 });
  }

  const glassMat = new THREE.MeshStandardMaterial({
    color: 0x9fd3ff, transparent: true, opacity: 0.3, roughness: 0.05, metalness: 0.1, depthWrite: false
  });
  const woodDark = new THREE.MeshStandardMaterial({ color: 0x6b4a2f, roughness: 0.6 });
  const woodLight = new THREE.MeshStandardMaterial({ color: 0xb48a5a, roughness: 0.6 });
  const white = new THREE.MeshStandardMaterial({ color: 0xfafafa, roughness: 0.8 });
  const fabricBlue = new THREE.MeshStandardMaterial({ color: 0x5a7fa8, roughness: 0.95 });
  const fabricGray = new THREE.MeshStandardMaterial({ color: 0x7d7f86, roughness: 0.95 });
  const fabricDark = new THREE.MeshStandardMaterial({ color: 0x5e6066, roughness: 0.95 });
  const cabinetMat = new THREE.MeshStandardMaterial({ color: 0xd9cbb5, roughness: 0.7 });

  // ---------- 도우미: 평면 mm 좌표 → 상자 ----------
  // x1..x2, y1..y2 : 평면 mm,  h0..h1 : 높이 mm
  function box(name, x1, x2, y1, y2, h0, h1, mat) {
    const w = (x2 - x1) / 1000, d = (y2 - y1) / 1000, h = (h1 - h0) / 1000;
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set((x1 + x2) / 2000, (h0 + h1) / 2000, -(y1 + y2) / 2000);
    m.name = name;
    m.castShadow = true;
    m.receiveShadow = true;
    return m;
  }

  const H = 2400;      // 천장
  const DOOR = 2100;   // 문 머리
  const SILL = 900;    // 창턱
  const WHEAD = 2100;  // 창 머리

  const walls = new THREE.Group();
  walls.name = "walls";
  scene.add(walls);
  let wi = 0;
  const wall = (x1, x2, y1, y2, h0 = 0, h1 = H, mat = wallMat) =>
    walls.add(box("wall_" + (wi++), x1, x2, y1, y2, h0, h1, mat));
  const doorLintel = (x1, x2, y1, y2, mat = wallMat) => wall(x1, x2, y1, y2, DOOR, H, mat);
  const windowWall = (x1, x2, y1, y2, glassName) => {
    wall(x1, x2, y1, y2, 0, SILL);
    wall(x1, x2, y1, y2, WHEAD, H);
    // 유리: 벽 두께 가운데에 얇게
    const horizontal = (x2 - x1) > (y2 - y1);
    let g;
    if (horizontal) {
      const yc = (y1 + y2) / 2;
      g = box(glassName, x1, x2, yc - 6, yc + 6, SILL, WHEAD, glassMat);
    } else {
      const xc = (x1 + x2) / 2;
      g = box(glassName, xc - 6, xc + 6, y1, y2, SILL, WHEAD, glassMat);
    }
    g.castShadow = false;
    scene.add(g);
  };

  // ---------- 바깥벽 (두께 200) ----------
  // 아래벽 y 0..200, 현관문 x 4300..5300
  wall(0, 4300, 0, 200);
  doorLintel(4300, 5300, 0, 200);
  wall(5300, 9000, 0, 200);

  // 오른벽 x 8800..9000, y 0..4800
  wall(8800, 9000, 200, 4800);

  // 꺾인 부분 가로벽 y 4600..4800, x 5000..9000
  wall(5000, 8800, 4600, 4800);

  // 꺾인 부분 세로벽 x 5000..5200, y 4600..7400
  wall(5000, 5200, 4800, 7400);

  // 위벽 y 7200..7400, x 0..5200, 창 x 3000..4600
  wall(0, 3000, 7200, 7400);
  windowWall(3000, 4600, 7200, 7400, "glass_top");
  wall(4600, 5000, 7200, 7400);

  // 왼벽 x 0..200, y 0..7400, 창 y 4800..6300
  wall(0, 200, 0, 4800);
  windowWall(0, 200, 4800, 6300, "glass_left");
  wall(0, 200, 6300, 7200);

  // ---------- 안벽 (두께 120) ----------
  // 가로 안벽: 중심선 y=2300 → y 2240..2360
  const y1 = 2240, y2 = 2360;
  wall(200, 1500, y1, y2, 0, H, innerWallMat);
  doorLintel(1500, 2400, y1, y2, innerWallMat);   // 침실 문 1500..2400
  wall(2400, 5600, y1, y2, 0, H, innerWallMat);
  doorLintel(5600, 6600, y1, y2, innerWallMat);   // 거실 문 5600..6600
  wall(6600, 8800, y1, y2, 0, H, innerWallMat);

  // 비스듬한 안벽: 중심선 (2300, 7300) → (3800, 2300)
  {
    const ax = 2.3, az = -7.3, bx = 3.8, bz = -2.3;
    const dx = bx - ax, dz = bz - az;
    const len = Math.hypot(dx, dz);
    const m = new THREE.Mesh(new THREE.BoxGeometry(len, H / 1000, 0.12), innerWallMat);
    m.position.set((ax + bx) / 2, H / 2000, (az + bz) / 2);
    m.rotation.y = Math.atan2(-dz, dx);
    m.name = "wall_diagonal";
    m.castShadow = true;
    m.receiveShadow = true;
    walls.add(m);
  }

  // ---------- 바닥 (L자) ----------
  const floor = new THREE.Group();
  floor.name = "floor";
  const f1 = box("floor_main", 0, 9000, 0, 4800, -100, 0, floorMat);
  const f2 = box("floor_top", 0, 5000, 4800, 7400, -100, 0, floorMat);
  f1.castShadow = f2.castShadow = false;
  floor.add(f1, f2);
  scene.add(floor);

  // ---------- 가구 ----------
  // 침대 2000×1500 : x 200..2200, y 5200..6700
  {
    const g = new THREE.Group();
    g.name = "item_bed";
    g.add(box("bed_frame", 200, 2200, 5200, 6700, 0, 300, woodDark));
    g.add(box("bed_headboard", 200, 300, 5200, 6700, 300, 1000, woodDark));
    g.add(box("bed_mattress", 300, 2180, 5220, 6680, 300, 520, white));
    g.add(box("bed_blanket", 900, 2190, 5210, 6690, 300, 560, fabricBlue));
    g.add(box("bed_pillow1", 360, 760, 5320, 5900, 520, 640, white));
    g.add(box("bed_pillow2", 360, 760, 6000, 6580, 520, 640, white));
    scene.add(g);
  }

  // 옷장 1200×600 : x 200..1400, y 2360..2960
  {
    const g = new THREE.Group();
    g.name = "item_wardrobe";
    g.add(box("wardrobe_body", 200, 1400, 2360, 2960, 0, 2000, cabinetMat));
    g.add(box("wardrobe_line", 795, 805, 2950, 2960, 50, 1950, woodDark));
    scene.add(g);
  }

  // 식탁 1200×800 : x 3300..4500, y 5600..6400
  {
    const g = new THREE.Group();
    g.name = "item_table";
    g.add(box("table_top", 3300, 4500, 5600, 6400, 710, 750, woodLight));
    const L = 50;
    g.add(box("table_leg1", 3340, 3340 + L, 5640, 5640 + L, 0, 710, woodDark));
    g.add(box("table_leg2", 4460 - L, 4460, 5640, 5640 + L, 0, 710, woodDark));
    g.add(box("table_leg3", 3340, 3340 + L, 6360 - L, 6360, 0, 710, woodDark));
    g.add(box("table_leg4", 4460 - L, 4460, 6360 - L, 6360, 0, 710, woodDark));
    scene.add(g);
  }

  // 소파 900×1700 : x 7900..8800, y 2700..4400 (등받이는 오른벽 쪽)
  {
    const g = new THREE.Group();
    g.name = "item_sofa";
    g.add(box("sofa_base", 7900, 8800, 2700, 4400, 0, 250, fabricDark));
    g.add(box("sofa_seat", 7900, 8600, 2900, 4200, 250, 450, fabricGray));
    g.add(box("sofa_back", 8600, 8800, 2900, 4200, 250, 850, fabricGray));
    g.add(box("sofa_arm1", 7900, 8800, 2700, 2900, 250, 650, fabricDark));
    g.add(box("sofa_arm2", 7900, 8800, 4200, 4400, 250, 650, fabricDark));
    scene.add(g);
  }

  // 신발장 1400×450 : x 2200..3600, y 200..650
  {
    const g = new THREE.Group();
    g.name = "item_shoes";
    g.add(box("shoes_body", 2200, 3600, 200, 650, 0, 1000, cabinetMat));
    g.add(box("shoes_top", 2200, 3600, 200, 650, 1000, 1030, woodLight));
    g.add(box("shoes_line", 2895, 2905, 640, 650, 50, 950, woodDark));
    scene.add(g);
  }

  // ---------- 빛 ----------
  const hemi = new THREE.HemisphereLight(0xffffff, 0xb0a090, 1.2);
  hemi.position.set(4.5, 10, -3.7);
  scene.add(hemi);

  const amb = new THREE.AmbientLight(0xffffff, 0.35);
  scene.add(amb);

  const sun = new THREE.DirectionalLight(0xfff3e0, 1.6);
  sun.position.set(-4, 12, 4);
  sun.target.position.set(4.5, 0, -3.7);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.camera.left = -8;
  sun.shadow.camera.right = 8;
  sun.shadow.camera.top = 8;
  sun.shadow.camera.bottom = -8;
  sun.shadow.camera.near = 0.5;
  sun.shadow.camera.far = 30;
  scene.add(sun);
  scene.add(sun.target);

  const p1 = new THREE.PointLight(0xffe8c8, 6, 8, 2);
  p1.position.set(1.3, 2.2, -4.5);   // 침실
  scene.add(p1);
  const p2 = new THREE.PointLight(0xffe8c8, 6, 8, 2);
  p2.position.set(6.0, 2.2, -3.6);   // 거실
  scene.add(p2);
  const p3 = new THREE.PointLight(0xffe8c8, 6, 8, 2);
  p3.position.set(4.8, 2.2, -1.2);   // 현관
  scene.add(p3);

  return scene;
}
