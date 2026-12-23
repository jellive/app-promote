export function createScene(THREE) {
  const scene = new THREE.Scene();

  const MM = 0.001;
  const CEILING_H = 2500;
  const DOOR_H = 2100;
  const WIN_SILL = 900;
  const WIN_HEAD = 2100;
  const OUTER_T = 220;
  const INNER_T = 130;

  // --- Lighting (THREE.Light only) ---
  const hemiLight = new THREE.HemisphereLight(0xfffaf2, 0xd4c7b4, 0.95);
  hemiLight.position.set(6.4, 12, -4.8);
  scene.add(hemiLight);

  const sunLight = new THREE.DirectionalLight(0xfff5e4, 1.15);
  sunLight.position.set(12, 18, 6);
  sunLight.target.position.set(6.4, 0, -4.8);
  sunLight.castShadow = true;
  sunLight.shadow.mapSize.set(2048, 2048);
  sunLight.shadow.camera.left = -10;
  sunLight.shadow.camera.right = 10;
  sunLight.shadow.camera.top = 10;
  sunLight.shadow.camera.bottom = -10;
  sunLight.shadow.camera.near = 1;
  sunLight.shadow.camera.far = 45;
  sunLight.shadow.bias = -0.0005;
  scene.add(sunLight);
  scene.add(sunLight.target);

  const fillLight = new THREE.DirectionalLight(0xe6f0ff, 0.35);
  fillLight.position.set(-8, 10, -14);
  fillLight.target.position.set(6.4, 0, -4.8);
  scene.add(fillLight);
  scene.add(fillLight.target);

  // --- Procedural Textures ---
  function makeWoodTexture(baseHex, grainHex, plankLines) {
    if (typeof document === "undefined") return null;
    const canvas = document.createElement("canvas");
    canvas.width = 512;
    canvas.height = 512;
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;

    ctx.fillStyle = baseHex;
    ctx.fillRect(0, 0, 512, 512);

    ctx.strokeStyle = grainHex;
    ctx.globalAlpha = 0.14;
    for (let i = 0; i < 160; i++) {
      const y = (i * 3.2) % 512;
      ctx.lineWidth = 1 + (i % 3) * 0.5;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.bezierCurveTo(170, y + ((i % 5) - 2) * 2, 340, y - ((i % 4) - 1.5) * 2, 512, y);
      ctx.stroke();
    }

    if (plankLines) {
      ctx.globalAlpha = 0.24;
      ctx.strokeStyle = "#6e553b";
      ctx.lineWidth = 2;
      const rows = 8;
      const rowH = 512 / rows;
      for (let r = 0; r < rows; r++) {
        const y = r * rowH;
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(512, y);
        ctx.stroke();

        const jointX = ((r * 193 + 80) % 440) + 36;
        ctx.beginPath();
        ctx.moveTo(jointX, y);
        ctx.lineTo(jointX, y + rowH);
        ctx.stroke();
      }
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  const floorTex = makeWoodTexture("#d5bc96", "#a8875d", true);
  if (floorTex) floorTex.repeat.set(0.5, 0.5);

  const oakTex = makeWoodTexture("#c49a6c", "#8f6940", false);
  const walnutTex = makeWoodTexture("#7a5538", "#4d331f", false);

  // --- Shared Materials ---
  const floorMat = new THREE.MeshStandardMaterial({
    color: floorTex ? 0xffffff : 0xd5bc96,
    map: floorTex,
    roughness: 0.72,
    metalness: 0.02,
  });

  const outerWallMat = new THREE.MeshStandardMaterial({
    color: 0xf0ede6,
    roughness: 0.88,
    metalness: 0.0,
  });

  const innerWallMat = new THREE.MeshStandardMaterial({
    color: 0xf7f5f0,
    roughness: 0.88,
    metalness: 0.0,
  });

  const glassMat = new THREE.MeshStandardMaterial({
    color: 0xbde0f2,
    transparent: true,
    opacity: 0.28,
    roughness: 0.08,
    metalness: 0.1,
    depthWrite: false,
  });

  const mats = {
    oak: new THREE.MeshStandardMaterial({
      color: oakTex ? 0xffffff : 0xc49a6c,
      map: oakTex,
      roughness: 0.62,
      metalness: 0.02,
    }),
    walnut: new THREE.MeshStandardMaterial({
      color: walnutTex ? 0xffffff : 0x7a5538,
      map: walnutTex,
      roughness: 0.58,
      metalness: 0.03,
    }),
    whiteWood: new THREE.MeshStandardMaterial({ color: 0xf2efe9, roughness: 0.65 }),
    warmGray: new THREE.MeshStandardMaterial({ color: 0xdedad2, roughness: 0.7 }),
    stone: new THREE.MeshStandardMaterial({ color: 0xe8e5df, roughness: 0.42, metalness: 0.04 }),
    steel: new THREE.MeshStandardMaterial({ color: 0x3b3f45, roughness: 0.45, metalness: 0.55 }),
    stainless: new THREE.MeshStandardMaterial({ color: 0xc8ced4, roughness: 0.28, metalness: 0.72 }),
    cooktop: new THREE.MeshStandardMaterial({ color: 0x22252a, roughness: 0.2, metalness: 0.2 }),
    sofaFabric: new THREE.MeshStandardMaterial({ color: 0x6f7b85, roughness: 0.9 }),
    sofaCushion: new THREE.MeshStandardMaterial({ color: 0x7c8994, roughness: 0.92 }),
    linenLight: new THREE.MeshStandardMaterial({ color: 0xf5f2eb, roughness: 0.88 }),
    blanketBlue: new THREE.MeshStandardMaterial({ color: 0x8ea3b0, roughness: 0.9 }),
    blanketSage: new THREE.MeshStandardMaterial({ color: 0xaab8a2, roughness: 0.9 }),
    seamDark: new THREE.MeshStandardMaterial({ color: 0x5c5349, roughness: 0.8 }),
  };

  // --- Coordinate Helpers ---
  // Plan (x, y) mm -> Three.js (x / 1000, h / 1000, -y / 1000)
  function addBoxMM(parent, x0, x1, y0, y1, h0, h1, mat, name) {
    const w = (x1 - x0) * MM;
    const d = (y1 - y0) * MM;
    const h = (h1 - h0) * MM;
    if (w <= 0 || d <= 0 || h <= 0) return null;
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    mesh.position.set(((x0 + x1) * 0.5) * MM, ((h0 + h1) * 0.5) * MM, -((y0 + y1) * 0.5) * MM);
    mesh.castShadow = mat !== glassMat;
    mesh.receiveShadow = mat !== glassMat;
    if (name) mesh.name = name;
    parent.add(mesh);
    return mesh;
  }

  function extrudePlanPolygonMM(pointsMM, h0MM, h1MM, mat, name) {
    const shape = new THREE.Shape();
    pointsMM.forEach(([px, py], idx) => {
      if (idx === 0) shape.moveTo(px * MM, py * MM);
      else shape.lineTo(px * MM, py * MM);
    });
    shape.closePath();

    const geo = new THREE.ExtrudeGeometry(shape, {
      depth: (h1MM - h0MM) * MM,
      bevelEnabled: false,
    });
    // rotateX(-PI/2) maps (px, py, pz) -> (px, pz, -py)
    geo.rotateX(-Math.PI / 2);

    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.y = h0MM * MM;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    if (name) mesh.name = name;
    return mesh;
  }

  // --- Floor (top surface at y = 0, exact outer footprint) ---
  const outerFootprintMM = [
    [0, 0],
    [12800, 0],
    [12800, 6200],
    [9600, 6200],
    [9600, 9600],
    [3400, 9600],
    [3400, 8300],
    [0, 8300],
  ];
  const floorMesh = extrudePlanPolygonMM(outerFootprintMM, -200, 0, floorMat, "floor");
  floorMesh.castShadow = false;
  scene.add(floorMesh);

  // --- Walls ---
  const wallsGroup = new THREE.Group();
  wallsGroup.name = "walls";
  scene.add(wallsGroup);

  function addHorizontalWall(xStart, xEnd, y0, y1, mat, openings = []) {
    const sorted = [...openings].sort((a, b) => a.start - b.start);
    let cursor = xStart;
    for (const op of sorted) {
      if (op.start > cursor) {
        addBoxMM(wallsGroup, cursor, op.start, y0, y1, 0, CEILING_H, mat);
      }
      if (op.sill > 0) {
        addBoxMM(wallsGroup, op.start, op.end, y0, y1, 0, op.sill, mat);
      }
      if (op.head < CEILING_H) {
        addBoxMM(wallsGroup, op.start, op.end, y0, y1, op.head, CEILING_H, mat);
      }
      if (op.glassName) {
        const yc = (y0 + y1) * 0.5;
        addBoxMM(wallsGroup, op.start, op.end, yc - 6, yc + 6, op.sill, op.head, glassMat, op.glassName);
      }
      cursor = op.end;
    }
    if (cursor < xEnd) {
      addBoxMM(wallsGroup, cursor, xEnd, y0, y1, 0, CEILING_H, mat);
    }
  }

  function addVerticalWall(yStart, yEnd, x0, x1, mat, openings = []) {
    const sorted = [...openings].sort((a, b) => a.start - b.start);
    let cursor = yStart;
    for (const op of sorted) {
      if (op.start > cursor) {
        addBoxMM(wallsGroup, x0, x1, cursor, op.start, 0, CEILING_H, mat);
      }
      if (op.sill > 0) {
        addBoxMM(wallsGroup, x0, x1, op.start, op.end, 0, op.sill, mat);
      }
      if (op.head < CEILING_H) {
        addBoxMM(wallsGroup, x0, x1, op.start, op.end, op.head, CEILING_H, mat);
      }
      if (op.glassName) {
        const xc = (x0 + x1) * 0.5;
        addBoxMM(wallsGroup, xc - 6, xc + 6, op.start, op.end, op.sill, op.head, glassMat, op.glassName);
      }
      cursor = op.end;
    }
    if (cursor < yEnd) {
      addBoxMM(wallsGroup, x0, x1, cursor, yEnd, 0, CEILING_H, mat);
    }
  }

  // Outer Walls (thickness 220 mm, butt-joined with zero overlap)
  // 1. Bottom outer wall (y = 0..220) with front entrance door
  addHorizontalWall(0, 12800, 0, OUTER_T, outerWallMat, [
    { start: 5450, end: 6450, sill: 0, head: DOOR_H },
  ]);

  // 2. Left outer wall (x = 0..220, y = 220..8080) with small room & bedroom windows
  addVerticalWall(OUTER_T, 8300 - OUTER_T, 0, OUTER_T, outerWallMat, [
    { start: 1150, end: 2550, sill: WIN_SILL, head: WIN_HEAD, glassName: "glass_win_small" },
    { start: 6450, end: 7650, sill: WIN_SILL, head: WIN_HEAD, glassName: "glass_win_bedroom" },
  ]);

  // 3. Bedroom top outer wall (y = 8080..8300, x = 0..3400)
  addHorizontalWall(0, 3400, 8300 - OUTER_T, 8300, outerWallMat);

  // 4. Wardrobe alcove left outer wall (x = 3400..3620, y = 8080..9600)
  addVerticalWall(8300 - OUTER_T, 9600, 3400, 3400 + OUTER_T, outerWallMat);

  // 5. Top outer wall (y = 9380..9600, x = 3620..9600) with living room window
  addHorizontalWall(3400 + OUTER_T, 9600, 9600 - OUTER_T, 9600, outerWallMat, [
    { start: 6580, end: 8850, sill: WIN_SILL, head: WIN_HEAD, glassName: "glass_win_living" },
  ]);

  // 6. Living room right outer wall (x = 9380..9600, y = 5980..9380)
  addVerticalWall(6200 - OUTER_T, 9600 - OUTER_T, 9600 - OUTER_T, 9600, outerWallMat);

  // 7. Study top outer wall (y = 5980..6200, x = 9600..12800) with study window
  addHorizontalWall(9600, 12800, 6200 - OUTER_T, 6200, outerWallMat, [
    { start: 11120, end: 12120, sill: WIN_SILL, head: WIN_HEAD, glassName: "glass_win_study" },
  ]);

  // 8. Right outer wall (x = 12580..12800, y = 220..5980) with kitchen window
  addVerticalWall(OUTER_T, 6200 - OUTER_T, 12800 - OUTER_T, 12800, outerWallMat, [
    { start: 1150, end: 2550, sill: WIN_SILL, head: WIN_HEAD, glassName: "glass_win_kitchen" },
  ]);

  // Interior Walls (thickness 130 mm, half = 65 mm)
  const HALF_IN = INNER_T * 0.5;
  const Y_H = 3700;
  const X_V1 = 3900;
  const X_V2 = 4900;
  const X_V3 = 10600;

  // Main horizontal interior wall (y = 3635..3765)
  addHorizontalWall(OUTER_T, 12800 - OUTER_T, Y_H - HALF_IN, Y_H + HALF_IN, innerWallMat, [
    { start: 5700, end: 6800, sill: 0, head: DOOR_H },
    { start: 9100, end: 10000, sill: 0, head: DOOR_H },
  ]);

  // Vertical interior wall between 작은방 and 현관 (x = 3835..3965)
  addVerticalWall(OUTER_T, Y_H - HALF_IN, X_V1 - HALF_IN, X_V1 + HALF_IN, innerWallMat, [
    { start: 1350, end: 2250, sill: 0, head: DOOR_H },
  ]);

  // Vertical interior wall between 침실/작업실 and 거실 (x = 4835..4965)
  addVerticalWall(Y_H + HALF_IN, 9600 - OUTER_T, X_V2 - HALF_IN, X_V2 + HALF_IN, innerWallMat, [
    { start: 4250, end: 5100, sill: 0, head: DOOR_H },
    { start: 7250, end: 8150, sill: 0, head: DOOR_H },
  ]);

  // Vertical interior wall between 거실 and 서재 (x = 10535..10665)
  addVerticalWall(Y_H + HALF_IN, 6200 - OUTER_T, X_V3 - HALF_IN, X_V3 + HALF_IN, innerWallMat, [
    { start: 4650, end: 5550, sill: 0, head: DOOR_H },
  ]);

  // Slanted interior wall 1 (현관 / 부억): centerline (7850, 110) -> (8750, 3700), clipped to y = [220, 3635]
  {
    const xA = 7850, yA = 110, xB = 8750, yB = 3700;
    const dxdy = (xB - xA) / (yB - yA);
    const halfX = HALF_IN * Math.hypot(1, dxdy);
    const y0 = OUTER_T;
    const y1 = Y_H - HALF_IN;
    const xc0 = xA + (y0 - yA) * dxdy;
    const xc1 = xA + (y1 - yA) * dxdy;
    const pts = [
      [xc0 - halfX, y0],
      [xc0 + halfX, y0],
      [xc1 + halfX, y1],
      [xc1 - halfX, y1],
    ];
    wallsGroup.add(extrudePlanPolygonMM(pts, 0, CEILING_H, innerWallMat));
  }

  // Slanted interior wall 2 (작업실 / 침실): centerline (110, 5150) -> (4900, 6350), clipped to x = [220, 4835]
  {
    const xA = 110, yA = 5150, xB = 4900, yB = 6350;
    const dydx = (yB - yA) / (xB - xA);
    const halfY = HALF_IN * Math.hypot(1, dydx);
    const x0 = OUTER_T;
    const x1 = X_V2 - HALF_IN;
    const yc0 = yA + (x0 - xA) * dydx;
    const yc1 = yA + (x1 - xA) * dydx;
    const pts = [
      [x0, yc0 - halfY],
      [x1, yc1 - halfY],
      [x1, yc1 + halfY],
      [x0, yc0 + halfY],
    ];
    wallsGroup.add(extrudePlanPolygonMM(pts, 0, CEILING_H, innerWallMat));
  }

  // --- Furniture Helper ---
  // Creates a Group centered at plan box [x0..x1] x [y0..y1], resting on y = 0.
  // Local coordinates: x in [-w/2, +w/2] (+X = East), y in [0, h] (+Y = Up), z in [-d/2, +d/2] (-Z = North, +Z = South).
  function createFurnitureGroup(name, x0MM, x1MM, y0MM, y1MM) {
    const group = new THREE.Group();
    group.name = name;
    group.position.set(((x0MM + x1MM) * 0.5) * MM, 0, -((y0MM + y1MM) * 0.5) * MM);
    scene.add(group);
    return {
      group,
      w: (x1MM - x0MM) * MM,
      d: (y1MM - y0MM) * MM,
    };
  }

  function addLocalBox(group, w, h, d, lx, ly, lz, mat) {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    mesh.position.set(lx, ly, lz);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
    return mesh;
  }

  // 1. 책상 -> item_desk (작은방, against bottom wall +Z)
  {
    const { group, w, d } = createFurnitureGroup("item_desk", 2100, 3600, 220, 870);
    const h = 0.75;
    const topT = 0.04;
    addLocalBox(group, w, topT, d, 0, h - topT / 2, 0, mats.oak);
    // Left leg panel
    const legT = 0.045;
    addLocalBox(group, legT, h - topT, d - 0.04, -w / 2 + legT / 2 + 0.02, (h - topT) / 2, 0, mats.oak);
    // Right drawer pedestal
    const pedW = 0.42;
    const pedH = h - topT - 0.03;
    const pedX = w / 2 - pedW / 2 - 0.02;
    addLocalBox(group, pedW, pedH, d - 0.04, pedX, 0.03 + pedH / 2, 0.01, mats.whiteWood);
    addLocalBox(group, pedW - 0.04, 0.03, d - 0.08, pedX, 0.015, 0.01, mats.seamDark);
    // Modesty panel along back (+Z wall side)
    addLocalBox(group, w - pedW - legT - 0.04, 0.34, 0.025, -pedW / 2 + 0.01, h - topT - 0.17, d / 2 - 0.04, mats.oak);
    // Drawer front accents on North (-Z) side
    for (let i = 0; i < 3; i++) {
      const dy = 0.14 + i * 0.21;
      addLocalBox(group, pedW - 0.04, 0.18, 0.015, pedX, dy, -d / 2 + 0.015, mats.warmGray);
    }
  }

  // 2. 작은 침대 -> item_daybed (작은방, NW corner: -X and -Z walls)
  {
    const { group, w, d } = createFurnitureGroup("item_daybed", 220, 2220, 2685, 3635);
    const frameH = 0.24;
    const legH = 0.08;
    const legS = 0.06;
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        addLocalBox(group, legS, legH, legS, sx * (w / 2 - legS / 2), legH / 2, sz * (d / 2 - legS / 2), mats.oak);
      }
    }
    addLocalBox(group, w, frameH, d, 0, legH + frameH / 2, 0, mats.oak);
    // Side/back rails along North (-Z) and West (-X) walls
    const railT = 0.05;
    const railH = 0.23;
    addLocalBox(group, w, railH, railT, 0, legH + frameH + railH / 2, -d / 2 + railT / 2, mats.oak);
    addLocalBox(group, railT, railH, d - railT, -w / 2 + railT / 2, legH + frameH + railH / 2, railT / 2, mats.oak);
    // Mattress
    const matW = w - railT - 0.02;
    const matD = d - railT - 0.02;
    const matH = 0.15;
    addLocalBox(group, matW, matH, matD, railT / 2, legH + frameH + matH / 2, railT / 2, mats.linenLight);
    // Folded blanket & pillow
    addLocalBox(group, matW * 0.58, 0.025, matD - 0.02, railT / 2 + matW * 0.2, legH + frameH + matH + 0.0125, railT / 2, mats.blanketSage);
    addLocalBox(group, 0.42, 0.07, 0.62, -w / 2 + railT + 0.26, legH + frameH + matH + 0.035, railT / 2, mats.warmGray);
  }

  // 3. 신발장 -> item_shoes (현관, SW corner: -X and +Z walls, faces -Z)
  {
    const { group, w, d } = createFurnitureGroup("item_shoes", 3965, 4965, 220, 620);
    const h = 1.05;
    const plinthH = 0.06;
    const topT = 0.03;
    addLocalBox(group, w - 0.04, plinthH, d - 0.04, 0, plinthH / 2, 0.01, mats.seamDark);
    addLocalBox(group, w, h - plinthH - topT, d - 0.02, 0, plinthH + (h - plinthH - topT) / 2, 0.01, mats.whiteWood);
    addLocalBox(group, w, topT, d, 0, h - topT / 2, 0, mats.oak);
    // Two cabinet doors flush on North (-Z) face
    const doorW = (w - 0.03) / 2;
    const doorH = h - plinthH - topT - 0.02;
    for (const sx of [-1, 1]) {
      addLocalBox(group, doorW, doorH, 0.02, sx * (doorW / 2 + 0.005), plinthH + 0.01 + doorH / 2, -d / 2 + 0.01, mats.warmGray);
    }
  }

  // 4. 조리대 -> item_counter (부억, SE corner: +Z and +X walls, faces -Z)
  {
    const { group, w, d } = createFurnitureGroup("item_counter", 9680, 12580, 220, 870);
    const h = 0.85;
    const plinthH = 0.08;
    const topT = 0.04;
    const bodyH = h - plinthH - topT;
    addLocalBox(group, w - 0.04, plinthH, d - 0.06, 0, plinthH / 2, 0.03, mats.seamDark);
    addLocalBox(group, w, bodyH, d - 0.02, 0, plinthH + bodyH / 2, 0.01, mats.whiteWood);
    addLocalBox(group, w, topT - 0.004, d, 0, h - topT / 2 - 0.002, 0, mats.stone);
    // Cabinet door seams along North (-Z) face
    const doors = 5;
    const doorW = (w - 0.06) / doors;
    for (let i = 0; i < doors; i++) {
      const lx = -w / 2 + 0.03 + doorW * (i + 0.5);
      addLocalBox(group, doorW - 0.015, bodyH - 0.03, 0.018, lx, plinthH + bodyH / 2, -d / 2 + 0.01, mats.warmGray);
    }
    // Inset sink basin (left-center) & cooktop (right) within height <= 0.85
    addLocalBox(group, 0.68, 0.004, 0.44, -0.55, h - 0.002, 0.02, mats.stainless);
    addLocalBox(group, 0.64, 0.004, 0.46, 0.72, h - 0.002, 0.02, mats.cooktop);
  }

  // 5. 냉장고 -> item_fridge (부억, NE corner: +X and -Z walls, doors face +Z)
  {
    const { group, w, d } = createFurnitureGroup("item_fridge", 11800, 12580, 2755, 3635);
    const h = 1.80;
    const footH = 0.03;
    const doorT = 0.06;
    const bodyD = d - doorT;
    addLocalBox(group, w - 0.06, footH, d - 0.06, 0, footH / 2, 0, mats.steel);
    addLocalBox(group, w, h - footH, bodyD, 0, footH + (h - footH) / 2, -doorT / 2, mats.stainless);
    // Upper & lower French doors on South (+Z) face
    const gap = 0.014;
    const dw = (w - gap) / 2;
    const upperH = 1.06;
    const lowerH = h - footH - upperH - gap;
    for (const sx of [-1, 1]) {
      const lx = sx * (dw / 2 + gap / 2);
      addLocalBox(group, dw, upperH, doorT - 0.005, lx, h - upperH / 2, d / 2 - doorT / 2, mats.stainless);
      addLocalBox(group, dw, lowerH, doorT - 0.005, lx, footH + lowerH / 2, d / 2 - doorT / 2, mats.stainless);
    }
  }

  // 6. 식탁 -> item_table (부억, freestanding)
  {
    const { group, w, d } = createFurnitureGroup("item_table", 9500, 11000, 1550, 2500);
    const h = 0.75;
    const topT = 0.045;
    addLocalBox(group, w, topT, d, 0, h - topT / 2, 0, mats.walnut);
    const legS = 0.055;
    const legH = h - topT;
    const inset = 0.06;
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        addLocalBox(group, legS, legH, legS, sx * (w / 2 - inset - legS / 2), legH / 2, sz * (d / 2 - inset - legS / 2), mats.walnut);
      }
    }
    // Under-apron rails
    addLocalBox(group, w - 2 * inset - legS, 0.06, 0.03, 0, legH - 0.03, -(d / 2 - inset - legS / 2), mats.walnut);
    addLocalBox(group, w - 2 * inset - legS, 0.06, 0.03, 0, legH - 0.03, d / 2 - inset - legS / 2, mats.walnut);
    addLocalBox(group, 0.03, 0.06, d - 2 * inset - legS, -(w / 2 - inset - legS / 2), legH - 0.03, 0, mats.walnut);
    addLocalBox(group, 0.03, 0.06, d - 2 * inset - legS, w / 2 - inset - legS / 2, legH - 0.03, 0, mats.walnut);
  }

  // 7. 소파 -> item_sofa (거실, freestanding, faces North -Z toward TV장)
  {
    const { group, w, d } = createFurnitureGroup("item_sofa", 5600, 8000, 5950, 6900);
    const h = 0.85;
    const legH = 0.08;
    const armW = 0.18;
    const armH = 0.54;
    const backD = 0.22;
    const baseH = 0.22;

    // Legs
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        addLocalBox(group, 0.06, legH, 0.06, sx * (w / 2 - 0.07), legH / 2, sz * (d / 2 - 0.07), mats.walnut);
      }
    }
    // Backrest along South (+Z)
    addLocalBox(group, w, h - legH, backD, 0, legH + (h - legH) / 2, d / 2 - backD / 2, mats.sofaFabric);
    // Left & right armrests
    for (const sx of [-1, 1]) {
      addLocalBox(group, armW, armH, d - backD, sx * (w / 2 - armW / 2), legH + armH / 2, -backD / 2, mats.sofaFabric);
    }
    // Seat base
    const innerW = w - 2 * armW;
    const seatD = d - backD;
    addLocalBox(group, innerW, baseH, seatD, 0, legH + baseH / 2, -backD / 2, mats.sofaFabric);
    // 3 seat cushions + 3 back cushions
    const cushW = (innerW - 0.04) / 3;
    const seatY = legH + baseH;
    for (let i = 0; i < 3; i++) {
      const lx = -innerW / 2 + 0.02 + cushW * (i + 0.5);
      addLocalBox(group, cushW - 0.015, 0.13, seatD - 0.02, lx, seatY + 0.065, -backD / 2, mats.sofaCushion);
      addLocalBox(group, cushW - 0.02, 0.36, 0.16, lx, seatY + 0.13 + 0.18, d / 2 - backD - 0.08, mats.sofaCushion);
    }
  }

  // 8. TV장 -> item_tv (거실, NW corner: -X and -Z walls, faces +Z toward 소파)
  {
    const { group, w, d } = createFurnitureGroup("item_tv", 4965, 6465, 8930, 9380);
    const h = 0.55;
    const legH = 0.12;
    const bodyH = h - legH;
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        addLocalBox(group, 0.045, legH, 0.045, sx * (w / 2 - 0.06), legH / 2, sz * (d / 2 - 0.05), mats.steel);
      }
    }
    // Main cabinet shell
    addLocalBox(group, w, 0.03, d, 0, h - 0.015, 0, mats.walnut);
    addLocalBox(group, w, 0.03, d, 0, legH + 0.015, 0, mats.walnut);
    addLocalBox(group, 0.03, bodyH - 0.06, d, -w / 2 + 0.015, legH + bodyH / 2, 0, mats.walnut);
    addLocalBox(group, 0.03, bodyH - 0.06, d, w / 2 - 0.015, legH + bodyH / 2, 0, mats.walnut);
    addLocalBox(group, w - 0.06, bodyH - 0.06, 0.02, 0, legH + bodyH / 2, -d / 2 + 0.01, mats.walnut);
    // Left & right closed doors, center open shelf
    const sideW = (w - 0.06) * 0.32;
    const midW = (w - 0.06) - 2 * sideW;
    for (const sx of [-1, 1]) {
      addLocalBox(group, sideW - 0.01, bodyH - 0.07, 0.02, sx * (midW / 2 + sideW / 2), legH + bodyH / 2, d / 2 - 0.01, mats.oak);
      addLocalBox(group, 0.025, bodyH - 0.06, d - 0.04, sx * (midW / 2), legH + bodyH / 2, 0, mats.walnut);
    }
    addLocalBox(group, midW - 0.025, 0.025, d - 0.04, 0, legH + bodyH / 2, 0, mats.walnut);
  }

  // 9. 책장 -> item_shelf (서재, SE corner: +Z and +X walls, faces -Z)
  {
    const { group, w, d } = createFurnitureGroup("item_shelf", 11080, 12580, 3765, 4165);
    const h = 1.90;
    const t = 0.03;
    // Outer sides, back (+Z), top, bottom, center divider
    addLocalBox(group, t, h, d, -w / 2 + t / 2, h / 2, 0, mats.oak);
    addLocalBox(group, t, h, d, w / 2 - t / 2, h / 2, 0, mats.oak);
    addLocalBox(group, w - 2 * t, t, d, 0, h - t / 2, 0, mats.oak);
    addLocalBox(group, w - 2 * t, t, d, 0, t / 2, 0, mats.oak);
    addLocalBox(group, w - 2 * t, h - 2 * t, 0.02, 0, h / 2, d / 2 - 0.01, mats.oak);
    addLocalBox(group, t, h - 2 * t, d - 0.02, 0, h / 2, -0.01, mats.oak);
    // 4 horizontal shelves
    const levels = 5;
    for (let i = 1; i < levels; i++) {
      const sy = (h - t) * (i / levels) + t * 0.5;
      addLocalBox(group, w - 2 * t, 0.024, d - 0.02, 0, sy, -0.01, mats.oak);
    }
  }

  // 10. 작업대 -> item_bench (작업실, SW corner: -X and +Z walls)
  {
    const { group, w, d } = createFurnitureGroup("item_bench", 220, 1920, 3765, 4465);
    const h = 0.85;
    const topT = 0.05;
    addLocalBox(group, w, topT, d, 0, h - topT / 2, 0, mats.oak);
    // Steel A/H-frame legs at left and right ends
    const post = 0.05;
    const legH = h - topT;
    const ix = w / 2 - post / 2 - 0.03;
    const iz = d / 2 - post / 2 - 0.03;
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        addLocalBox(group, post, legH, post, sx * ix, legH / 2, sz * iz, mats.steel);
      }
      addLocalBox(group, post, 0.04, d - 0.06, sx * ix, 0.22, 0, mats.steel);
    }
    // Lower storage shelf & top crossbar
    addLocalBox(group, w - 0.12, 0.03, d - 0.10, 0, 0.255, 0, mats.walnut);
    addLocalBox(group, w - 0.12, 0.05, 0.04, 0, legH - 0.025, iz, mats.steel);
    addLocalBox(group, w - 0.12, 0.05, 0.04, 0, legH - 0.025, -iz, mats.steel);
  }

  // 11. 침대 -> item_bed (침실, headboard against North -Z wall)
  {
    const { group, w, d } = createFurnitureGroup("item_bed", 1000, 2500, 6080, 8080);
    const headH = 0.90;
    const headD = 0.08;
    const legH = 0.08;
    const baseH = 0.24;
    const matH = 0.22;

    // Headboard at North (-Z)
    addLocalBox(group, w, headH, headD, 0, headH / 2, -d / 2 + headD / 2, mats.walnut);
    // Feet & bed base
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        addLocalBox(group, 0.06, legH, 0.06, sx * (w / 2 - 0.06), legH / 2, sz * (d / 2 - 0.06), mats.walnut);
      }
    }
    addLocalBox(group, w, baseH, d - headD, 0, legH + baseH / 2, headD / 2, mats.walnut);
    // Mattress
    const matW = w - 0.06;
    const matD = d - headD - 0.04;
    const matTop = legH + baseH + matH;
    addLocalBox(group, matW, matH, matD, 0, legH + baseH + matH / 2, headD / 2, mats.linenLight);
    // Duvet on lower 65% (+Z side)
    const duvetD = matD * 0.64;
    addLocalBox(group, matW, 0.035, duvetD, 0, matTop + 0.0175, d / 2 - 0.02 - duvetD / 2, mats.blanketBlue);
    // Two pillows near headboard (-Z side)
    for (const sx of [-1, 1]) {
      addLocalBox(group, 0.58, 0.10, 0.38, sx * 0.34, matTop + 0.05, -d / 2 + headD + 0.24, mats.warmGray);
    }
  }

  // 12. 옷장 -> item_wardrobe (침실 alcove, NW corner: -X and -Z walls, doors face +Z)
  {
    const { group, w, d } = createFurnitureGroup("item_wardrobe", 3620, 4520, 8780, 9380);
    const h = 2.10;
    const plinthH = 0.06;
    const doorT = 0.024;
    addLocalBox(group, w - 0.04, plinthH, d - 0.04, 0, plinthH / 2, -0.01, mats.seamDark);
    addLocalBox(group, w, h - plinthH, d - doorT, 0, plinthH + (h - plinthH) / 2, -doorT / 2, mats.whiteWood);
    // Two tall doors flush to +d/2
    const gap = 0.01;
    const dw = (w - gap) / 2;
    const dh = h - plinthH - 0.01;
    for (const sx of [-1, 1]) {
      const lx = sx * (dw / 2 + gap / 2);
      addLocalBox(group, dw, dh, doorT, lx, plinthH + dh / 2, d / 2 - doorT / 2, mats.warmGray);
      // Flush vertical grip accents near center seam
      addLocalBox(group, 0.018, 0.42, 0.004, sx * 0.045, 1.05, d / 2 - 0.002, mats.seamDark);
    }
  }

  return scene;
}
