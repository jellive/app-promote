export function createScene(THREE) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0xf2efe9);

  const WALL_H = 2.4;
  const OUTER_T = 0.18;
  const INNER_T = 0.1;
  const DOOR_HEAD = 2.1;
  const WIN_SILL = 0.9;
  const WIN_HEAD = 2.1;
  const HOUSE_W = 10.6;
  const HOUSE_D = 9.8;

  // Plan (x, y) in meters -> Three.js (x, height, -y)
  const outerPoly = [
    [0.0, 0.0],
    [10.6, 0.0],
    [10.6, 9.8],
    [6.1, 9.8],
    [6.1, 7.2],
    [3.6, 7.2],
    [3.6, 9.0],
    [0.0, 9.0],
  ];

  // --- Lighting ---
  const hemi = new THREE.HemisphereLight(0xfffaf0, 0xbfb6a8, 0.9);
  hemi.position.set(5.3, 10, -4.9);
  scene.add(hemi);

  const sun = new THREE.DirectionalLight(0xfff6e8, 1.25);
  sun.position.set(14, 18, 8);
  sun.target.position.set(5.3, 0, -4.9);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.camera.left = -10;
  sun.shadow.camera.right = 10;
  sun.shadow.camera.top = 10;
  sun.shadow.camera.bottom = -10;
  sun.shadow.camera.near = 2;
  sun.shadow.camera.far = 40;
  sun.shadow.bias = -0.0005;
  scene.add(sun);
  scene.add(sun.target);

  const fill = new THREE.DirectionalLight(0xdce8f8, 0.45);
  fill.position.set(-8, 12, -16);
  fill.target.position.set(5.3, 0, -4.9);
  scene.add(fill);
  scene.add(fill.target);

  const ambient = new THREE.AmbientLight(0xffffff, 0.25);
  scene.add(ambient);

  // --- Procedural Floor Texture ---
  function createFloorTexture() {
    if (typeof document === "undefined") return null;
    const scale = 100; // 100 px per meter (10 mm per px)
    const cw = Math.round(HOUSE_W * scale);
    const ch = Math.round(HOUSE_D * scale);
    const canvas = document.createElement("canvas");
    canvas.width = cw;
    canvas.height = ch;
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;

    const px = (x) => x * scale;
    const py = (y) => ch - y * scale;

    // Warm oak wood planks base
    ctx.fillStyle = "#cfa87c";
    ctx.fillRect(0, 0, cw, ch);

    const plankH = 14;
    const plankW = 110;
    for (let row = 0; row * plankH < ch; row++) {
      const y = row * plankH;
      const offset = (row % 3) * 37 + ((row * 19) % 23);
      for (let col = -1; col * plankW - offset < cw; col++) {
        const x = col * plankW - offset;
        const hash = Math.abs(Math.sin(row * 12.9898 + col * 78.233) * 43758.5453) % 1;
        const l = Math.round(196 + hash * 20);
        const g = Math.round(156 + hash * 18);
        const b = Math.round(112 + hash * 16);
        ctx.fillStyle = `rgb(${l},${g},${b})`;
        ctx.fillRect(x, y, plankW, plankH);
        ctx.strokeStyle = "rgba(110, 78, 46, 0.24)";
        ctx.lineWidth = 1;
        ctx.strokeRect(x + 0.5, y + 0.5, plankW - 1, plankH - 1);
      }
    }

    function drawTiledZone(pts, baseColor, tileSize, groutColor) {
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(px(pts[0][0]), py(pts[0][1]));
      for (let i = 1; i < pts.length; i++) {
        ctx.lineTo(px(pts[i][0]), py(pts[i][1]));
      }
      ctx.closePath();
      ctx.clip();

      ctx.fillStyle = baseColor;
      ctx.fillRect(0, 0, cw, ch);

      const step = tileSize * scale;
      ctx.strokeStyle = groutColor;
      ctx.lineWidth = 1.2;
      for (let x = 0; x <= cw; x += step) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, ch);
        ctx.stroke();
      }
      for (let y = 0; y <= ch; y += step) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(cw, y);
        ctx.stroke();
      }
      ctx.restore();
    }

    // Entryway (현관) warm stone tiles
    drawTiledZone(
      [
        [4.1, 0.0],
        [7.0, 0.09],
        [8.2, 3.4],
        [4.1, 3.4],
      ],
      "#d5d0c7",
      0.4,
      "rgba(120, 114, 105, 0.35)"
    );

    // Bathroom (욕실) light ceramic tiles
    drawTiledZone(
      [
        [7.0, 0.09],
        [10.6, 0.0],
        [10.6, 3.4],
        [8.2, 3.4],
      ],
      "#dce4e8",
      0.3,
      "rgba(130, 146, 155, 0.38)"
    );

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.repeat.set(1 / HOUSE_W, 1 / HOUSE_D);
    tex.offset.set(0, 0);
    tex.anisotropy = 4;
    return tex;
  }

  // --- Shared Materials ---
  const outerWallMat = new THREE.MeshStandardMaterial({
    color: 0xe9e4dc,
    roughness: 0.85,
    metalness: 0.02,
  });
  const innerWallMat = new THREE.MeshStandardMaterial({
    color: 0xf5f2ec,
    roughness: 0.88,
    metalness: 0.01,
  });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0xcfe8f7,
    transparent: true,
    opacity: 0.28,
    roughness: 0.08,
    metalness: 0.05,
    depthWrite: false,
  });

  const floorTex = createFloorTexture();
  const floorTopMat = new THREE.MeshStandardMaterial({
    color: floorTex ? 0xffffff : 0xcfa87c,
    map: floorTex || null,
    roughness: 0.72,
    metalness: 0.02,
  });
  const floorSideMat = new THREE.MeshStandardMaterial({
    color: 0xbcb5aa,
    roughness: 0.9,
    metalness: 0.02,
  });

  // --- Floor Slab (top face strictly at y = 0) ---
  const floorThickness = 0.15;
  const floorShape = new THREE.Shape();
  floorShape.moveTo(outerPoly[0][0], outerPoly[0][1]);
  for (let i = 1; i < outerPoly.length; i++) {
    floorShape.lineTo(outerPoly[i][0], outerPoly[i][1]);
  }
  floorShape.closePath();

  const floorGeo = new THREE.ExtrudeGeometry(floorShape, {
    depth: floorThickness,
    bevelEnabled: false,
  });
  floorGeo.rotateX(-Math.PI / 2);
  floorGeo.translate(0, -floorThickness, 0);

  const floorMesh = new THREE.Mesh(floorGeo, [floorTopMat, floorSideMat]);
  floorMesh.name = "floor";
  floorMesh.receiveShadow = true;
  scene.add(floorMesh);

  // --- Wall Construction Helpers ---
  const wallsGroup = new THREE.Group();
  wallsGroup.name = "walls";
  scene.add(wallsGroup);

  function addPlanBox(parent, x0, y0, x1, y1, h0, h1, mat, name, isGlass = false) {
    const w = x1 - x0;
    const d = y1 - y0;
    const h = h1 - h0;
    if (w <= 1e-5 || d <= 1e-5 || h <= 1e-5) return null;
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    mesh.position.set((x0 + x1) / 2, (h0 + h1) / 2, -(y0 + y1) / 2);
    if (name) mesh.name = name;
    mesh.castShadow = !isGlass;
    mesh.receiveShadow = !isGlass;
    parent.add(mesh);
    return mesh;
  }

  function addHorizontalWall(y0, y1, xStart, xEnd, openings, mat) {
    const sorted = [...openings].sort((a, b) => a.start - b.start);
    let cursor = xStart;
    const ym = (y0 + y1) / 2;
    for (const op of sorted) {
      if (op.start > cursor) {
        addPlanBox(wallsGroup, cursor, y0, op.start, y1, 0, WALL_H, mat);
      }
      if (op.yBot > 0) {
        addPlanBox(wallsGroup, op.start, y0, op.end, y1, 0, op.yBot, mat);
      }
      if (op.yTop < WALL_H) {
        addPlanBox(wallsGroup, op.start, y0, op.end, y1, op.yTop, WALL_H, mat);
      }
      if (op.glassName) {
        addPlanBox(
          wallsGroup,
          op.start,
          ym - 0.007,
          op.end,
          ym + 0.007,
          op.yBot,
          op.yTop,
          glassMat,
          op.glassName,
          true
        );
      }
      cursor = op.end;
    }
    if (cursor < xEnd) {
      addPlanBox(wallsGroup, cursor, y0, xEnd, y1, 0, WALL_H, mat);
    }
  }

  function addVerticalWall(x0, x1, yStart, yEnd, openings, mat) {
    const sorted = [...openings].sort((a, b) => a.start - b.start);
    let cursor = yStart;
    const xm = (x0 + x1) / 2;
    for (const op of sorted) {
      if (op.start > cursor) {
        addPlanBox(wallsGroup, x0, cursor, x1, op.start, 0, WALL_H, mat);
      }
      if (op.yBot > 0) {
        addPlanBox(wallsGroup, x0, op.start, x1, op.end, 0, op.yBot, mat);
      }
      if (op.yTop < WALL_H) {
        addPlanBox(wallsGroup, x0, op.start, x1, op.end, op.yTop, WALL_H, mat);
      }
      if (op.glassName) {
        addPlanBox(
          wallsGroup,
          xm - 0.007,
          op.start,
          xm + 0.007,
          op.end,
          op.yBot,
          op.yTop,
          glassMat,
          op.glassName,
          true
        );
      }
      cursor = op.end;
    }
    if (cursor < yEnd) {
      addPlanBox(wallsGroup, x0, cursor, x1, yEnd, 0, WALL_H, mat);
    }
  }

  function addDiagonalWall(ax, ay, bx, by, thickness, yClipMin, yClipMax, mat) {
    const dx = bx - ax;
    const dy = by - ay;
    const len = Math.hypot(dx, dy);
    const hw = (thickness / 2) / (Math.abs(dy) / len);
    const xAt = (y) => ax + ((y - ay) / dy) * dx;
    const xBot = xAt(yClipMin);
    const xTop = xAt(yClipMax);

    const shape = new THREE.Shape();
    shape.moveTo(xBot - hw, yClipMin);
    shape.lineTo(xBot + hw, yClipMin);
    shape.lineTo(xTop + hw, yClipMax);
    shape.lineTo(xTop - hw, yClipMax);
    shape.closePath();

    const geo = new THREE.ExtrudeGeometry(shape, {
      depth: WALL_H,
      bevelEnabled: false,
    });
    geo.rotateX(-Math.PI / 2);

    const mesh = new THREE.Mesh(geo, mat);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    wallsGroup.add(mesh);
  }

  // --- Outer Walls (180 mm thick, non-overlapping corner decomposition) ---
  // Left outer wall (x: 0..0.18, y: 0..9.00) with Kitchen & Study windows
  addVerticalWall(
    0.0,
    OUTER_T,
    0.0,
    9.0,
    [
      { start: 0.9, end: 2.4, yBot: WIN_SILL, yTop: WIN_HEAD, glassName: "glass_kitchen" },
      { start: 7.0, end: 8.2, yBot: WIN_SILL, yTop: WIN_HEAD, glassName: "glass_study" },
    ],
    outerWallMat
  );

  // Bottom outer wall (y: 0..0.18, x: 0.18..10.42) with Front entrance door
  addHorizontalWall(
    0.0,
    OUTER_T,
    OUTER_T,
    HOUSE_W - OUTER_T,
    [{ start: 4.85, end: 5.85, yBot: 0, yTop: DOOR_HEAD }],
    outerWallMat
  );

  // Right outer wall (x: 10.42..10.60, y: 0..9.80) with Bathroom & Bedroom windows
  addVerticalWall(
    HOUSE_W - OUTER_T,
    HOUSE_W,
    0.0,
    HOUSE_D,
    [
      { start: 1.2, end: 2.1, yBot: WIN_SILL, yTop: WIN_HEAD, glassName: "glass_bath" },
      { start: 6.1, end: 7.9, yBot: WIN_SILL, yTop: WIN_HEAD, glassName: "glass_bedroom" },
    ],
    outerWallMat
  );

  // Bedroom top outer wall (y: 9.62..9.80, x: 6.28..10.42)
  addHorizontalWall(HOUSE_D - OUTER_T, HOUSE_D, 6.28, HOUSE_W - OUTER_T, [], outerWallMat);

  // Bedroom left outer wall (x: 6.10..6.28, y: 7.02..9.80)
  addVerticalWall(6.1, 6.28, 7.02, HOUSE_D, [], outerWallMat);

  // Living room top outer wall (y: 7.02..7.20, x: 3.60..6.10) with Living window
  addHorizontalWall(
    7.02,
    7.2,
    3.6,
    6.1,
    [{ start: 4.1, end: 5.6, yBot: WIN_SILL, yTop: WIN_HEAD, glassName: "glass_living" }],
    outerWallMat
  );

  // Study right outer wall (x: 3.42..3.60, y: 7.02..9.00)
  addVerticalWall(3.42, 3.6, 7.02, 9.0, [], outerWallMat);

  // Study top outer wall (y: 8.82..9.00, x: 0.18..3.42)
  addHorizontalWall(8.82, 9.0, OUTER_T, 3.42, [], outerWallMat);

  // --- Inner Walls (100 mm thick) ---
  // Main horizontal spine (center y = 3.40 -> 3.35..3.45, x: 0.18..10.42)
  addHorizontalWall(
    3.35,
    3.45,
    OUTER_T,
    HOUSE_W - OUTER_T,
    [
      { start: 5.0, end: 6.1, yBot: 0, yTop: DOOR_HEAD }, // Living <-> Entry
      { start: 7.15, end: 7.95, yBot: 0, yTop: DOOR_HEAD }, // Bedroom <-> Entry
      { start: 9.1, end: 9.85, yBot: 0, yTop: DOOR_HEAD }, // Bedroom <-> Bathroom
    ],
    innerWallMat
  );

  // Study / Workshop horizontal wall (center y = 6.00 -> 5.95..6.05, x: 0.18..3.46)
  addHorizontalWall(
    5.95,
    6.05,
    OUTER_T,
    3.46,
    [{ start: 1.9, end: 2.7, yBot: 0, yTop: DOOR_HEAD }], // Study <-> Workshop
    innerWallMat
  );

  // Study & Workshop / Living vertical wall (center x = 3.51 -> 3.46..3.56, y: 3.45..7.02)
  addVerticalWall(
    3.46,
    3.56,
    3.45,
    7.02,
    [{ start: 4.25, end: 5.1, yBot: 0, yTop: DOOR_HEAD }], // Workshop <-> Living
    innerWallMat
  );

  // Kitchen / Entry vertical wall (center x = 4.10 -> 4.05..4.15, y: 0.18..3.35)
  addVerticalWall(
    4.05,
    4.15,
    OUTER_T,
    3.35,
    [{ start: 1.4, end: 2.3, yBot: 0, yTop: DOOR_HEAD }], // Kitchen <-> Entry
    innerWallMat
  );

  // Diagonal wall 1: Living / Bedroom (centerline (6.19, 7.11) -> (7.00, 3.40))
  addDiagonalWall(6.19, 7.11, 7.0, 3.4, INNER_T, 3.45, 7.02, innerWallMat);

  // Diagonal wall 2: Entry / Bathroom (centerline (8.20, 3.40) -> (7.00, 0.09))
  addDiagonalWall(8.2, 3.4, 7.0, 0.09, INNER_T, OUTER_T, 3.35, innerWallMat);

  // --- Furniture Materials ---
  const matLightOak = new THREE.MeshStandardMaterial({ color: 0xc99f70, roughness: 0.65 });
  const matWalnut = new THREE.MeshStandardMaterial({ color: 0x7b5539, roughness: 0.62 });
  const matCreamCab = new THREE.MeshStandardMaterial({ color: 0xebe6dc, roughness: 0.55 });
  const matStoneTop = new THREE.MeshStandardMaterial({ color: 0xe5e3de, roughness: 0.38 });
  const matSteel = new THREE.MeshStandardMaterial({ color: 0xbec5cc, roughness: 0.3, metalness: 0.7 });
  const matDarkMetal = new THREE.MeshStandardMaterial({ color: 0x3b3f45, roughness: 0.45, metalness: 0.55 });
  const matCeramic = new THREE.MeshStandardMaterial({ color: 0xf7f8fa, roughness: 0.22, metalness: 0.05 });
  const matSofa = new THREE.MeshStandardMaterial({ color: 0x6f828a, roughness: 0.9 });
  const matSofaDark = new THREE.MeshStandardMaterial({ color: 0x5c6e76, roughness: 0.92 });
  const matMattress = new THREE.MeshStandardMaterial({ color: 0xf5f3ef, roughness: 0.85 });
  const matDuvet = new THREE.MeshStandardMaterial({ color: 0x8ea3b0, roughness: 0.88 });
  const matPillow = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.82 });

  // Furniture helper: group positioned at center of plan box [x0, x1] x [y0, y1]
  // Local coordinates: lx in [-W/2, W/2], ly from 0 upward, lz in [-D/2, D/2]
  // Note: lz = +D/2 corresponds to plan y0 (bottom), lz = -D/2 corresponds to plan y1 (top)
  function createFurnitureGroup(name, x0, y0, x1, y1) {
    const g = new THREE.Group();
    g.name = name;
    g.position.set((x0 + x1) / 2, 0, -(y0 + y1) / 2);
    scene.add(g);
    return { g, w: x1 - x0, d: y1 - y0 };
  }

  function addLocalBox(g, lx, lyBottom, lz, w, h, d, mat) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(lx, lyBottom + h / 2, lz);
    m.castShadow = true;
    m.receiveShadow = true;
    g.add(m);
    return m;
  }

  // 1. 조리대 (item_counter): [0.18, 2.78] x [0.18, 0.78] — flush left & bottom, faces -Z (up in plan)
  {
    const { g, w, d } = createFurnitureGroup("item_counter", 0.18, 0.18, 2.78, 0.78);
    // Toe kick
    addLocalBox(g, 0, 0, 0.02, w - 0.02, 0.09, d - 0.04, matDarkMetal);
    // Lower cabinet carcass
    addLocalBox(g, 0, 0.09, 0.01, w, 0.72, d - 0.02, matCreamCab);
    // Countertop slab (fills exact W x D)
    addLocalBox(g, 0, 0.81, 0, w, 0.04, d, matStoneTop);
    // Cabinet doors on front face (-D/2)
    const numDoors = 4;
    const doorW = (w - 0.05) / numDoors;
    for (let i = 0; i < numDoors; i++) {
      const cx = -w / 2 + 0.025 + doorW * (i + 0.5);
      addLocalBox(g, cx, 0.11, -d / 2 + 0.01, doorW - 0.012, 0.68, 0.02, matCreamCab);
      addLocalBox(g, cx, 0.68, -d / 2 + 0.005, 0.16, 0.015, 0.01, matDarkMetal);
    }
    // Sink basin (left side) & induction cooktop (right side)
    addLocalBox(g, -w / 4, 0.85, 0, 0.62, 0.012, 0.42, matSteel);
    addLocalBox(g, -w / 4, 0.862, d / 2 - 0.08, 0.03, 0.22, 0.03, matSteel);
    addLocalBox(g, -w / 4, 1.06, d / 2 - 0.14, 0.025, 0.025, 0.14, matSteel);
    addLocalBox(g, w / 4, 0.85, 0, 0.6, 0.012, 0.44, matDarkMetal);
  }

  // 2. 식탁 (item_table): [1.30, 2.70] x [1.65, 2.50]
  {
    const { g, w, d } = createFurnitureGroup("item_table", 1.3, 1.65, 2.7, 2.5);
    const topH = 0.04;
    const h = 0.75;
    // Tabletop
    addLocalBox(g, 0, h - topH, 0, w, topH, d, matLightOak);
    // Apron
    addLocalBox(g, 0, h - topH - 0.05, 0, w - 0.14, 0.05, d - 0.14, matLightOak);
    // 4 legs strictly inside bounds
    const legT = 0.055;
    const ox = w / 2 - 0.08;
    const oz = d / 2 - 0.08;
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        addLocalBox(g, sx * ox, 0, sz * oz, legT, h - topH, legT, matLightOak);
      }
    }
  }

  // 3. 냉장고 (item_fridge): [0.18, 0.93] x [2.55, 3.35] — flush left & top (spine), doors face +Z (down in plan)
  {
    const { g, w, d } = createFurnitureGroup("item_fridge", 0.18, 2.55, 0.93, 3.35);
    const h = 1.85;
    // Main body recessed slightly at front for doors
    addLocalBox(g, 0, 0.02, -0.025, w, h - 0.02, d - 0.05, matSteel);
    // Upper double French doors
    const upperH = 1.15;
    const lowerH = 0.64;
    addLocalBox(g, -w / 4 - 0.002, lowerH + 0.04, d / 2 - 0.03, w / 2 - 0.008, upperH, 0.04, matSteel);
    addLocalBox(g, w / 4 + 0.002, lowerH + 0.04, d / 2 - 0.03, w / 2 - 0.008, upperH, 0.04, matSteel);
    // Lower freezer drawer
    addLocalBox(g, 0, 0.02, d / 2 - 0.03, w - 0.008, lowerH, 0.04, matSteel);
    // Recessed slim handles strictly within +D/2
    addLocalBox(g, -0.035, lowerH + 0.25, d / 2 - 0.005, 0.015, 0.55, 0.01, matDarkMetal);
    addLocalBox(g, 0.035, lowerH + 0.25, d / 2 - 0.005, 0.015, 0.55, 0.01, matDarkMetal);
    addLocalBox(g, 0, lowerH - 0.04, d / 2 - 0.005, 0.42, 0.015, 0.01, matDarkMetal);
  }

  // 4. 신발장 (item_shoes): [4.15, 4.95] x [2.95, 3.35] — flush left & top (spine), faces +Z (down into entry)
  {
    const { g, w, d } = createFurnitureGroup("item_shoes", 4.15, 2.95, 4.95, 3.35);
    const h = 1.02;
    addLocalBox(g, 0, 0, -0.015, w - 0.02, 0.08, d - 0.03, matDarkMetal);
    addLocalBox(g, 0, 0.08, -0.01, w, h - 0.11, d - 0.02, matCreamCab);
    addLocalBox(g, 0, h - 0.03, 0, w, 0.03, d, matLightOak);
    // Two cabinet doors on front (+D/2)
    addLocalBox(g, -w / 4, 0.1, d / 2 - 0.01, w / 2 - 0.012, h - 0.15, 0.02, matCreamCab);
    addLocalBox(g, w / 4, 0.1, d / 2 - 0.01, w / 2 - 0.012, h - 0.15, 0.02, matCreamCab);
    addLocalBox(g, -0.03, 0.65, d / 2 - 0.004, 0.012, 0.14, 0.008, matDarkMetal);
    addLocalBox(g, 0.03, 0.65, d / 2 - 0.004, 0.012, 0.14, 0.008, matDarkMetal);
  }

  // 5. 욕조 (item_bath): [8.82, 10.42] x [0.18, 0.93] — flush right & bottom
  {
    const { g, w, d } = createFurnitureGroup("item_bath", 8.82, 0.18, 10.42, 0.93);
    const h = 0.56;
    const rim = 0.08;
    // Tub bottom slab
    addLocalBox(g, 0, 0, 0, w, 0.12, d, matCeramic);
    // 4 perimeter walls forming hollow tub basin
    addLocalBox(g, 0, 0.12, -d / 2 + rim / 2, w, h - 0.12, rim, matCeramic);
    addLocalBox(g, 0, 0.12, d / 2 - rim / 2, w, h - 0.12, rim, matCeramic);
    addLocalBox(g, -w / 2 + rim / 2, 0.12, 0, rim, h - 0.12, d - 2 * rim, matCeramic);
    addLocalBox(g, w / 2 - rim / 2, 0.12, 0, rim, h - 0.12, d - 2 * rim, matCeramic);
    // Faucet on right rim
    addLocalBox(g, w / 2 - rim / 2, h, 0, 0.04, 0.12, 0.04, matSteel);
    addLocalBox(g, w / 2 - rim - 0.04, h + 0.09, 0, 0.12, 0.025, 0.025, matSteel);
  }

  // 6. 소파 (item_sofa): [4.35, 6.05] x [5.25, 6.10] — faces +Z (down into living room), back at -D/2
  {
    const { g, w, d } = createFurnitureGroup("item_sofa", 4.35, 5.25, 6.05, 6.1);
    const legH = 0.1;
    const armW = 0.16;
    const backD = 0.18;
    // Wooden legs
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        addLocalBox(g, sx * (w / 2 - 0.08), 0, sz * (d / 2 - 0.08), 0.05, legH, 0.05, matWalnut);
      }
    }
    // Base frame
    addLocalBox(g, 0, legH, 0, w, 0.18, d, matSofaDark);
    // Left & right armrests
    addLocalBox(g, -w / 2 + armW / 2, legH + 0.18, 0, armW, 0.34, d, matSofaDark);
    addLocalBox(g, w / 2 - armW / 2, legH + 0.18, 0, armW, 0.34, d, matSofaDark);
    // Backrest frame
    addLocalBox(g, 0, legH + 0.18, -d / 2 + backD / 2, w - 2 * armW, 0.54, backD, matSofaDark);
    // 3 seat cushions & 3 back cushions
    const innerW = w - 2 * armW - 0.02;
    const cushW = innerW / 3 - 0.015;
    const seatD = d - backD - 0.02;
    for (let i = 0; i < 3; i++) {
      const cx = -innerW / 2 + (i + 0.5) * (innerW / 3);
      addLocalBox(g, cx, legH + 0.18, backD / 2, cushW, 0.15, seatD, matSofa);
      addLocalBox(g, cx, legH + 0.33, -d / 2 + backD + 0.07, cushW, 0.38, 0.13, matSofa);
    }
  }

  // 7. 작업대 (item_bench): [0.18, 1.78] x [3.45, 4.15] — flush left & bottom (spine), faces -Z (up into workshop)
  {
    const { g, w, d } = createFurnitureGroup("item_bench", 0.18, 3.45, 1.78, 4.15);
    const h = 0.85;
    const topT = 0.05;
    // Heavy butcher-block top
    addLocalBox(g, 0, h - topT, 0, w, topT, d, matLightOak);
    // Steel corner legs
    const legT = 0.05;
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        addLocalBox(g, sx * (w / 2 - 0.04), 0, sz * (d / 2 - 0.04), legT, h - topT, legT, matDarkMetal);
      }
    }
    // Lower storage shelf
    addLocalBox(g, 0, 0.18, 0, w - 0.08, 0.03, d - 0.08, matLightOak);
    // Right-side under-bench drawer cabinet
    const cabW = 0.48;
    addLocalBox(g, w / 2 - cabW / 2 - 0.05, 0.21, 0, cabW, h - topT - 0.21, d - 0.08, matDarkMetal);
  }

  // 8. 책상 (item_desk): [0.18, 1.68] x [8.12, 8.82] — flush left & top, faces +Z (down into study)
  {
    const { g, w, d } = createFurnitureGroup("item_desk", 0.18, 8.12, 1.68, 8.82);
    const h = 0.75;
    const topT = 0.035;
    // Desktop
    addLocalBox(g, 0, h - topT, 0, w, topT, d, matWalnut);
    // Left steel leg frame
    addLocalBox(g, -w / 2 + 0.04, 0, -d / 2 + 0.04, 0.04, h - topT, 0.04, matDarkMetal);
    addLocalBox(g, -w / 2 + 0.04, 0, d / 2 - 0.04, 0.04, h - topT, 0.04, matDarkMetal);
    addLocalBox(g, -w / 2 + 0.04, 0.1, 0, 0.035, 0.035, d - 0.12, matDarkMetal);
    // Right drawer pedestal
    const pedW = 0.42;
    addLocalBox(g, w / 2 - pedW / 2 - 0.02, 0.02, -0.01, pedW, h - topT - 0.02, d - 0.06, matWalnut);
    for (let i = 0; i < 3; i++) {
      addLocalBox(g, w / 2 - pedW / 2 - 0.02, 0.14 + i * 0.21, d / 2 - 0.035, 0.12, 0.015, 0.01, matDarkMetal);
    }
    // Modesty panel at back (-D/2)
    addLocalBox(g, -pedW / 2, 0.35, -d / 2 + 0.03, w - pedW - 0.12, 0.36, 0.02, matWalnut);
  }

  // 9. 책장 (item_shelf): [1.92, 3.42] x [8.42, 8.82] — flush right & top, open front faces +Z (down into study)
  {
    const { g, w, d } = createFurnitureGroup("item_shelf", 1.92, 8.42, 3.42, 8.82);
    const h = 1.9;
    const t = 0.028;
    // Back panel (-D/2), left/right/center vertical panels
    addLocalBox(g, 0, 0, -d / 2 + 0.01, w, h, 0.02, matWalnut);
    addLocalBox(g, -w / 2 + t / 2, 0, 0, t, h, d, matWalnut);
    addLocalBox(g, w / 2 - t / 2, 0, 0, t, h, d, matWalnut);
    addLocalBox(g, 0, 0, 0, t, h, d - 0.02, matWalnut);
    // Horizontal shelves (bottom, 4 middle, top)
    const levels = [0.06, 0.42, 0.78, 1.14, 1.5, h - t];
    for (const ly of levels) {
      addLocalBox(g, 0, ly, 0, w - 2 * t, t, d - 0.02, matWalnut);
    }
    // Decorative book blocks strictly inside shelf depth
    const bookColors = [0x4c6b7c, 0xa8574b, 0x6c7d5e, 0xc79a52, 0x5c5368];
    const bookMats = bookColors.map((c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.75 }));
    for (let s = 0; s < 4; s++) {
      const baseY = levels[s] + t;
      addLocalBox(g, -w / 4 - 0.14, baseY, 0.01, 0.24, 0.24, 0.22, bookMats[s % bookMats.length]);
      addLocalBox(g, -w / 4 + 0.14, baseY, 0.01, 0.22, 0.21, 0.2, bookMats[(s + 2) % bookMats.length]);
      addLocalBox(g, w / 4 - 0.12, baseY, 0.01, 0.26, 0.25, 0.21, bookMats[(s + 1) % bookMats.length]);
      addLocalBox(g, w / 4 + 0.15, baseY, 0.01, 0.18, 0.22, 0.2, bookMats[(s + 3) % bookMats.length]);
    }
  }

  // 10. 침대 (item_bed): [8.42, 10.42] x [6.90, 8.50] — headboard against right wall (+W/2)
  {
    const { g, w, d } = createFurnitureGroup("item_bed", 8.42, 6.9, 10.42, 8.5);
    const headT = 0.1;
    // Headboard at +W/2
    addLocalBox(g, w / 2 - headT / 2, 0, 0, headT, 1.02, d, matWalnut);
    // Low frame base
    addLocalBox(g, -headT / 2, 0.08, 0, w - headT, 0.22, d, matWalnut);
    // Legs
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        addLocalBox(g, sx * (w / 2 - 0.12), 0, sz * (d / 2 - 0.1), 0.06, 0.08, 0.06, matWalnut);
      }
    }
    // Mattress
    const matW = w - headT - 0.04;
    const matD = d - 0.06;
    addLocalBox(g, -headT / 2, 0.3, 0, matW, 0.24, matD, matMattress);
    // Folded duvet covering foot 2/3 of bed (-X side)
    const duvetW = matW * 0.66;
    addLocalBox(g, -w / 2 + duvetW / 2 + 0.02, 0.54, 0, duvetW, 0.045, matD - 0.02, matDuvet);
    // Two pillows near headboard (+X side)
    addLocalBox(g, w / 2 - headT - 0.24, 0.54, -d / 4 + 0.04, 0.36, 0.11, 0.6, matPillow);
    addLocalBox(g, w / 2 - headT - 0.24, 0.54, d / 4 - 0.04, 0.36, 0.11, 0.6, matPillow);
  }

  // 11. 옷장 (item_wardrobe): [6.28, 8.08] x [9.02, 9.62] — flush left & top, doors face +Z (down into bedroom)
  {
    const { g, w, d } = createFurnitureGroup("item_wardrobe", 6.28, 9.02, 8.08, 9.62);
    const h = 2.1;
    // Toe kick
    addLocalBox(g, 0, 0, -0.02, w - 0.02, 0.07, d - 0.04, matDarkMetal);
    // Main cabinet carcass
    addLocalBox(g, 0, 0.07, -0.015, w, h - 0.07, d - 0.03, matCreamCab);
    // 3 full-height doors on front face (+D/2)
    const doors = 3;
    const doorW = w / doors;
    for (let i = 0; i < doors; i++) {
      const cx = -w / 2 + doorW * (i + 0.5);
      addLocalBox(g, cx, 0.08, d / 2 - 0.015, doorW - 0.01, h - 0.09, 0.02, matCreamCab);
      const handleX = i === 0 ? cx + doorW / 2 - 0.05 : cx - doorW / 2 + 0.05;
      addLocalBox(g, handleX, 0.9, d / 2 - 0.004, 0.014, 0.42, 0.008, matDarkMetal);
    }
  }

  return scene;
}
