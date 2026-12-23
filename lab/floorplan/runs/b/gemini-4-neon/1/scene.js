export function createScene(THREE) {
  const scene = new THREE.Scene();

  const S = 0.001; // 1 unit = 1 m (plan dimensions in mm)
  const CEILING_H = 2600;
  const DOOR_H = 2100;
  const WIN_SILL = 900;
  const WIN_HEAD = 2100;
  const OUTER_T = 240;
  const INNER_T = 140;

  const HOUSE_W = 14200;
  const HOUSE_D = 7600;
  const Y_MID = 4200;
  const Y_STEP_OUTER = 1800;
  const Y_STEP_INNER = Y_STEP_OUTER + OUTER_T; // 2040
  const X_STEP_MID = 8500;
  const X_STEP_INNER = X_STEP_MID - OUTER_T / 2; // 8380
  const X_STEP_OUTER = X_STEP_MID + OUTER_T / 2; // 8620
  const X_BED_LIVING = 4700;
  const X_STORAGE_BATH = 11600;

  // Lighting (Three.js Light objects only)
  const hemiLight = new THREE.HemisphereLight(0xf6f8fc, 0xa89b8c, 0.85);
  hemiLight.position.set(7.1, 10, -3.8);
  scene.add(hemiLight);

  const dirLight1 = new THREE.DirectionalLight(0xfff6e8, 1.05);
  dirLight1.position.set(12, 16, 6);
  scene.add(dirLight1);

  const dirLight2 = new THREE.DirectionalLight(0xdce8ff, 0.45);
  dirLight2.position.set(-8, 12, -12);
  scene.add(dirLight2);

  const ambientLight = new THREE.AmbientLight(0xffffff, 0.25);
  scene.add(ambientLight);

  // Materials
  const outerWallMat = new THREE.MeshStandardMaterial({
    color: 0xe6e1d8,
    roughness: 0.88,
    metalness: 0.02,
  });

  const innerWallMat = new THREE.MeshStandardMaterial({
    color: 0xf4f1eb,
    roughness: 0.9,
    metalness: 0.01,
  });

  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0xd6edf8,
    roughness: 0.08,
    metalness: 0.05,
    transparent: true,
    opacity: 0.28,
    depthWrite: false,
  });

  // Helper: create a box in plan mm coordinates (x0..x1, y0..y1) and height mm (h0..h1)
  function createPlanBox(x0, x1, y0, y1, h0, h1, mat, name) {
    const w = (x1 - x0) * S;
    const h = (h1 - h0) * S;
    const d = (y1 - y0) * S;
    const geom = new THREE.BoxGeometry(w, h, d);
    const mesh = new THREE.Mesh(geom, mat);
    mesh.position.set(
      (x0 + x1) * 0.5 * S,
      (h0 + h1) * 0.5 * S,
      -(y0 + y1) * 0.5 * S
    );
    if (name) mesh.name = name;
    return mesh;
  }

  function addBox(parent, x0, x1, y0, y1, h0, h1, mat, name) {
    const mesh = createPlanBox(x0, x1, y0, y1, h0, h1, mat, name);
    parent.add(mesh);
    return mesh;
  }

  // Floor procedural texture (wood planks + entryway tile + bathroom tile)
  function createFloorMaterial() {
    if (typeof document === "undefined") {
      return new THREE.MeshStandardMaterial({
        color: 0xd6be9e,
        roughness: 0.78,
        metalness: 0.02,
      });
    }
    const W = 1420;
    const H = 760;
    const canvas = document.createElement("canvas");
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext("2d");

    const px = (xMm) => (xMm / HOUSE_W) * W;
    const py = (yMm) => (1 - yMm / HOUSE_D) * H;

    // Base oak wood flooring across whole house
    ctx.fillStyle = "#d9c2a3";
    ctx.fillRect(0, 0, W, H);

    const plankH = 16;
    const plankW = 110;
    for (let row = 0; row * plankH < H; row++) {
      const y = row * plankH;
      const offset = (row % 3) * 37;
      for (let x = -offset; x < W; x += plankW) {
        const shade = ((row * 17 + Math.floor((x + offset) / plankW) * 31) % 15) - 7;
        const r = 216 + shade;
        const g = 192 + shade;
        const b = 158 + Math.floor(shade * 0.8);
        ctx.fillStyle = `rgb(${r},${g},${b})`;
        ctx.fillRect(x, y, plankW, plankH);
        ctx.strokeStyle = "rgba(130, 102, 68, 0.22)";
        ctx.lineWidth = 1;
        ctx.strokeRect(x + 0.5, y + 0.5, plankW - 1, plankH - 1);
      }
    }

    // Entryway (현관) stone tile zone
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(px(3000), py(0));
    ctx.lineTo(px(X_STEP_MID), py(0));
    ctx.lineTo(px(X_STEP_MID), py(Y_MID));
    ctx.lineTo(px(3900), py(Y_MID));
    ctx.closePath();
    ctx.clip();
    ctx.fillStyle = "#d8d5cf";
    ctx.fillRect(px(2800), py(Y_MID), px(X_STEP_MID) - px(2800), py(0) - py(Y_MID));
    const entryTile = 45;
    ctx.strokeStyle = "rgba(120, 118, 114, 0.35)";
    ctx.lineWidth = 1;
    for (let x = Math.floor(px(2800)); x <= px(X_STEP_MID); x += entryTile) {
      ctx.beginPath();
      ctx.moveTo(x, py(Y_MID));
      ctx.lineTo(x, py(0));
      ctx.stroke();
    }
    for (let y = Math.floor(py(Y_MID)); y <= py(0); y += entryTile) {
      ctx.beginPath();
      ctx.moveTo(px(2800), y);
      ctx.lineTo(px(X_STEP_MID), y);
      ctx.stroke();
    }
    ctx.restore();

    // Bathroom (욕실) ceramic tile zone
    ctx.save();
    ctx.beginPath();
    ctx.rect(px(X_STORAGE_BATH), py(Y_MID), px(HOUSE_W) - px(X_STORAGE_BATH), py(Y_STEP_OUTER) - py(Y_MID));
    ctx.clip();
    ctx.fillStyle = "#e3e8eb";
    ctx.fillRect(px(X_STORAGE_BATH), py(Y_MID), px(HOUSE_W) - px(X_STORAGE_BATH), py(Y_STEP_OUTER) - py(Y_MID));
    const bathTile = 30;
    ctx.strokeStyle = "rgba(140, 152, 160, 0.35)";
    ctx.lineWidth = 1;
    for (let x = Math.floor(px(X_STORAGE_BATH)); x <= px(HOUSE_W); x += bathTile) {
      ctx.beginPath();
      ctx.moveTo(x, py(Y_MID));
      ctx.lineTo(x, py(Y_STEP_OUTER));
      ctx.stroke();
    }
    for (let y = Math.floor(py(Y_MID)); y <= py(Y_STEP_OUTER); y += bathTile) {
      ctx.beginPath();
      ctx.moveTo(px(X_STORAGE_BATH), y);
      ctx.lineTo(px(HOUSE_W), y);
      ctx.stroke();
    }
    ctx.restore();

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = THREE.ClampToEdgeWrapping;
    tex.wrapT = THREE.ClampToEdgeWrapping;
    tex.repeat.set(1 / (HOUSE_W * S), 1 / (HOUSE_D * S));
    tex.offset.set(0, 0);

    return new THREE.MeshStandardMaterial({
      map: tex,
      roughness: 0.78,
      metalness: 0.02,
    });
  }

  // Floor slab (L-shaped house footprint, top surface at exact y = 0)
  {
    const floorShape = new THREE.Shape();
    floorShape.moveTo(0, 0);
    floorShape.lineTo(X_STEP_OUTER * S, 0);
    floorShape.lineTo(X_STEP_OUTER * S, Y_STEP_OUTER * S);
    floorShape.lineTo(HOUSE_W * S, Y_STEP_OUTER * S);
    floorShape.lineTo(HOUSE_W * S, HOUSE_D * S);
    floorShape.lineTo(0, HOUSE_D * S);
    floorShape.closePath();

    const slabThickness = 0.15;
    const floorGeom = new THREE.ExtrudeGeometry(floorShape, {
      depth: slabThickness,
      bevelEnabled: false,
    });
    floorGeom.rotateX(-Math.PI / 2);
    floorGeom.translate(0, -slabThickness, 0);

    const floorMesh = new THREE.Mesh(floorGeom, createFloorMaterial());
    floorMesh.name = "floor";
    scene.add(floorMesh);
  }

  // Walls group
  const wallsGroup = new THREE.Group();
  wallsGroup.name = "walls";
  scene.add(wallsGroup);

  function addAxisWall(axis, fixedMin, fixedMax, spanMin, spanMax, openings, mat) {
    const sorted = openings.slice().sort((a, b) => a.min - b.min);
    let cursor = spanMin;
    const mid = (fixedMin + fixedMax) * 0.5;

    const place = (s0, s1, h0, h1, m, name) => {
      if (s1 <= s0 || h1 <= h0) return;
      if (axis === "x") {
        addBox(wallsGroup, s0, s1, fixedMin, fixedMax, h0, h1, m, name);
      } else {
        addBox(wallsGroup, fixedMin, fixedMax, s0, s1, h0, h1, m, name);
      }
    };

    const placeGlass = (s0, s1, h0, h1, name) => {
      const halfG = 10;
      if (axis === "x") {
        addBox(wallsGroup, s0, s1, mid - halfG, mid + halfG, h0, h1, glassMat, name);
      } else {
        addBox(wallsGroup, mid - halfG, mid + halfG, s0, s1, h0, h1, glassMat, name);
      }
    };

    for (const op of sorted) {
      if (op.min > cursor) {
        place(cursor, op.min, 0, CEILING_H, mat);
      }
      if (op.sill > 0) {
        place(op.min, op.max, 0, op.sill, mat);
      }
      if (op.head < CEILING_H) {
        place(op.min, op.max, op.head, CEILING_H, mat);
      }
      if (op.glassName) {
        placeGlass(op.min, op.max, op.sill, op.head, op.glassName);
      }
      cursor = op.max;
    }

    if (cursor < spanMax) {
      place(cursor, spanMax, 0, CEILING_H, mat);
    }
  }

  // Slanted wall helper: centerline (x0, y0) -> (x1, y1), thickness perpendicular, clipped to y in [yMin, yMax]
  function addSlantedWall(x0, y0, x1, y1, thickness, yMin, yMax, mat) {
    const dx = x1 - x0;
    const dy = y1 - y0;
    const len = Math.hypot(dx, dy);
    const hw = (thickness * 0.5 * len) / Math.abs(dy);
    const xc = (y) => x0 + (dx * (y - y0)) / dy;

    const shape = new THREE.Shape();
    shape.moveTo((xc(yMin) - hw) * S, yMin * S);
    shape.lineTo((xc(yMin) + hw) * S, yMin * S);
    shape.lineTo((xc(yMax) + hw) * S, yMax * S);
    shape.lineTo((xc(yMax) - hw) * S, yMax * S);
    shape.closePath();

    const geom = new THREE.ExtrudeGeometry(shape, {
      depth: CEILING_H * S,
      bevelEnabled: false,
    });
    geom.rotateX(-Math.PI / 2);

    const mesh = new THREE.Mesh(geom, mat);
    wallsGroup.add(mesh);
    return mesh;
  }

  // --- Outer walls (thickness 240 mm) ---
  // Left outer wall (x: 0..240, y: 0..7600) with bedroom & small room windows
  addAxisWall(
    "y",
    0,
    OUTER_T,
    0,
    HOUSE_D,
    [
      { min: 1500, max: 2900, sill: WIN_SILL, head: WIN_HEAD, glassName: "glass_smallroom" },
      { min: 5200, max: 6600, sill: WIN_SILL, head: WIN_HEAD, glassName: "glass_bedroom" },
    ],
    outerWallMat
  );

  // Right outer wall (x: 13960..14200, y: 1800..7600) with bathroom window
  addAxisWall(
    "y",
    HOUSE_W - OUTER_T,
    HOUSE_W,
    Y_STEP_OUTER,
    HOUSE_D,
    [
      { min: 2700, max: 3500, sill: WIN_SILL, head: WIN_HEAD, glassName: "glass_bathroom" },
    ],
    outerWallMat
  );

  // Top outer wall (y: 7360..7600, x: 240..13960) with living & kitchen windows
  addAxisWall(
    "x",
    HOUSE_D - OUTER_T,
    HOUSE_D,
    OUTER_T,
    HOUSE_W - OUTER_T,
    [
      { min: 5900, max: 8250, sill: WIN_SILL, head: WIN_HEAD, glassName: "glass_living" },
      { min: 11400, max: 13000, sill: WIN_SILL, head: WIN_HEAD, glassName: "glass_kitchen" },
    ],
    outerWallMat
  );

  // Bottom-left outer wall (y: 0..240, x: 240..8620) with front entrance door
  addAxisWall(
    "x",
    0,
    OUTER_T,
    OUTER_T,
    X_STEP_OUTER,
    [
      { min: 5300, max: 6300, sill: 0, head: DOOR_H },
    ],
    outerWallMat
  );

  // Step vertical outer wall (x: 8380..8620, y: 240..2040)
  addAxisWall("y", X_STEP_INNER, X_STEP_OUTER, OUTER_T, Y_STEP_INNER, [], outerWallMat);

  // Bottom-right outer wall (y: 1800..2040, x: 8620..13960)
  addAxisWall("x", Y_STEP_OUTER, Y_STEP_INNER, X_STEP_OUTER, HOUSE_W - OUTER_T, [], outerWallMat);

  // --- Inner walls (thickness 140 mm) ---
  const HALF_IN = INNER_T * 0.5; // 70

  // Main horizontal inner wall (y: 4130..4270, x: 240..13960) with 4 doors
  addAxisWall(
    "x",
    Y_MID - HALF_IN,
    Y_MID + HALF_IN,
    OUTER_T,
    HOUSE_W - OUTER_T,
    [
      { min: 1300, max: 2200, sill: 0, head: DOOR_H }, // 침실-작은방
      { min: 5950, max: 7050, sill: 0, head: DOOR_H }, // 거실-현관
      { min: 10200, max: 11100, sill: 0, head: DOOR_H }, // 부엌-창고
      { min: 12500, max: 13300, sill: 0, head: DOOR_H }, // 부엌-욕실
    ],
    innerWallMat
  );

  // Vertical inner wall between 침실 and 거실 (x: 4630..4770, y: 4270..7360)
  addAxisWall(
    "y",
    X_BED_LIVING - HALF_IN,
    X_BED_LIVING + HALF_IN,
    Y_MID + HALF_IN,
    HOUSE_D - OUTER_T,
    [
      { min: 5300, max: 6200, sill: 0, head: DOOR_H }, // 침실-거실
    ],
    innerWallMat
  );

  // Vertical inner wall between 현관 and 창고 (x: 8430..8570, y: 2040..4130)
  addAxisWall(
    "y",
    X_STEP_MID - HALF_IN,
    X_STEP_MID + HALF_IN,
    Y_STEP_INNER,
    Y_MID - HALF_IN,
    [
      { min: 2680, max: 3580, sill: 0, head: DOOR_H }, // 현관-창고
    ],
    innerWallMat
  );

  // Vertical inner wall between 창고 and 욕실 (x: 11530..11670, y: 2040..4130)
  addAxisWall(
    "y",
    X_STORAGE_BATH - HALF_IN,
    X_STORAGE_BATH + HALF_IN,
    Y_STEP_INNER,
    Y_MID - HALF_IN,
    [],
    innerWallMat
  );

  // Slanted inner wall 1 between 작은방 and 현관
  addSlantedWall(3000, OUTER_T * 0.5, 3900, Y_MID, INNER_T, OUTER_T, Y_MID - HALF_IN, innerWallMat);

  // Slanted inner wall 2 between 거실 and 부엌
  addSlantedWall(9700, Y_MID, 8900, HOUSE_D - OUTER_T * 0.5, INNER_T, Y_MID + HALF_IN, HOUSE_D - OUTER_T, innerWallMat);

  // --- Furniture Materials ---
  const matWoodWarm = new THREE.MeshStandardMaterial({ color: 0xb98b5b, roughness: 0.65 });
  const matWoodDark = new THREE.MeshStandardMaterial({ color: 0x735238, roughness: 0.65 });
  const matWoodLight = new THREE.MeshStandardMaterial({ color: 0xd8be9a, roughness: 0.68 });
  const matWhiteCab = new THREE.MeshStandardMaterial({ color: 0xf0eee9, roughness: 0.5 });
  const matCreamFabric = new THREE.MeshStandardMaterial({ color: 0xebe5da, roughness: 0.92 });
  const matBedBlanket = new THREE.MeshStandardMaterial({ color: 0x8ea4b5, roughness: 0.88 });
  const matSofa = new THREE.MeshStandardMaterial({ color: 0x6f7d86, roughness: 0.88 });
  const matSofaDark = new THREE.MeshStandardMaterial({ color: 0x5c6870, roughness: 0.9 });
  const matMetalDark = new THREE.MeshStandardMaterial({ color: 0x3a3e44, roughness: 0.4, metalness: 0.6 });
  const matChrome = new THREE.MeshStandardMaterial({ color: 0xcbd2d8, roughness: 0.2, metalness: 0.85 });
  const matSteel = new THREE.MeshStandardMaterial({ color: 0xb8c0c8, roughness: 0.3, metalness: 0.7 });
  const matScreen = new THREE.MeshStandardMaterial({ color: 0x1a1d22, roughness: 0.15, metalness: 0.3 });
  const matStoneTop = new THREE.MeshStandardMaterial({ color: 0xe6e4df, roughness: 0.35, metalness: 0.05 });
  const matBathCeramic = new THREE.MeshStandardMaterial({ color: 0xf7f9fb, roughness: 0.18, metalness: 0.05 });
  const matRackBox1 = new THREE.MeshStandardMaterial({ color: 0x9aa9b2, roughness: 0.75 });
  const matRackBox2 = new THREE.MeshStandardMaterial({ color: 0xc9b497, roughness: 0.75 });

  // 1. 침대 -> item_bed (x: 240..2240, y: 5200..6800)
  {
    const g = new THREE.Group();
    g.name = "item_bed";
    // Wooden frame
    addBox(g, 240, 2240, 5200, 6800, 0, 260, matWoodDark);
    // Headboard flush against left outer wall
    addBox(g, 240, 330, 5200, 6800, 260, 1020, matWoodDark);
    // Mattress
    addBox(g, 330, 2210, 5230, 6770, 260, 490, matCreamFabric);
    // Duvet / blanket
    addBox(g, 920, 2220, 5220, 6780, 480, 540, matBedBlanket);
    // Two pillows
    addBox(g, 370, 760, 5330, 5950, 490, 620, matWhiteCab);
    addBox(g, 370, 760, 6050, 6670, 490, 620, matWhiteCab);
    scene.add(g);
  }

  // 2. 옷장 -> item_wardrobe (x: 2430..4630, y: 6760..7360)
  {
    const g = new THREE.Group();
    g.name = "item_wardrobe";
    // Main cabinet body
    addBox(g, 2430, 4630, 6795, 7360, 0, 2150, matWhiteCab);
    // Plinth
    addBox(g, 2430, 4630, 6765, 6795, 0, 70, matWoodLight);
    // 4 wardrobe doors facing -y (+Z)
    const doorW = (4630 - 2430) / 4;
    for (let i = 0; i < 4; i++) {
      const dx0 = 2430 + i * doorW + 4;
      const dx1 = 2430 + (i + 1) * doorW - 4;
      addBox(g, dx0, dx1, 6772, 6795, 75, 2140, matWhiteCab);
      const hx = i % 2 === 0 ? dx1 - 45 : dx0 + 30;
      addBox(g, hx, hx + 15, 6760, 6772, 950, 1280, matWoodWarm);
    }
    scene.add(g);
  }

  // 3. 책상 -> item_desk (x: 240..1640, y: 240..890)
  {
    const g = new THREE.Group();
    g.name = "item_desk";
    // Tabletop
    addBox(g, 240, 1640, 240, 890, 710, 750, matWoodWarm);
    // Left side leg panel
    addBox(g, 240, 290, 240, 890, 0, 710, matWoodDark);
    // Back modesty panel
    addBox(g, 290, 1220, 240, 275, 220, 710, matWoodDark);
    // Right drawer pedestal
    addBox(g, 1220, 1640, 240, 870, 0, 710, matWoodDark);
    for (let i = 0; i < 3; i++) {
      const h0 = 35 + i * 220;
      addBox(g, 1235, 1625, 870, 890, h0, h0 + 200, matWoodLight);
    }
    scene.add(g);
  }

  // 4. 책장 -> item_shelf (x: 2350..3550, y: 3730..4130)
  {
    const g = new THREE.Group();
    g.name = "item_shelf";
    // Frame (sides, top, bottom, back)
    addBox(g, 2350, 2390, 3730, 4130, 0, 1850, matWoodWarm);
    addBox(g, 3510, 3550, 3730, 4130, 0, 1850, matWoodWarm);
    addBox(g, 2390, 3510, 4100, 4130, 0, 1850, matWoodWarm);
    addBox(g, 2390, 3510, 3730, 4100, 0, 50, matWoodWarm);
    addBox(g, 2390, 3510, 3730, 4100, 1810, 1850, matWoodWarm);
    // Vertical divider
    addBox(g, 2935, 2965, 3750, 4100, 50, 1810, matWoodWarm);
    // Shelves and decorative books strictly inside
    const shelfLevels = [400, 750, 1100, 1450];
    const bookColors = [0x5d7a8c, 0xa86454, 0x6f8a6e, 0xc79e58, 0x7b6d8d];
    const bookMats = bookColors.map(
      (c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.8 })
    );
    shelfLevels.forEach((sh, idx) => {
      addBox(g, 2390, 3510, 3740, 4100, sh, sh + 30, matWoodWarm);
      addBox(g, 2420, 2760, 3810, 4080, sh + 30, sh + 260, bookMats[idx % bookMats.length]);
      addBox(g, 3020, 3420, 3820, 4080, sh + 30, sh + 240, bookMats[(idx + 2) % bookMats.length]);
    });
    scene.add(g);
  }

  // 5. 신발장 -> item_shoes (x: 7080..8380, y: 240..640)
  {
    const g = new THREE.Group();
    g.name = "item_shoes";
    addBox(g, 7080, 8380, 240, 615, 0, 1020, matWhiteCab);
    addBox(g, 7080, 8380, 240, 640, 1020, 1050, matWoodLight);
    const numDoors = 3;
    const dw = (8380 - 7080) / numDoors;
    for (let i = 0; i < numDoors; i++) {
      const dx0 = 7080 + i * dw + 4;
      const dx1 = 7080 + (i + 1) * dw - 4;
      addBox(g, dx0, dx1, 615, 640, 70, 1015, matWhiteCab);
    }
    scene.add(g);
  }

  // 6. 선반 -> item_rack (x: 8570..10050, y: 2040..2490)
  {
    const g = new THREE.Group();
    g.name = "item_rack";
    const post = 40;
    // 4 steel uprights
    addBox(g, 8570, 8570 + post, 2040, 2040 + post, 0, 1800, matMetalDark);
    addBox(g, 10050 - post, 10050, 2040, 2040 + post, 0, 1800, matMetalDark);
    addBox(g, 8570, 8570 + post, 2490 - post, 2490, 0, 1800, matMetalDark);
    addBox(g, 10050 - post, 10050, 2490 - post, 2490, 0, 1800, matMetalDark);
    // 5 wooden shelves
    const levels = [80, 480, 880, 1280, 1680];
    for (const lv of levels) {
      addBox(g, 8570, 10050, 2040, 2490, lv, lv + 30, matWoodLight);
    }
    // Storage boxes strictly within rack bounds
    addBox(g, 8660, 9160, 2090, 2440, 510, 810, matRackBox1);
    addBox(g, 9260, 9820, 2090, 2440, 510, 780, matRackBox2);
    addBox(g, 8700, 9240, 2100, 2430, 910, 1200, matRackBox2);
    addBox(g, 9400, 9920, 2100, 2430, 1310, 1590, matRackBox1);
    scene.add(g);
  }

  // 7. 욕조 -> item_bath (x: 11670..13270, y: 2040..2790)
  {
    const g = new THREE.Group();
    g.name = "item_bath";
    const rim = 85;
    // Tub bottom floor
    addBox(g, 11670, 13270, 2040, 2790, 0, 110, matBathCeramic);
    // Tub perimeter walls forming recessed basin
    addBox(g, 11670, 13270, 2040, 2040 + rim, 110, 580, matBathCeramic);
    addBox(g, 11670, 13270, 2790 - rim, 2790, 110, 580, matBathCeramic);
    addBox(g, 11670, 11670 + rim + 40, 2040 + rim, 2790 - rim, 110, 580, matBathCeramic);
    addBox(g, 13270 - rim, 13270, 2040 + rim, 2790 - rim, 110, 580, matBathCeramic);
    // Chrome faucet on left deck strictly inside footprint
    addBox(g, 11695, 11765, 2375, 2455, 580, 670, matChrome);
    addBox(g, 11735, 11885, 2395, 2435, 640, 670, matChrome);
    scene.add(g);
  }

  // 8. 소파 -> item_sofa (x: 5700..7900, y: 5600..6500)
  {
    const g = new THREE.Group();
    g.name = "item_sofa";
    // Legs
    const leg = 60;
    addBox(g, 5740, 5740 + leg, 5640, 5640 + leg, 0, 110, matWoodDark);
    addBox(g, 7860 - leg, 7860, 5640, 5640 + leg, 0, 110, matWoodDark);
    addBox(g, 5740, 5740 + leg, 6460 - leg, 6460, 0, 110, matWoodDark);
    addBox(g, 7860 - leg, 7860, 6460 - leg, 6460, 0, 110, matWoodDark);
    // Base deck
    addBox(g, 5700, 7900, 5600, 6500, 110, 280, matSofaDark);
    // Backrest along south edge (y: 5600..5820), facing north toward TV장
    addBox(g, 5700, 7900, 5600, 5820, 280, 840, matSofaDark);
    // Left & right armrests
    addBox(g, 5700, 5880, 5820, 6500, 280, 640, matSofaDark);
    addBox(g, 7720, 7900, 5820, 6500, 280, 640, matSofaDark);
    // 3 seat cushions + 3 back cushions
    const innerW = 7720 - 5880;
    const cw = innerW / 3;
    for (let i = 0; i < 3; i++) {
      const cx0 = 5880 + i * cw + 6;
      const cx1 = 5880 + (i + 1) * cw - 6;
      addBox(g, cx0, cx1, 5820, 6495, 280, 440, matSofa);
      addBox(g, cx0, cx1, 5820, 5970, 440, 810, matSofa);
    }
    scene.add(g);
  }

  // 9. TV장 -> item_tv (x: 4770..5670, y: 6900..7360)
  {
    const g = new THREE.Group();
    g.name = "item_tv";
    // Console legs
    addBox(g, 4800, 4850, 6930, 6980, 0, 100, matWoodDark);
    addBox(g, 5590, 5640, 6930, 6980, 0, 100, matWoodDark);
    addBox(g, 4800, 4850, 7280, 7330, 0, 100, matWoodDark);
    addBox(g, 5590, 5640, 7280, 7330, 0, 100, matWoodDark);
    // Console body
    addBox(g, 4770, 5670, 6900, 7360, 100, 480, matWoodWarm);
    addBox(g, 4800, 5640, 6900, 6925, 130, 450, matWoodDark);
    // Flat-screen TV on console (strictly inside footprint)
    addBox(g, 5070, 5370, 7120, 7280, 480, 505, matMetalDark);
    addBox(g, 5185, 5255, 7180, 7240, 505, 580, matMetalDark);
    addBox(g, 4820, 5620, 7170, 7225, 570, 1050, matScreen);
    scene.add(g);
  }

  // 10. 조리대 -> item_counter (x: 10960..13960, y: 6710..7360)
  {
    const g = new THREE.Group();
    g.name = "item_counter";
    // Toe-kick plinth
    addBox(g, 10960, 13960, 6760, 7360, 0, 90, matMetalDark);
    // Lower cabinets
    addBox(g, 10960, 13960, 6715, 7360, 90, 840, matWhiteCab);
    // Stone countertop spanning exact footprint
    addBox(g, 10960, 13960, 6710, 7360, 840, 880, matStoneTop);
    // Sink basin + faucet under kitchen window
    addBox(g, 11780, 12540, 6800, 7270, 880, 888, matSteel);
    addBox(g, 12130, 12190, 7285, 7335, 880, 1140, matChrome);
    addBox(g, 12140, 12180, 7150, 7310, 1110, 1140, matChrome);
    // Induction cooktop on the right
    addBox(g, 13050, 13780, 6800, 7270, 880, 892, matScreen);
    scene.add(g);
  }

  // 11. 냉장고 -> item_fridge (x: 13160..13960, y: 5600..6450)
  {
    const g = new THREE.Group();
    g.name = "item_fridge";
    // Main refrigerator chassis
    addBox(g, 13215, 13960, 5600, 6450, 0, 1900, matSteel);
    // Lower freezer doors facing -x
    addBox(g, 13160, 13210, 5605, 6020, 20, 780, matSteel);
    addBox(g, 13160, 13210, 6030, 6445, 20, 780, matSteel);
    // Upper fridge doors facing -x
    addBox(g, 13160, 13210, 5605, 6020, 800, 1895, matSteel);
    addBox(g, 13160, 13210, 6030, 6445, 800, 1895, matSteel);
    // Recessed horizontal dark grip channel
    addBox(g, 13180, 13215, 5605, 6445, 780, 800, matMetalDark);
    scene.add(g);
  }

  // 12. 식탁 -> item_table (x: 10650..12050, y: 5200..6100)
  {
    const g = new THREE.Group();
    g.name = "item_table";
    // Tabletop
    addBox(g, 10650, 12050, 5200, 6100, 710, 750, matWoodWarm);
    // Under-table apron
    addBox(g, 10720, 11980, 5270, 6030, 650, 710, matWoodDark);
    // 4 legs strictly inside footprint
    const leg = 60;
    addBox(g, 10680, 10680 + leg, 5230, 5230 + leg, 0, 710, matWoodDark);
    addBox(g, 12020 - leg, 12020, 5230, 5230 + leg, 0, 710, matWoodDark);
    addBox(g, 10680, 10680 + leg, 6070 - leg, 6070, 0, 710, matWoodDark);
    addBox(g, 12020 - leg, 12020, 6070 - leg, 6070, 0, 710, matWoodDark);
    scene.add(g);
  }

  return scene;
}
