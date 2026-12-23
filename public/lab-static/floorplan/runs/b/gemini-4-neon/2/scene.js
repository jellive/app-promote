export function createScene(THREE) {
  const scene = new THREE.Scene();

  // Architectural constants (meters)
  const H = 2.6;          // ceiling height (2600 mm)
  const DOOR_H = 2.1;     // door head height (2100 mm)
  const WIN_SILL = 0.9;   // window sill height (900 mm)
  const WIN_HEAD = 2.1;   // window head height (2100 mm)
  const EXT_T = 0.24;     // exterior wall thickness (240 mm)
  const INT_T = 0.14;     // interior wall thickness (140 mm)
  const INT_HALF = INT_T / 2;
  const FLOOR_T = 0.12;

  // Overall footprint & key grid coordinates (meters)
  const W_TOTAL = 14.2;
  const D_TOTAL = 7.6;
  const X_ENTRY_OUT = 8.6;
  const X_ENTRY_IN = X_ENTRY_OUT - EXT_T;         // 8.36
  const X_ENTRY_MID = X_ENTRY_OUT - EXT_T / 2;    // 8.48
  const Y_STEP_OUT = 1.8;
  const Y_STEP_IN = Y_STEP_OUT + EXT_T;           // 2.04

  const Y_MID = 4.2;
  const Y_MID_BOT = Y_MID - INT_HALF;             // 4.13
  const Y_MID_TOP = Y_MID + INT_HALF;             // 4.27

  const X_BED_LIV = 4.7;
  const X_BED_LIV_L = X_BED_LIV - INT_HALF;       // 4.63
  const X_BED_LIV_R = X_BED_LIV + INT_HALF;       // 4.77

  const X_STOR_BATH = 11.6;
  const X_STOR_BATH_L = X_STOR_BATH - INT_HALF;   // 11.53
  const X_STOR_BATH_R = X_STOR_BATH + INT_HALF;   // 11.67

  // Lighting (Three.js Light objects only)
  const hemiLight = new THREE.HemisphereLight(0xfffaf0, 0xd4cec4, 0.85);
  hemiLight.position.set(7.1, 10, -3.8);
  scene.add(hemiLight);

  const ambientLight = new THREE.AmbientLight(0xffffff, 0.35);
  scene.add(ambientLight);

  const sunLight = new THREE.DirectionalLight(0xfff6e8, 1.05);
  sunLight.position.set(16, 20, 8);
  scene.add(sunLight);

  const fillLight = new THREE.DirectionalLight(0xe6f0ff, 0.45);
  fillLight.position.set(-8, 14, -14);
  scene.add(fillLight);

  // Materials
  const extWallMat = new THREE.MeshStandardMaterial({
    color: 0xeae6de,
    roughness: 0.85,
    metalness: 0.0,
  });
  const intWallMat = new THREE.MeshStandardMaterial({
    color: 0xf6f3ed,
    roughness: 0.82,
    metalness: 0.0,
  });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0xbce0ff,
    transparent: true,
    opacity: 0.28,
    roughness: 0.08,
    metalness: 0.05,
    depthWrite: false,
  });
  const floorEdgeMat = new THREE.MeshStandardMaterial({
    color: 0xc2bcb2,
    roughness: 0.9,
    metalness: 0.0,
  });

  // Procedural floor texture mapped to full footprint [0..14.2] x [0..7.6]
  function createFloorMaterial() {
    if (typeof document === "undefined") {
      return new THREE.MeshStandardMaterial({
        color: 0xd8c3a5,
        roughness: 0.72,
        metalness: 0.0,
      });
    }
    const cw = 1420;
    const ch = 760;
    const canvas = document.createElement("canvas");
    canvas.width = cw;
    canvas.height = ch;
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      return new THREE.MeshStandardMaterial({
        color: 0xd8c3a5,
        roughness: 0.72,
        metalness: 0.0,
      });
    }

    const toX = (m) => (m / W_TOTAL) * cw;
    const toY = (m) => (1 - m / D_TOTAL) * ch;

    // Base warm oak wood plank floor (bedroom, small room, living room, kitchen)
    ctx.fillStyle = "#d9c1a0";
    ctx.fillRect(0, 0, cw, ch);

    const plankH = 16;
    const plankW = 110;
    for (let row = 0; row * plankH < ch; row++) {
      const y = row * plankH;
      const offset = (row % 3) * 37;
      for (let x = -offset; x < cw; x += plankW) {
        const shade = ((row * 17 + Math.floor(x / plankW) * 29) % 15) - 7;
        const r = 217 + shade;
        const g = 192 + shade;
        const b = 158 + Math.floor(shade * 0.8);
        ctx.fillStyle = `rgb(${r},${g},${b})`;
        ctx.fillRect(x, y, plankW - 1, plankH - 1);
      }
      ctx.fillStyle = "rgba(120, 92, 60, 0.16)";
      ctx.fillRect(0, y + plankH - 1, cw, 1);
    }

    // Helper for tiled rooms
    function drawTiledPolygon(points, baseHex, groutHex, tileSizeM) {
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(toX(points[0][0]), toY(points[0][1]));
      for (let i = 1; i < points.length; i++) {
        ctx.lineTo(toX(points[i][0]), toY(points[i][1]));
      }
      ctx.closePath();
      ctx.clip();

      ctx.fillStyle = baseHex;
      ctx.fillRect(0, 0, cw, ch);

      const stepPx = (tileSizeM / W_TOTAL) * cw;
      ctx.strokeStyle = groutHex;
      ctx.lineWidth = 1.2;
      for (let gx = 0; gx <= cw; gx += stepPx) {
        ctx.beginPath();
        ctx.moveTo(gx, 0);
        ctx.lineTo(gx, ch);
        ctx.stroke();
      }
      for (let gy = 0; gy <= ch; gy += stepPx) {
        ctx.beginPath();
        ctx.moveTo(0, gy);
        ctx.lineTo(cw, gy);
        ctx.stroke();
      }
      ctx.restore();
    }

    // Entryway (현관) warm stone tile
    drawTiledPolygon(
      [
        [3.0, 0.0],
        [X_ENTRY_OUT, 0.0],
        [X_ENTRY_OUT, Y_MID],
        [3.9, Y_MID],
      ],
      "#d4d0c8",
      "rgba(110, 106, 98, 0.35)",
      0.45
    );

    // Storage (창고) neutral utility tile
    drawTiledPolygon(
      [
        [X_ENTRY_MID, Y_STEP_OUT],
        [X_STOR_BATH, Y_STEP_OUT],
        [X_STOR_BATH, Y_MID],
        [X_ENTRY_MID, Y_MID],
      ],
      "#cbc9c4",
      "rgba(105, 105, 105, 0.3)",
      0.4
    );

    // Bathroom (욕실) light cool ceramic tile
    drawTiledPolygon(
      [
        [X_STOR_BATH, Y_STEP_OUT],
        [W_TOTAL, Y_STEP_OUT],
        [W_TOTAL, Y_MID],
        [X_STOR_BATH, Y_MID],
      ],
      "#dce4e8",
      "rgba(120, 138, 148, 0.38)",
      0.3
    );

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = THREE.ClampToEdgeWrapping;
    tex.wrapT = THREE.ClampToEdgeWrapping;
    tex.anisotropy = 4;
    return new THREE.MeshStandardMaterial({
      map: tex,
      roughness: 0.72,
      metalness: 0.0,
    });
  }

  // Floor (L-shaped slab with top surface at y = 0)
  const floorShape = new THREE.Shape();
  floorShape.moveTo(0, 0);
  floorShape.lineTo(X_ENTRY_OUT, 0);
  floorShape.lineTo(X_ENTRY_OUT, Y_STEP_OUT);
  floorShape.lineTo(W_TOTAL, Y_STEP_OUT);
  floorShape.lineTo(W_TOTAL, D_TOTAL);
  floorShape.lineTo(0, D_TOTAL);
  floorShape.closePath();

  const floorGeo = new THREE.ExtrudeGeometry(floorShape, {
    depth: FLOOR_T,
    bevelEnabled: false,
  });
  const floorUv = floorGeo.attributes.uv;
  for (let i = 0; i < floorUv.count; i++) {
    floorUv.setXY(i, floorUv.getX(i) / W_TOTAL, floorUv.getY(i) / D_TOTAL);
  }
  floorGeo.rotateX(-Math.PI / 2);
  floorGeo.translate(0, -FLOOR_T, 0);

  const floorMesh = new THREE.Mesh(floorGeo, [createFloorMaterial(), floorEdgeMat]);
  floorMesh.name = "floor";
  scene.add(floorMesh);

  // Wall building helpers
  const wallsGroup = new THREE.Group();
  wallsGroup.name = "walls";
  scene.add(wallsGroup);

  function addBox(parent, x0, x1, yPlan0, yPlan1, h0, h1, mat, name) {
    const w = x1 - x0;
    const h = h1 - h0;
    const d = yPlan1 - yPlan0;
    if (w <= 0 || h <= 0 || d <= 0) return null;
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    mesh.position.set((x0 + x1) / 2, (h0 + h1) / 2, -(yPlan0 + yPlan1) / 2);
    if (name) mesh.name = name;
    parent.add(mesh);
    return mesh;
  }

  // Axis-aligned horizontal wall (along X) with openings
  // opening: { start, end, bottom, top, glassName? }
  function addHorizontalWall(yPlan0, yPlan1, xStart, xEnd, openings, mat) {
    const sorted = [...openings].sort((a, b) => a.start - b.start);
    let cursor = xStart;
    const yMid = (yPlan0 + yPlan1) / 2;
    for (const op of sorted) {
      if (op.start > cursor) {
        addBox(wallsGroup, cursor, op.start, yPlan0, yPlan1, 0, H, mat);
      }
      if (op.bottom > 0) {
        addBox(wallsGroup, op.start, op.end, yPlan0, yPlan1, 0, op.bottom, mat);
      }
      if (op.top < H) {
        addBox(wallsGroup, op.start, op.end, yPlan0, yPlan1, op.top, H, mat);
      }
      if (op.glassName) {
        addBox(
          scene,
          op.start,
          op.end,
          yMid - 0.008,
          yMid + 0.008,
          op.bottom,
          op.top,
          glassMat,
          op.glassName
        );
      }
      cursor = op.end;
    }
    if (cursor < xEnd) {
      addBox(wallsGroup, cursor, xEnd, yPlan0, yPlan1, 0, H, mat);
    }
  }

  // Axis-aligned vertical wall (along Y_plan) with openings
  function addVerticalWall(x0, x1, yStart, yEnd, openings, mat) {
    const sorted = [...openings].sort((a, b) => a.start - b.start);
    let cursor = yStart;
    const xMid = (x0 + x1) / 2;
    for (const op of sorted) {
      if (op.start > cursor) {
        addBox(wallsGroup, x0, x1, cursor, op.start, 0, H, mat);
      }
      if (op.bottom > 0) {
        addBox(wallsGroup, x0, x1, op.start, op.end, 0, op.bottom, mat);
      }
      if (op.top < H) {
        addBox(wallsGroup, x0, x1, op.start, op.end, op.top, H, mat);
      }
      if (op.glassName) {
        addBox(
          scene,
          xMid - 0.008,
          xMid + 0.008,
          op.start,
          op.end,
          op.bottom,
          op.top,
          glassMat,
          op.glassName
        );
      }
      cursor = op.end;
    }
    if (cursor < yEnd) {
      addBox(wallsGroup, x0, x1, cursor, yEnd, 0, H, mat);
    }
  }

  // Slanted interior wall clipped cleanly to [yMin, yMax] with exact perpendicular thickness
  function addSlantedWall(x0, y0, x1, y1, yMin, yMax, thickness, mat) {
    const dx = x1 - x0;
    const dy = y1 - y0;
    const len = Math.hypot(dx, dy);
    const xAt = (y) => x0 + ((y - y0) * dx) / dy;
    const hx = (thickness * 0.5 * len) / Math.abs(dy);

    const shape = new THREE.Shape();
    shape.moveTo(xAt(yMin) - hx, yMin);
    shape.lineTo(xAt(yMin) + hx, yMin);
    shape.lineTo(xAt(yMax) + hx, yMax);
    shape.lineTo(xAt(yMax) - hx, yMax);
    shape.closePath();

    const geo = new THREE.ExtrudeGeometry(shape, {
      depth: H,
      bevelEnabled: false,
    });
    geo.rotateX(-Math.PI / 2);
    const mesh = new THREE.Mesh(geo, mat);
    wallsGroup.add(mesh);
  }

  // ---------------- EXTERIOR WALLS (240 mm) ----------------

  // 1. Left exterior wall: x in [0, 0.24], y_plan in [0, 7.60]
  addVerticalWall(
    0,
    EXT_T,
    0,
    D_TOTAL,
    [
      { start: 1.5, end: 2.9, bottom: WIN_SILL, top: WIN_HEAD, glassName: "glass_small_room" },
      { start: 5.2, end: 6.6, bottom: WIN_SILL, top: WIN_HEAD, glassName: "glass_bedroom" },
    ],
    extWallMat
  );

  // 2. Top exterior wall: y_plan in [7.36, 7.60], x in [0.24, 13.96]
  addHorizontalWall(
    D_TOTAL - EXT_T,
    D_TOTAL,
    EXT_T,
    W_TOTAL - EXT_T,
    [
      { start: 5.85, end: 8.25, bottom: WIN_SILL, top: WIN_HEAD, glassName: "glass_living" },
      { start: 11.4, end: 12.9, bottom: WIN_SILL, top: WIN_HEAD, glassName: "glass_kitchen" },
    ],
    extWallMat
  );

  // 3. Right exterior wall: x in [13.96, 14.20], y_plan in [1.80, 7.60]
  addVerticalWall(
    W_TOTAL - EXT_T,
    W_TOTAL,
    Y_STEP_OUT,
    D_TOTAL,
    [
      { start: 2.7, end: 3.5, bottom: WIN_SILL, top: WIN_HEAD, glassName: "glass_bath" },
    ],
    extWallMat
  );

  // 4. Bottom exterior wall of storage & bathroom: y_plan in [1.80, 2.04], x in [8.60, 13.96]
  addHorizontalWall(Y_STEP_OUT, Y_STEP_IN, X_ENTRY_OUT, W_TOTAL - EXT_T, [], extWallMat);

  // 5. Right exterior wall of entryway: x in [8.36, 8.60], y_plan in [0, 2.04]
  addVerticalWall(X_ENTRY_IN, X_ENTRY_OUT, 0, Y_STEP_IN, [], extWallMat);

  // 6. Bottom exterior wall of small room & entryway: y_plan in [0, 0.24], x in [0.24, 8.36]
  addHorizontalWall(
    0,
    EXT_T,
    EXT_T,
    X_ENTRY_IN,
    [{ start: 5.1, end: 6.1, bottom: 0, top: DOOR_H }],
    extWallMat
  );

  // ---------------- INTERIOR WALLS (140 mm) ----------------

  // 1. Main horizontal interior wall: y_plan in [4.13, 4.27], x in [0.24, 13.96]
  addHorizontalWall(
    Y_MID_BOT,
    Y_MID_TOP,
    EXT_T,
    W_TOTAL - EXT_T,
    [
      { start: 1.35, end: 2.25, bottom: 0, top: DOOR_H },   // small room <-> bedroom
      { start: 5.9, end: 7.0, bottom: 0, top: DOOR_H },     // entryway <-> living room
      { start: 10.2, end: 11.1, bottom: 0, top: DOOR_H },   // storage <-> kitchen
      { start: 12.45, end: 13.25, bottom: 0, top: DOOR_H }, // bathroom <-> kitchen
    ],
    intWallMat
  );

  // 2. Bedroom <-> Living room vertical wall: x in [4.63, 4.77], y_plan in [4.27, 7.36]
  addVerticalWall(
    X_BED_LIV_L,
    X_BED_LIV_R,
    Y_MID_TOP,
    D_TOTAL - EXT_T,
    [{ start: 5.2, end: 6.1, bottom: 0, top: DOOR_H }],
    intWallMat
  );

  // 3. Entryway <-> Storage vertical wall: x in [8.41, 8.55], y_plan in [2.04, 4.13]
  addVerticalWall(
    X_ENTRY_MID - INT_HALF,
    X_ENTRY_MID + INT_HALF,
    Y_STEP_IN,
    Y_MID_BOT,
    [{ start: 2.65, end: 3.55, bottom: 0, top: DOOR_H }],
    intWallMat
  );

  // 4. Storage <-> Bathroom vertical wall: x in [11.53, 11.67], y_plan in [2.04, 4.13]
  addVerticalWall(X_STOR_BATH_L, X_STOR_BATH_R, Y_STEP_IN, Y_MID_BOT, [], intWallMat);

  // 5. Small room <-> Entryway slanted wall: centerline (3.00, 0.12) -> (3.90, 4.20)
  addSlantedWall(3.0, EXT_T / 2, 3.9, Y_MID, EXT_T, Y_MID_BOT, INT_T, intWallMat);

  // 6. Living room <-> Kitchen slanted wall: centerline (8.90, 7.48) -> (9.70, 4.20)
  addSlantedWall(8.9, D_TOTAL - EXT_T / 2, 9.7, Y_MID, Y_MID_TOP, D_TOTAL - EXT_T, INT_T, intWallMat);

  // ---------------- FURNITURE HELPERS & MATERIALS ----------------

  const matWoodLight = new THREE.MeshStandardMaterial({ color: 0xc9a374, roughness: 0.65 });
  const matWoodMid = new THREE.MeshStandardMaterial({ color: 0xa67c52, roughness: 0.62 });
  const matWoodDark = new THREE.MeshStandardMaterial({ color: 0x6f5138, roughness: 0.6 });
  const matWhiteCab = new THREE.MeshStandardMaterial({ color: 0xf0ede6, roughness: 0.55 });
  const matStoneTop = new THREE.MeshStandardMaterial({ color: 0xe6e3dc, roughness: 0.35 });
  const matPorcelain = new THREE.MeshStandardMaterial({ color: 0xf7f9fb, roughness: 0.22 });
  const matMetal = new THREE.MeshStandardMaterial({ color: 0xb8bfc7, roughness: 0.32, metalness: 0.65 });
  const matSteelDark = new THREE.MeshStandardMaterial({ color: 0x454a52, roughness: 0.35, metalness: 0.55 });
  const matScreen = new THREE.MeshStandardMaterial({ color: 0x1a1e24, roughness: 0.2, metalness: 0.2 });
  const matFabricSofa = new THREE.MeshStandardMaterial({ color: 0x8f9aa3, roughness: 0.88 });
  const matFabricBed = new THREE.MeshStandardMaterial({ color: 0xf5f4f0, roughness: 0.85 });
  const matDuvet = new THREE.MeshStandardMaterial({ color: 0x8ea39a, roughness: 0.88 });
  const matPillow = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.85 });
  const matBin = new THREE.MeshStandardMaterial({ color: 0xd5c9b8, roughness: 0.78 });

  // Creates a Group centered at the footprint box.
  // Local bounds: x in [-w/2, w/2], y in [0, H], z in [-d/2, d/2] (-z = north/+y_plan, +z = south/-y_plan)
  function createItem(name, x0, x1, yPlan0, yPlan1) {
    const group = new THREE.Group();
    group.name = name;
    const w = x1 - x0;
    const d = yPlan1 - yPlan0;
    group.position.set((x0 + x1) / 2, 0, -(yPlan0 + yPlan1) / 2);
    scene.add(group);
    return { group, w, d };
  }

  function addPart(group, lx0, lx1, ly0, ly1, lz0, lz1, mat) {
    const mesh = new THREE.Mesh(
      new THREE.BoxGeometry(lx1 - lx0, ly1 - ly0, lz1 - lz0),
      mat
    );
    mesh.position.set((lx0 + lx1) / 2, (ly0 + ly1) / 2, (lz0 + lz1) / 2);
    group.add(mesh);
    return mesh;
  }

  // 1. 침대 -> item_bed (flush with left wall x = 0.24)
  {
    const { group, w, d } = createItem("item_bed", EXT_T, EXT_T + 2.0, 5.2, 6.8);
    // Headboard on west side (-w/2)
    addPart(group, -w / 2, -w / 2 + 0.08, 0, 0.95, -d / 2, d / 2, matWoodMid);
    // Bed frame spanning full footprint
    addPart(group, -w / 2 + 0.08, w / 2, 0.08, 0.26, -d / 2, d / 2, matWoodMid);
    // Corner feet at y = 0
    addPart(group, w / 2 - 0.08, w / 2, 0, 0.08, -d / 2, -d / 2 + 0.08, matWoodDark);
    addPart(group, w / 2 - 0.08, w / 2, 0, 0.08, d / 2 - 0.08, d / 2, matWoodDark);
    // Mattress
    addPart(group, -w / 2 + 0.08, w / 2 - 0.02, 0.26, 0.48, -d / 2 + 0.02, d / 2 - 0.02, matFabricBed);
    // Duvet covering lower 65% of bed
    addPart(group, -w / 2 + 0.68, w / 2 - 0.01, 0.27, 0.52, -d / 2 + 0.01, d / 2 - 0.01, matDuvet);
    // Two pillows
    addPart(group, -w / 2 + 0.14, -w / 2 + 0.52, 0.48, 0.60, -d / 2 + 0.12, -0.06, matPillow);
    addPart(group, -w / 2 + 0.14, -w / 2 + 0.52, 0.48, 0.60, 0.06, d / 2 - 0.12, matPillow);
  }

  // 2. 옷장 -> item_wardrobe (flush with top wall y = 7.36 and bedroom right wall x = 4.63)
  {
    const { group, w, d } = createItem("item_wardrobe", X_BED_LIV_L - 2.2, X_BED_LIV_L, D_TOTAL - EXT_T - 0.6, D_TOTAL - EXT_T);
    const h = 2.1;
    // Main cabinet carcass
    addPart(group, -w / 2, w / 2, 0, h, -d / 2, d / 2 - 0.025, matWhiteCab);
    // 4 front doors facing south (+d/2)
    const doorCount = 4;
    const gap = 0.008;
    const doorW = (w - gap * (doorCount + 1)) / doorCount;
    for (let i = 0; i < doorCount; i++) {
      const dx0 = -w / 2 + gap + i * (doorW + gap);
      const dx1 = dx0 + doorW;
      addPart(group, dx0, dx1, 0.06, h - 0.02, d / 2 - 0.025, d / 2, matWhiteCab);
      // Handle near inner meeting edge
      const hx = i % 2 === 0 ? dx1 - 0.045 : dx0 + 0.03;
      addPart(group, hx, hx + 0.015, 0.9, 1.25, d / 2 - 0.005, d / 2, matSteelDark);
    }
    // Kickplate
    addPart(group, -w / 2, w / 2, 0, 0.06, d / 2 - 0.025, d / 2 - 0.01, matWoodDark);
  }

  // 3. 책상 -> item_desk (flush with left wall x = 0.24 and bottom wall y = 0.24)
  {
    const { group, w, d } = createItem("item_desk", EXT_T, EXT_T + 1.4, EXT_T, EXT_T + 0.6);
    const h = 0.75;
    // Tabletop spanning full footprint
    addPart(group, -w / 2, w / 2, h - 0.04, h, -d / 2, d / 2, matWoodLight);
    // Left leg panel
    addPart(group, -w / 2, -w / 2 + 0.04, 0, h - 0.04, -d / 2, d / 2, matWoodMid);
    // Right drawer pedestal
    addPart(group, w / 2 - 0.42, w / 2, 0, h - 0.04, -d / 2 + 0.02, d / 2, matWoodMid);
    // 3 drawer fronts facing north (-d/2)
    for (let i = 0; i < 3; i++) {
      const dy0 = 0.06 + i * 0.21;
      addPart(group, w / 2 - 0.40, w / 2 - 0.02, dy0, dy0 + 0.19, -d / 2, -d / 2 + 0.02, matWhiteCab);
    }
    // Back modesty panel on south side (+d/2)
    addPart(group, -w / 2 + 0.04, w / 2 - 0.42, 0.25, h - 0.04, d / 2 - 0.025, d / 2, matWoodMid);
  }

  // 4. 책장 -> item_shelf (flush with middle horizontal wall bottom y = 4.13)
  {
    const { group, w, d } = createItem("item_shelf", 2.35, 3.55, Y_MID_BOT - 0.4, Y_MID_BOT);
    const h = 1.8;
    const t = 0.025;
    // Back panel on north side (-d/2)
    addPart(group, -w / 2, w / 2, 0, h, -d / 2, -d / 2 + 0.02, matWoodMid);
    // Side panels
    addPart(group, -w / 2, -w / 2 + t, 0, h, -d / 2, d / 2, matWoodMid);
    addPart(group, w / 2 - t, w / 2, 0, h, -d / 2, d / 2, matWoodMid);
    // Horizontal shelves (bottom, 4 middle, top)
    const levels = [0, 0.36, 0.72, 1.08, 1.44, h - t];
    for (const ly of levels) {
      addPart(group, -w / 2 + t, w / 2 - t, ly, ly + t, -d / 2 + 0.02, d / 2, matWoodLight);
    }
    // Decorative book rows strictly inside shelves
    const bookColors = [0x6e8599, 0xb87a62, 0x7b967c, 0xc7a86b];
    for (let s = 1; s < 4; s++) {
      const base = levels[s] + t;
      const matB = new THREE.MeshStandardMaterial({ color: bookColors[s], roughness: 0.75 });
      addPart(group, -w / 2 + 0.08 + s * 0.12, -w / 2 + 0.42 + s * 0.12, base, base + 0.24, -d / 2 + 0.06, d / 2 - 0.06, matB);
    }
  }

  // 5. 신발장 -> item_shoes (flush with bottom wall y = 0.24 and entryway right wall x = 8.36)
  {
    const { group, w, d } = createItem("item_shoes", X_ENTRY_IN - 1.4, X_ENTRY_IN, EXT_T, EXT_T + 0.4);
    const h = 1.0;
    // Main body
    addPart(group, -w / 2, w / 2, 0, h - 0.03, -d / 2 + 0.02, d / 2, matWhiteCab);
    // Top cap
    addPart(group, -w / 2, w / 2, h - 0.03, h, -d / 2, d / 2, matWoodLight);
    // 3 doors facing north (-d/2)
    const count = 3;
    const gap = 0.008;
    const dw = (w - gap * (count + 1)) / count;
    for (let i = 0; i < count; i++) {
      const dx0 = -w / 2 + gap + i * (dw + gap);
      addPart(group, dx0, dx0 + dw, 0.06, h - 0.04, -d / 2, -d / 2 + 0.02, matWhiteCab);
    }
  }

  // 6. 선반 -> item_rack (flush with storage bottom wall y = 2.04 and left wall x = 8.55)
  {
    const { group, w, d } = createItem("item_rack", X_ENTRY_MID + INT_HALF, X_ENTRY_MID + INT_HALF + 1.5, Y_STEP_IN, Y_STEP_IN + 0.45);
    const h = 1.6;
    const post = 0.035;
    // 4 vertical steel posts at exact corners
    addPart(group, -w / 2, -w / 2 + post, 0, h, -d / 2, -d / 2 + post, matSteelDark);
    addPart(group, w / 2 - post, w / 2, 0, h, -d / 2, -d / 2 + post, matSteelDark);
    addPart(group, -w / 2, -w / 2 + post, 0, h, d / 2 - post, d / 2, matSteelDark);
    addPart(group, w / 2 - post, w / 2, 0, h, d / 2 - post, d / 2, matSteelDark);
    // 5 shelf decks
    const shelfYs = [0.06, 0.44, 0.82, 1.2, h - 0.025];
    for (const sy of shelfYs) {
      addPart(group, -w / 2, w / 2, sy, sy + 0.025, -d / 2, d / 2, matWoodLight);
    }
    // Storage bins strictly inside the rack footprint
    addPart(group, -w / 2 + 0.1, -w / 2 + 0.48, 0.465, 0.72, -d / 2 + 0.04, d / 2 - 0.04, matBin);
    addPart(group, 0.1, 0.55, 0.845, 1.1, -d / 2 + 0.04, d / 2 - 0.04, matBin);
  }

  // 7. 욕조 -> item_bath (flush with bathroom bottom wall y = 2.04 and left wall x = 11.67)
  {
    const { group, w, d } = createItem("item_bath", X_STOR_BATH_R, X_STOR_BATH_R + 1.6, Y_STEP_IN, Y_STEP_IN + 0.75);
    const h = 0.55;
    const rim = 0.08;
    // Bottom slab
    addPart(group, -w / 2, w / 2, 0, 0.12, -d / 2, d / 2, matPorcelain);
    // 4 bathtub walls forming recessed basin
    addPart(group, -w / 2, -w / 2 + rim, 0.12, h, -d / 2, d / 2, matPorcelain);
    addPart(group, w / 2 - rim, w / 2, 0.12, h, -d / 2, d / 2, matPorcelain);
    addPart(group, -w / 2 + rim, w / 2 - rim, 0.12, h, -d / 2, -d / 2 + rim, matPorcelain);
    addPart(group, -w / 2 + rim, w / 2 - rim, 0.12, h, d / 2 - rim, d / 2, matPorcelain);
    // Subtle faucet at west end
    addPart(group, -w / 2 + 0.02, -w / 2 + 0.14, h, h + 0.08, -0.04, 0.04, matMetal);
  }

  // 8. 소파 -> item_sofa (free-standing in living room, facing north toward TV장)
  {
    const { group, w, d } = createItem("item_sofa", 5.6, 7.8, 5.6, 6.5);
    const armW = 0.16;
    const backD = 0.18;
    // 4 short legs at corners
    addPart(group, -w / 2, -w / 2 + 0.06, 0, 0.06, -d / 2, -d / 2 + 0.06, matWoodDark);
    addPart(group, w / 2 - 0.06, w / 2, 0, 0.06, -d / 2, -d / 2 + 0.06, matWoodDark);
    addPart(group, -w / 2, -w / 2 + 0.06, 0, 0.06, d / 2 - 0.06, d / 2, matWoodDark);
    addPart(group, w / 2 - 0.06, w / 2, 0, 0.06, d / 2 - 0.06, d / 2, matWoodDark);
    // Base frame
    addPart(group, -w / 2, w / 2, 0.06, 0.24, -d / 2, d / 2, matFabricSofa);
    // Left & right armrests
    addPart(group, -w / 2, -w / 2 + armW, 0.24, 0.62, -d / 2, d / 2, matFabricSofa);
    addPart(group, w / 2 - armW, w / 2, 0.24, 0.62, -d / 2, d / 2, matFabricSofa);
    // Backrest along south side (+d/2)
    addPart(group, -w / 2 + armW, w / 2 - armW, 0.24, 0.82, d / 2 - backD, d / 2, matFabricSofa);
    // 3 seat cushions & 3 back cushions
    const innerW = w - armW * 2;
    const gap = 0.015;
    const cw = (innerW - gap * 4) / 3;
    for (let i = 0; i < 3; i++) {
      const cx0 = -w / 2 + armW + gap + i * (cw + gap);
      const cx1 = cx0 + cw;
      addPart(group, cx0, cx1, 0.24, 0.44, -d / 2, d / 2 - backD, matFabricSofa);
      addPart(group, cx0, cx1, 0.44, 0.80, d / 2 - backD - 0.14, d / 2 - backD, matFabricSofa);
    }
  }

  // 9. TV장 -> item_tv (flush with top wall y = 7.36 and living room left wall x = 4.77)
  {
    const { group, w, d } = createItem("item_tv", X_BED_LIV_R, X_BED_LIV_R + 1.0, D_TOTAL - EXT_T - 0.45, D_TOTAL - EXT_T);
    const cabH = 0.48;
    // Console base & body
    addPart(group, -w / 2, w / 2, 0, 0.05, -d / 2, d / 2, matWoodDark);
    addPart(group, -w / 2, w / 2, 0.05, cabH, -d / 2, d / 2, matWoodMid);
    // Front media niche detail facing south (+d/2)
    addPart(group, -0.22, 0.22, 0.24, cabH - 0.04, d / 2 - 0.02, d / 2, matScreen);
    // Flat-screen TV resting strictly inside footprint
    addPart(group, -0.18, 0.18, cabH, cabH + 0.03, -d / 2 + 0.08, -d / 2 + 0.24, matSteelDark);
    addPart(group, -0.04, 0.04, cabH + 0.03, cabH + 0.12, -d / 2 + 0.12, -d / 2 + 0.18, matSteelDark);
    addPart(group, -w / 2 + 0.06, w / 2 - 0.06, cabH + 0.10, cabH + 0.58, -d / 2 + 0.12, -d / 2 + 0.17, matScreen);
  }

  // 10. 조리대 -> item_counter (flush with top wall y = 7.36 and right wall x = 13.96)
  {
    const { group, w, d } = createItem("item_counter", W_TOTAL - EXT_T - 3.0, W_TOTAL - EXT_T, D_TOTAL - EXT_T - 0.6, D_TOTAL - EXT_T);
    const h = 0.85;
    // Kickplate & base cabinets
    addPart(group, -w / 2, w / 2, 0, 0.08, -d / 2, d / 2 - 0.04, matWoodDark);
    addPart(group, -w / 2, w / 2, 0.08, h - 0.04, -d / 2, d / 2, matWhiteCab);
    // Countertop spanning full footprint
    addPart(group, -w / 2, w / 2, h - 0.04, h, -d / 2, d / 2, matStoneTop);
    // Recessed sink area (under kitchen window) & faucet
    const sinkX = -0.3;
    addPart(group, sinkX - 0.34, sinkX + 0.34, h - 0.035, h + 0.004, -0.22, 0.20, matMetal);
    addPart(group, sinkX - 0.015, sinkX + 0.015, h, h + 0.26, -d / 2 + 0.06, -d / 2 + 0.09, matMetal);
    addPart(group, sinkX - 0.015, sinkX + 0.015, h + 0.23, h + 0.26, -d / 2 + 0.09, -d / 2 + 0.22, matMetal);
    // Induction cooktop on right side
    addPart(group, 0.48, 1.12, h, h + 0.01, -0.24, 0.22, matScreen);
  }

  // 11. 냉장고 -> item_fridge (flush with right wall x = 13.96, facing west)
  {
    const { group, w, d } = createItem("item_fridge", W_TOTAL - EXT_T - 0.85, W_TOTAL - EXT_T, 5.65, 6.45);
    const h = 1.85;
    // Main body
    addPart(group, -w / 2 + 0.05, w / 2, 0, h, -d / 2, d / 2, matMetal);
    // Upper fridge door & lower freezer drawer facing west (-w/2)
    addPart(group, -w / 2, -w / 2 + 0.045, 0.68, h, -d / 2, d / 2, matMetal);
    addPart(group, -w / 2, -w / 2 + 0.045, 0.02, 0.66, -d / 2, d / 2, matMetal);
    // Seam accent
    addPart(group, -w / 2 + 0.01, -w / 2 + 0.05, 0.66, 0.68, -d / 2 + 0.01, d / 2 - 0.01, matSteelDark);
  }

  // 12. 식탁 -> item_table (free-standing in kitchen)
  {
    const { group, w, d } = createItem("item_table", 10.65, 12.05, 5.25, 6.15);
    const h = 0.75;
    const leg = 0.055;
    // Tabletop spanning full footprint
    addPart(group, -w / 2, w / 2, h - 0.04, h, -d / 2, d / 2, matWoodLight);
    // Apron rail under tabletop
    addPart(group, -w / 2 + 0.04, w / 2 - 0.04, h - 0.11, h - 0.04, -d / 2 + 0.04, d / 2 - 0.04, matWoodMid);
    // 4 legs
    addPart(group, -w / 2 + 0.04, -w / 2 + 0.04 + leg, 0, h - 0.04, -d / 2 + 0.04, -d / 2 + 0.04 + leg, matWoodMid);
    addPart(group, w / 2 - 0.04 - leg, w / 2 - 0.04, 0, h - 0.04, -d / 2 + 0.04, -d / 2 + 0.04 + leg, matWoodMid);
    addPart(group, -w / 2 + 0.04, -w / 2 + 0.04 + leg, 0, h - 0.04, d / 2 - 0.04 - leg, d / 2 - 0.04, matWoodMid);
    addPart(group, w / 2 - 0.04 - leg, w / 2 - 0.04, 0, h - 0.04, d / 2 - 0.04 - leg, d / 2 - 0.04, matWoodMid);
  }

  return scene;
}
