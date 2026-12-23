export function createScene(THREE) {
  const scene = new THREE.Scene();

  // ---- Constants (mm) ----
  const HOUSE_W = 11400;
  const HOUSE_H = 8800;
  const T_EXT = 200;
  const T_INT = 120;
  const H_CEIL = 2400;
  const H_DOOR = 2100;
  const H_WIN_BOT = 900;
  const H_WIN_TOP = 2100;
  const FLOOR_THICK = 50;

  // Primary structural coordinates (mm)
  const X_BATH = 3300;
  const X_CUT = 4200;
  const X_BED = X_CUT + T_EXT / 2; // 4300 (centerline of 200mm step vertical wall)
  const X_KIT = 7600;
  const Y_MID = 3000;
  const Y_CUT = 6500;

  // Diagonal interior wall centerline: (8000, 3000) -> (8900, 8700)
  const DIAG_X1 = 8000;
  const DIAG_Y1 = Y_MID;
  const DIAG_X2 = 8900;
  const DIAG_Y2 = HOUSE_H - T_EXT / 2; // 8700

  // ---- Procedural Canvas Textures ----
  function makeCanvasTexture(drawFn, repeatX = 1, repeatY = 1) {
    if (typeof document === "undefined") return null;
    const canvas = document.createElement("canvas");
    canvas.width = 256;
    canvas.height = 256;
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;
    drawFn(ctx, 256, 256);
    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX, repeatY);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  const oakTex = makeCanvasTexture((ctx, w, h) => {
    ctx.fillStyle = "#cfa77b";
    ctx.fillRect(0, 0, w, h);
    const plankH = 32;
    const shades = ["#c89e72", "#d4ae82", "#c3976b", "#d1a97d"];
    for (let row = 0; row < h / plankH; row++) {
      ctx.fillStyle = shades[row % shades.length];
      ctx.fillRect(0, row * plankH, w, plankH - 1);
      ctx.fillStyle = "rgba(95,62,32,0.16)";
      ctx.fillRect(0, row * plankH + plankH - 1, w, 1);
      const jointX = ((row * 97) % (w - 40)) + 20;
      ctx.fillRect(jointX, row * plankH, 1, plankH);
      ctx.strokeStyle = "rgba(110,72,38,0.08)";
      for (let g = 4; g < plankH; g += 7) {
        ctx.beginPath();
        ctx.moveTo(0, row * plankH + g);
        ctx.lineTo(w, row * plankH + g + ((row % 2) ? 1 : -1));
        ctx.stroke();
      }
    }
  }, 1, 1);

  const walnutTex = makeCanvasTexture((ctx, w, h) => {
    ctx.fillStyle = "#9c7453";
    ctx.fillRect(0, 0, w, h);
    const plankH = 32;
    const shades = ["#966e4e", "#a27a58", "#8f6849", "#9d7554"];
    for (let row = 0; row < h / plankH; row++) {
      ctx.fillStyle = shades[row % shades.length];
      ctx.fillRect(0, row * plankH, w, plankH - 1);
      ctx.fillStyle = "rgba(55,34,18,0.22)";
      ctx.fillRect(0, row * plankH + plankH - 1, w, 1);
      const jointX = ((row * 113 + 35) % (w - 40)) + 20;
      ctx.fillRect(jointX, row * plankH, 1, plankH);
    }
  }, 1, 1);

  const bathTileTex = makeCanvasTexture((ctx, w, h) => {
    ctx.fillStyle = "#cfd6da";
    ctx.fillRect(0, 0, w, h);
    const step = 64;
    for (let y = 0; y < h; y += step) {
      for (let x = 0; x < w; x += step) {
        ctx.fillStyle = ((x + y) / step) % 2 === 0 ? "#dde3e6" : "#d6dde1";
        ctx.fillRect(x + 2, y + 2, step - 4, step - 4);
      }
    }
  }, 1.25, 1.25);

  const entryTileTex = makeCanvasTexture((ctx, w, h) => {
    ctx.fillStyle = "#b8b4ad";
    ctx.fillRect(0, 0, w, h);
    const step = 128;
    for (let y = 0; y < h; y += step) {
      for (let x = 0; x < w; x += step) {
        ctx.fillStyle = ((x + y) / step) % 2 === 0 ? "#c8c4bc" : "#c1bdb5";
        ctx.fillRect(x + 2, y + 2, step - 4, step - 4);
      }
    }
    ctx.fillStyle = "rgba(85,80,75,0.12)";
    for (let i = 0; i < 160; i++) {
      const px = (i * 73) % w;
      const py = (i * 137) % h;
      ctx.fillRect(px, py, 2, 2);
    }
  }, 1, 1);

  const kitchenTileTex = makeCanvasTexture((ctx, w, h) => {
    ctx.fillStyle = "#ccc6bc";
    ctx.fillRect(0, 0, w, h);
    const step = 85;
    for (let y = 0; y < h; y += step) {
      for (let x = 0; x < w; x += step) {
        ctx.fillStyle = "#dfd9ce";
        ctx.fillRect(x + 2, y + 2, step - 3, step - 3);
      }
    }
  }, 1, 1);

  // ---- Materials ----
  const matExtWall = new THREE.MeshStandardMaterial({
    color: 0xf2efe9,
    roughness: 0.88,
    metalness: 0.0
  });
  const matIntWall = new THREE.MeshStandardMaterial({
    color: 0xf6f4ef,
    roughness: 0.9,
    metalness: 0.0
  });
  const matGlass = new THREE.MeshStandardMaterial({
    color: 0xbfe4f8,
    roughness: 0.08,
    metalness: 0.1,
    transparent: true,
    opacity: 0.28,
    depthWrite: false
  });

  const matFloorOak = new THREE.MeshStandardMaterial({
    color: oakTex ? 0xffffff : 0xcfa77b,
    map: oakTex,
    roughness: 0.72
  });
  const matFloorWalnut = new THREE.MeshStandardMaterial({
    color: walnutTex ? 0xffffff : 0x9c7453,
    map: walnutTex,
    roughness: 0.74
  });
  const matFloorBath = new THREE.MeshStandardMaterial({
    color: bathTileTex ? 0xffffff : 0xdbe1e4,
    map: bathTileTex,
    roughness: 0.55
  });
  const matFloorEntry = new THREE.MeshStandardMaterial({
    color: entryTileTex ? 0xffffff : 0xc5c1b9,
    map: entryTileTex,
    roughness: 0.78
  });
  const matFloorKitchen = new THREE.MeshStandardMaterial({
    color: kitchenTileTex ? 0xffffff : 0xdfd9ce,
    map: kitchenTileTex,
    roughness: 0.65
  });

  // Furniture materials
  const matCeramic = new THREE.MeshStandardMaterial({ color: 0xf7f9fb, roughness: 0.22, metalness: 0.05 });
  const matChrome = new THREE.MeshStandardMaterial({ color: 0xd5dade, roughness: 0.2, metalness: 0.85 });
  const matApplianceWhite = new THREE.MeshStandardMaterial({ color: 0xf0f2f4, roughness: 0.35, metalness: 0.08 });
  const matDarkGlass = new THREE.MeshStandardMaterial({ color: 0x242a30, roughness: 0.15, metalness: 0.3 });
  const matStainless = new THREE.MeshStandardMaterial({ color: 0xc2c8ce, roughness: 0.32, metalness: 0.65 });
  const matLightOak = new THREE.MeshStandardMaterial({ color: 0xd4b28c, roughness: 0.65 });
  const matMedWood = new THREE.MeshStandardMaterial({ color: 0xa67c52, roughness: 0.65 });
  const matDarkWood = new THREE.MeshStandardMaterial({ color: 0x6c4d34, roughness: 0.62 });
  const matCounterBase = new THREE.MeshStandardMaterial({ color: 0xe6e2da, roughness: 0.55 });
  const matCounterTop = new THREE.MeshStandardMaterial({ color: 0xd9d5cd, roughness: 0.35 });
  const matSofaFabric = new THREE.MeshStandardMaterial({ color: 0x7b8c82, roughness: 0.92 });
  const matSofaCushion = new THREE.MeshStandardMaterial({ color: 0x87988e, roughness: 0.94 });
  const matMattress = new THREE.MeshStandardMaterial({ color: 0xf4f1ea, roughness: 0.88 });
  const matBlanket = new THREE.MeshStandardMaterial({ color: 0x6f8596, roughness: 0.9 });
  const matPillow = new THREE.MeshStandardMaterial({ color: 0xfaf8f4, roughness: 0.85 });
  const matWardrobe = new THREE.MeshStandardMaterial({ color: 0xedeae3, roughness: 0.55 });
  const matHandle = new THREE.MeshStandardMaterial({ color: 0x484b4f, roughness: 0.4, metalness: 0.6 });

  // ---- Geometry Helpers (plan mm -> Three.js meters) ----
  function addPlanBox(parent, x1, y1, x2, y2, h1, h2, mat, name) {
    const w = (x2 - x1) / 1000;
    const d = (y2 - y1) / 1000;
    const h = (h2 - h1) / 1000;
    if (w <= 0 || d <= 0 || h <= 0) return null;
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    mesh.position.set(
      (x1 + x2) / 2000,
      (h1 + h2) / 2000,
      -(y1 + y2) / 2000
    );
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    if (name) mesh.name = name;
    parent.add(mesh);
    return mesh;
  }

  function addPlanPoly(parent, pointsMM, h1, h2, mat, name, castShadow = true) {
    const shape = new THREE.Shape();
    for (let i = 0; i < pointsMM.length; i++) {
      const px = pointsMM[i][0] / 1000;
      const py = pointsMM[i][1] / 1000;
      if (i === 0) shape.moveTo(px, py);
      else shape.lineTo(px, py);
    }
    shape.closePath();
    const depth = (h2 - h1) / 1000;
    const geom = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false });
    geom.rotateX(-Math.PI / 2);
    geom.translate(0, h1 / 1000, 0);
    const mesh = new THREE.Mesh(geom, mat);
    mesh.castShadow = castShadow;
    mesh.receiveShadow = true;
    if (name) mesh.name = name;
    parent.add(mesh);
    return mesh;
  }

  function addAxisWall(parent, axis, fixed1, fixed2, start, end, openings, mat) {
    const sorted = openings.slice().sort((a, b) => a.start - b.start);
    let cursor = start;

    const placeSpan = (s, e, h1, h2) => {
      if (e <= s || h2 <= h1) return;
      if (axis === "x") {
        addPlanBox(parent, s, fixed1, e, fixed2, h1, h2, mat);
      } else {
        addPlanBox(parent, fixed1, s, fixed2, e, h1, h2, mat);
      }
    };

    const placeGlass = (s, e, h1, h2, glassName) => {
      const mid = (fixed1 + fixed2) / 2;
      const halfG = 6; // 12mm glass pane
      if (axis === "x") {
        const g = addPlanBox(parent, s, mid - halfG, e, mid + halfG, h1, h2, matGlass, glassName);
        if (g) g.castShadow = false;
      } else {
        const g = addPlanBox(parent, mid - halfG, s, mid + halfG, e, h1, h2, matGlass, glassName);
        if (g) g.castShadow = false;
      }
    };

    for (const op of sorted) {
      placeSpan(cursor, op.start, 0, H_CEIL);
      if (op.type === "door") {
        placeSpan(op.start, op.end, H_DOOR, H_CEIL);
      } else if (op.type === "window") {
        placeSpan(op.start, op.end, 0, H_WIN_BOT);
        placeSpan(op.start, op.end, H_WIN_TOP, H_CEIL);
        if (op.glassName) {
          placeGlass(op.start, op.end, H_WIN_BOT, H_WIN_TOP, op.glassName);
        }
      }
      cursor = op.end;
    }
    placeSpan(cursor, end, 0, H_CEIL);
  }

  // ---- Floors (top surface at y = 0, exact L-shaped footprint) ----
  const floorGroup = new THREE.Group();
  floorGroup.name = "floors";
  scene.add(floorGroup);

  const diagXAtY = (y) => DIAG_X1 + ((DIAG_X2 - DIAG_X1) * (y - DIAG_Y1)) / (DIAG_Y2 - DIAG_Y1);
  const xDiagTopOuter = diagXAtY(HOUSE_H);

  // Bathroom floor
  addPlanPoly(floorGroup, [
    [0, 0], [X_BATH, 0], [X_BATH, Y_MID], [0, Y_MID]
  ], -FLOOR_THICK, 0, matFloorBath, "floor_bath", false);

  // Entryway floor
  addPlanPoly(floorGroup, [
    [X_BATH, 0], [X_KIT, 0], [X_KIT, Y_MID], [X_BATH, Y_MID]
  ], -FLOOR_THICK, 0, matFloorEntry, "floor_entry", false);

  // Kitchen floor
  addPlanPoly(floorGroup, [
    [X_KIT, 0], [HOUSE_W, 0], [HOUSE_W, Y_MID], [X_KIT, Y_MID]
  ], -FLOOR_THICK, 0, matFloorKitchen, "floor_kitchen", false);

  // Bedroom floor
  addPlanPoly(floorGroup, [
    [0, Y_MID], [X_BED, Y_MID], [X_BED, Y_CUT], [0, Y_CUT]
  ], -FLOOR_THICK, 0, matFloorOak, "floor_bedroom", false);

  // Living room floor
  addPlanPoly(floorGroup, [
    [X_BED, Y_MID], [DIAG_X1, Y_MID], [xDiagTopOuter, HOUSE_H],
    [X_CUT, HOUSE_H], [X_CUT, Y_CUT], [X_BED, Y_CUT]
  ], -FLOOR_THICK, 0, matFloorOak, "floor_living", false);

  // Study floor
  addPlanPoly(floorGroup, [
    [DIAG_X1, Y_MID], [HOUSE_W, Y_MID], [HOUSE_W, HOUSE_H], [xDiagTopOuter, HOUSE_H]
  ], -FLOOR_THICK, 0, matFloorWalnut, "floor_study", false);

  // ---- Walls ----
  const wallGroup = new THREE.Group();
  wallGroup.name = "walls";
  scene.add(wallGroup);

  // Exterior walls (200mm thick)
  // Bottom exterior wall (y = 0..200) with front entrance door
  addAxisWall(wallGroup, "x", 0, T_EXT, 0, HOUSE_W, [
    { type: "door", start: 5100, end: 6100 }
  ], matExtWall);

  // Right exterior wall (x = 11200..11400, y = 200..8600) with kitchen & study windows
  addAxisWall(wallGroup, "y", HOUSE_W - T_EXT, HOUSE_W, T_EXT, HOUSE_H - T_EXT, [
    { type: "window", start: 900, end: 2000, glassName: "glass_kitchen_right" },
    { type: "window", start: 5200, end: 6500, glassName: "glass_study_right" }
  ], matExtWall);

  // Top exterior wall (y = 8600..8800, x = 4200..11400) with living room window
  addAxisWall(wallGroup, "x", HOUSE_H - T_EXT, HOUSE_H, X_CUT, HOUSE_W, [
    { type: "window", start: 5200, end: 7200, glassName: "glass_living_top" }
  ], matExtWall);

  // Step vertical exterior wall (x = 4200..4400, y = 6300..8600)
  addAxisWall(wallGroup, "y", X_CUT, X_CUT + T_EXT, Y_CUT - T_EXT, HOUSE_H - T_EXT, [], matExtWall);

  // Step horizontal exterior wall (y = 6300..6500, x = 0..4200) with bedroom top window
  addAxisWall(wallGroup, "x", Y_CUT - T_EXT, Y_CUT, 0, X_CUT, [
    { type: "window", start: 1500, end: 2700, glassName: "glass_bedroom_top" }
  ], matExtWall);

  // Left exterior wall (x = 0..200, y = 200..6300) with bedroom left window
  addAxisWall(wallGroup, "y", 0, T_EXT, T_EXT, Y_CUT - T_EXT, [
    { type: "window", start: 3900, end: 5300, glassName: "glass_bedroom_left" }
  ], matExtWall);

  // Interior walls (120mm thick)
  const hInt = T_INT / 2; // 60mm

  // Main horizontal interior wall (y = 2940..3060, x = 200..11200)
  addAxisWall(wallGroup, "x", Y_MID - hInt, Y_MID + hInt, T_EXT, HOUSE_W - T_EXT, [
    { type: "door", start: 5450, end: 6550 },
    { type: "door", start: 9250, end: 10150 }
  ], matIntWall);

  // Bathroom / Entryway vertical interior wall (x = 3240..3360, y = 200..2940)
  addAxisWall(wallGroup, "y", X_BATH - hInt, X_BATH + hInt, T_EXT, Y_MID - hInt, [
    { type: "door", start: 1200, end: 2000 }
  ], matIntWall);

  // Entryway / Kitchen vertical interior wall (x = 7540..7660, y = 200..2940)
  addAxisWall(wallGroup, "y", X_KIT - hInt, X_KIT + hInt, T_EXT, Y_MID - hInt, [
    { type: "door", start: 1500, end: 2400 }
  ], matIntWall);

  // Bedroom / Living room vertical interior wall (x = 4240..4360, y = 3060..6300)
  addAxisWall(wallGroup, "y", X_BED - hInt, X_BED + hInt, Y_MID + hInt, Y_CUT - T_EXT, [
    { type: "door", start: 4100, end: 5000 }
  ], matIntWall);

  // Diagonal interior wall between Living room & Study (clipped flush at y = 3060 and y = 8600)
  const diagDx = DIAG_X2 - DIAG_X1;
  const diagDy = DIAG_Y2 - DIAG_Y1;
  const diagLen = Math.hypot(diagDx, diagDy);
  const diagHalfHoriz = (hInt * diagLen) / diagDy;
  const yDiagBot = Y_MID + hInt; // 3060
  const yDiagTop = HOUSE_H - T_EXT; // 8600
  const xDiagBotC = diagXAtY(yDiagBot);
  const xDiagTopC = diagXAtY(yDiagTop);

  addPlanPoly(wallGroup, [
    [xDiagBotC - diagHalfHoriz, yDiagBot],
    [xDiagBotC + diagHalfHoriz, yDiagBot],
    [xDiagTopC + diagHalfHoriz, yDiagTop],
    [xDiagTopC - diagHalfHoriz, yDiagTop]
  ], 0, H_CEIL, matIntWall, "wall_diagonal");

  // ---- Furniture (11 named groups, strictly within their plan bounding boxes) ----

  // 1. Bathtub: item_bath (200..1800, 200..950)
  const itemBath = new THREE.Group();
  itemBath.name = "item_bath";
  addPlanBox(itemBath, 200, 200, 1800, 950, 0, 110, matCeramic);
  addPlanBox(itemBath, 200, 200, 320, 950, 110, 550, matCeramic);
  addPlanBox(itemBath, 1700, 200, 1800, 950, 110, 550, matCeramic);
  addPlanBox(itemBath, 320, 200, 1700, 290, 110, 550, matCeramic);
  addPlanBox(itemBath, 320, 860, 1700, 950, 110, 550, matCeramic);
  addPlanBox(itemBath, 230, 530, 285, 620, 550, 620, matChrome);
  addPlanBox(itemBath, 265, 560, 395, 590, 595, 620, matChrome);
  scene.add(itemBath);

  // 2. Washer: item_washer (2590..3240, 2240..2940)
  const itemWasher = new THREE.Group();
  itemWasher.name = "item_washer";
  addPlanBox(itemWasher, 2590, 2270, 3240, 2940, 0, 850, matApplianceWhite);
  addPlanBox(itemWasher, 2590, 2240, 3240, 2270, 680, 850, matApplianceWhite);
  addPlanBox(itemWasher, 2590, 2256, 3240, 2270, 0, 680, matApplianceWhite);
  addPlanBox(itemWasher, 2630, 2240, 2800, 2246, 725, 815, matStainless);
  const drumRing = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.21, 0.028, 28), matChrome);
  drumRing.rotation.x = Math.PI / 2;
  drumRing.position.set(2.915, 0.41, -2.256);
  drumRing.castShadow = true;
  drumRing.receiveShadow = true;
  itemWasher.add(drumRing);
  const drumGlass = new THREE.Mesh(new THREE.CylinderGeometry(0.165, 0.165, 0.016, 28), matDarkGlass);
  drumGlass.rotation.x = Math.PI / 2;
  drumGlass.position.set(2.915, 0.41, -2.248);
  itemWasher.add(drumGlass);
  const washDial = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.012, 18), matChrome);
  washDial.rotation.x = Math.PI / 2;
  washDial.position.set(2.95, 0.765, -2.246);
  itemWasher.add(washDial);
  scene.add(itemWasher);

  // 3. Shoe cabinet: item_shoes (3360..4660, 2540..2940)
  const itemShoes = new THREE.Group();
  itemShoes.name = "item_shoes";
  addPlanBox(itemShoes, 3360, 2560, 4660, 2940, 0, 1015, matLightOak);
  addPlanBox(itemShoes, 3360, 2540, 4660, 2940, 1015, 1050, matMedWood);
  for (let i = 0; i < 3; i++) {
    const dx1 = 3370 + i * 430;
    const dx2 = dx1 + 420;
    addPlanBox(itemShoes, dx1, 2546, dx2, 2560, 40, 1005, matLightOak);
    addPlanBox(itemShoes, (dx1 + dx2) / 2 - 50, 2540, (dx1 + dx2) / 2 + 50, 2546, 910, 930, matHandle);
  }
  scene.add(itemShoes);

  // 4. Kitchen counter: item_counter (8300..11200, 200..800)
  const itemCounter = new THREE.Group();
  itemCounter.name = "item_counter";
  addPlanBox(itemCounter, 8300, 200, 11200, 780, 0, 810, matCounterBase);
  addPlanBox(itemCounter, 8300, 200, 11200, 800, 810, 850, matCounterTop);
  // Cabinet door panels facing north (y = 780..796)
  for (let i = 0; i < 4; i++) {
    const cx1 = 8315 + i * 720;
    const cx2 = cx1 + 705;
    addPlanBox(itemCounter, cx1, 780, cx2, 794, 70, 790, matCounterBase);
    addPlanBox(itemCounter, cx1 + 270, 794, cx1 + 430, 800, 720, 740, matHandle);
  }
  // Induction cooktop on left side
  addPlanBox(itemCounter, 8550, 280, 9200, 720, 850, 862, matDarkGlass);
  // Sink basin + faucet on right side
  addPlanBox(itemCounter, 10050, 280, 10850, 720, 850, 860, matStainless);
  addPlanBox(itemCounter, 10430, 225, 10470, 265, 850, 1070, matChrome);
  addPlanBox(itemCounter, 10438, 250, 10462, 420, 1045, 1070, matChrome);
  scene.add(itemCounter);

  // 5. Refrigerator: item_fridge (10400..11200, 2190..2940)
  const itemFridge = new THREE.Group();
  itemFridge.name = "item_fridge";
  addPlanBox(itemFridge, 10400, 2230, 11200, 2940, 0, 1850, matStainless);
  addPlanBox(itemFridge, 10405, 2205, 10795, 2230, 720, 1840, matStainless);
  addPlanBox(itemFridge, 10805, 2205, 11195, 2230, 720, 1840, matStainless);
  addPlanBox(itemFridge, 10405, 2205, 11195, 2230, 30, 705, matStainless);
  addPlanBox(itemFridge, 10760, 2190, 10782, 2205, 820, 1280, matHandle);
  addPlanBox(itemFridge, 10818, 2190, 10840, 2205, 820, 1280, matHandle);
  addPlanBox(itemFridge, 10640, 2190, 10960, 2205, 625, 650, matHandle);
  scene.add(itemFridge);

  // 6. Dining table: item_table (6000..7600, 5000..5900)
  const itemTable = new THREE.Group();
  itemTable.name = "item_table";
  addPlanBox(itemTable, 6000, 5000, 7600, 5900, 705, 750, matMedWood);
  addPlanBox(itemTable, 6060, 5060, 7540, 5840, 645, 705, matDarkWood);
  const legPos = [
    [6020, 5020],
    [7520, 5020],
    [6020, 5820],
    [7520, 5820]
  ];
  for (const [lx, ly] of legPos) {
    addPlanBox(itemTable, lx, ly, lx + 60, ly + 60, 0, 705, matDarkWood);
  }
  scene.add(itemTable);

  // 7. Sofa: item_sofa (4400..5250, 6600..8400)
  const itemSofa = new THREE.Group();
  itemSofa.name = "item_sofa";
  const sofaFeet = [
    [4430, 6630],
    [5160, 6630],
    [4430, 8310],
    [5160, 8310]
  ];
  for (const [fx, fy] of sofaFeet) {
    addPlanBox(itemSofa, fx, fy, fx + 60, fy + 60, 0, 80, matDarkWood);
  }
  addPlanBox(itemSofa, 4400, 6600, 5250, 8400, 80, 260, matSofaFabric);
  addPlanBox(itemSofa, 4400, 6600, 4620, 8400, 260, 800, matSofaFabric);
  addPlanBox(itemSofa, 4400, 6600, 5250, 6760, 260, 600, matSofaFabric);
  addPlanBox(itemSofa, 4400, 8240, 5250, 8400, 260, 600, matSofaFabric);
  for (let i = 0; i < 3; i++) {
    const sy1 = 6766 + i * 490;
    const sy2 = sy1 + 482;
    addPlanBox(itemSofa, 4620, sy1, 5245, sy2, 260, 420, matSofaCushion);
    addPlanBox(itemSofa, 4620, sy1 + 6, 4780, sy2 - 6, 420, 780, matSofaCushion);
  }
  scene.add(itemSofa);

  // 8. Bed: item_bed (200..2200, 4400..5900)
  const itemBed = new THREE.Group();
  itemBed.name = "item_bed";
  const bedLegs = [
    [220, 4420],
    [2120, 4420],
    [220, 5820],
    [2120, 5820]
  ];
  for (const [bx, by] of bedLegs) {
    addPlanBox(itemBed, bx, by, bx + 60, by + 60, 0, 120, matDarkWood);
  }
  addPlanBox(itemBed, 200, 4400, 2200, 5900, 120, 300, matMedWood);
  addPlanBox(itemBed, 200, 4400, 280, 5900, 300, 950, matMedWood);
  addPlanBox(itemBed, 280, 4430, 2160, 5870, 300, 500, matMattress);
  addPlanBox(itemBed, 880, 4420, 2170, 5880, 500, 540, matBlanket);
  addPlanBox(itemBed, 310, 4520, 680, 5100, 500, 610, matPillow);
  addPlanBox(itemBed, 310, 5200, 680, 5780, 500, 610, matPillow);
  scene.add(itemBed);

  // 9. Wardrobe: item_wardrobe (1800..3600, 3060..3660)
  const itemWardrobe = new THREE.Group();
  itemWardrobe.name = "item_wardrobe";
  addPlanBox(itemWardrobe, 1800, 3060, 3600, 3632, 0, 2000, matWardrobe);
  for (let i = 0; i < 4; i++) {
    const wx1 = 1805 + i * 448;
    const wx2 = wx1 + 442;
    addPlanBox(itemWardrobe, wx1, 3632, wx2, 3650, 50, 1980, matWardrobe);
    const hx = i % 2 === 0 ? wx2 - 35 : wx1 + 25;
    addPlanBox(itemWardrobe, hx, 3650, hx + 12, 3660, 900, 1180, matHandle);
  }
  scene.add(itemWardrobe);

  // 10. Desk: item_desk (10450..11200, 5100..6700)
  const itemDesk = new THREE.Group();
  itemDesk.name = "item_desk";
  addPlanBox(itemDesk, 10450, 5100, 11200, 6700, 710, 750, matDarkWood);
  addPlanBox(itemDesk, 10480, 6640, 11180, 6680, 0, 710, matDarkWood);
  addPlanBox(itemDesk, 10480, 5120, 11180, 5540, 0, 710, matMedWood);
  addPlanBox(itemDesk, 11150, 5540, 11190, 6640, 260, 710, matDarkWood);
  for (let i = 0; i < 3; i++) {
    const dh1 = 60 + i * 210;
    const dh2 = dh1 + 195;
    addPlanBox(itemDesk, 10465, 5132, 10480, 5528, dh1, dh2, matLightOak);
    addPlanBox(itemDesk, 10455, 5280, 10465, 5380, (dh1 + dh2) / 2 - 10, (dh1 + dh2) / 2 + 10, matHandle);
  }
  scene.add(itemDesk);

  // 11. Bookshelf: item_shelf (9400..10900, 8200..8600)
  const itemShelf = new THREE.Group();
  itemShelf.name = "item_shelf";
  addPlanBox(itemShelf, 9400, 8580, 10900, 8600, 0, 1900, matDarkWood);
  addPlanBox(itemShelf, 9400, 8200, 9435, 8580, 0, 1900, matDarkWood);
  addPlanBox(itemShelf, 10865, 8200, 10900, 8580, 0, 1900, matDarkWood);
  addPlanBox(itemShelf, 9890, 8210, 9920, 8580, 60, 1870, matDarkWood);
  addPlanBox(itemShelf, 10380, 8210, 10410, 8580, 60, 1870, matDarkWood);
  const shelfHeights = [
    [0, 60], [390, 420], [750, 780], [1110, 1140], [1470, 1500], [1870, 1900]
  ];
  for (const [sh1, sh2] of shelfHeights) {
    addPlanBox(itemShelf, 9435, 8200, 10865, 8580, sh1, sh2, matMedWood);
  }
  // Neat book rows inside shelf bays
  const bookMats = [
    new THREE.MeshStandardMaterial({ color: 0x3f5d75, roughness: 0.8 }),
    new THREE.MeshStandardMaterial({ color: 0x8f4e45, roughness: 0.8 }),
    new THREE.MeshStandardMaterial({ color: 0x5c7457, roughness: 0.8 }),
    new THREE.MeshStandardMaterial({ color: 0xb7904d, roughness: 0.8 })
  ];
  const bays = [
    [9455, 9870],
    [9940, 10360],
    [10430, 10845]
  ];
  const levelTops = [60, 420, 780, 1140, 1500];
  for (let l = 0; l < levelTops.length; l++) {
    for (let b = 0; b < bays.length; b++) {
      const [bx1, bx2] = bays[b];
      const baseH = levelTops[l];
      const span = bx2 - bx1;
      const fillStart = bx1 + ((l + b) % 2) * 35;
      const fillEnd = bx2 - ((l * 2 + b) % 3) * 30;
      const chunks = 3;
      const step = (fillEnd - fillStart) / chunks;
      for (let c = 0; c < chunks; c++) {
        const cx1 = fillStart + c * step;
        const cx2 = cx1 + step - 8;
        if (cx2 <= cx1 || cx2 > bx2 || span <= 0) continue;
        const bh = 210 + ((l * 3 + b * 5 + c * 7) % 70);
        addPlanBox(itemShelf, cx1, 8290, cx2, 8560, baseH, baseH + bh, bookMats[(l + b + c) % bookMats.length]);
      }
    }
  }
  scene.add(itemShelf);

  // ---- Lighting (Three.js Lights only) ----
  const hemiLight = new THREE.HemisphereLight(0xfffaf0, 0xd4cbc0, 0.95);
  hemiLight.position.set(5.7, 10, -4.4);
  scene.add(hemiLight);

  const sunLight = new THREE.DirectionalLight(0xfff6e5, 1.3);
  sunLight.position.set(16, 20, 10);
  sunLight.target.position.set(5.7, 0, -4.4);
  sunLight.castShadow = true;
  sunLight.shadow.mapSize.set(2048, 2048);
  sunLight.shadow.camera.near = 2;
  sunLight.shadow.camera.far = 45;
  sunLight.shadow.camera.left = -12;
  sunLight.shadow.camera.right = 12;
  sunLight.shadow.camera.top = 12;
  sunLight.shadow.camera.bottom = -12;
  sunLight.shadow.bias = -0.0005;
  scene.add(sunLight);
  scene.add(sunLight.target);

  const fillLight = new THREE.DirectionalLight(0xdce8ff, 0.45);
  fillLight.position.set(-8, 12, -16);
  fillLight.target.position.set(5.7, 0, -4.4);
  scene.add(fillLight);
  scene.add(fillLight.target);

  const roomLights = [
    [6.3, 2.2, -6.2, 1.4],  // Living room
    [2.3, 2.2, -4.8, 1.1],  // Bedroom
    [9.8, 2.2, -5.8, 1.1],  // Study
    [5.5, 2.2, -1.6, 1.0],  // Entryway
    [9.5, 2.2, -1.6, 1.1],  // Kitchen
    [1.7, 2.2, -1.6, 0.9]   // Bathroom
  ];
  for (const [lx, ly, lz, intensity] of roomLights) {
    const pt = new THREE.PointLight(0xfff3de, intensity, 8, 2);
    pt.position.set(lx, ly, lz);
    scene.add(pt);
  }

  return scene;
}
