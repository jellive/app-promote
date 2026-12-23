export function createScene(THREE) {
  const scene = new THREE.Scene();

  // ---- Dimensions (mm) ----
  const TOTAL_W = 10600;
  const TOTAL_H = 9800;
  const CEIL = 2400;
  const DOOR_HEAD = 2100;
  const WIN_SILL = 900;
  const WIN_HEAD = 2100;
  const OUTER_T = 180;
  const INNER_T = 100;
  const FLOOR_T = 150;

  // Key structural coordinates (mm)
  const X_STUDY_OUT = 3600; // right outer face of study wing
  const X_BED_OUT = 6100; // left outer face of bedroom wing
  const Y_STUDY_OUT = 9000; // top outer face of study wing
  const Y_LIVING_OUT = 7200; // top outer face of living room notch

  const Y_H1 = 3400; // centerline of main east-west inner wall
  const Y_H2 = 6000; // centerline of workshop/study inner wall
  const X_V_KITCHEN = 4100; // centerline of kitchen/entry inner wall
  const X_V_WORK = X_STUDY_OUT - OUTER_T / 2; // 3510, aligns with study right outer wall centerline

  // ---- Coordinate helpers ----
  // Plan (x_mm, y_mm) -> Three.js (x_mm / 1000, height_m, -y_mm / 1000)
  function addBoxMM(parent, x0, x1, y0, y1, h0, h1, mat, name) {
    const w = (x1 - x0) / 1000;
    const d = (y1 - y0) / 1000;
    const h = (h1 - h0) / 1000;
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    mesh.position.set((x0 + x1) / 2000, (h0 + h1) / 2000, -(y0 + y1) / 2000);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    if (name) mesh.name = name;
    parent.add(mesh);
    return mesh;
  }

  function createExtrudedPrismMM(pointsMM, h0, h1, materials, name) {
    const shape = new THREE.Shape();
    shape.moveTo(pointsMM[0][0] / 1000, pointsMM[0][1] / 1000);
    for (let i = 1; i < pointsMM.length; i++) {
      shape.lineTo(pointsMM[i][0] / 1000, pointsMM[i][1] / 1000);
    }
    shape.closePath();

    const geom = new THREE.ExtrudeGeometry(shape, {
      depth: (h1 - h0) / 1000,
      bevelEnabled: false,
    });
    // Rotate (X, Y, Z) -> (X, Z, -Y) so extrusion depth maps to +Y and plan Y maps to -Z
    geom.rotateX(-Math.PI / 2);
    if (h0 !== 0) geom.translate(0, h0 / 1000, 0);

    const mesh = new THREE.Mesh(geom, materials);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    if (name) mesh.name = name;
    return mesh;
  }

  // ---- Procedural Floor Texture ----
  function createFloorTexture() {
    if (typeof document === "undefined") return null;
    const w = 1024;
    const h = Math.round((w * TOTAL_H) / TOTAL_W);
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;

    const px = (x) => (x / TOTAL_W) * w;
    const py = (y) => (1 - y / TOTAL_H) * h;

    // Warm oak wood plank base across the house
    ctx.fillStyle = "#d9c2a3";
    ctx.fillRect(0, 0, w, h);

    const plankH = (160 / TOTAL_H) * h;
    const plankW = (1100 / TOTAL_W) * w;
    for (let row = 0; row * plankH < h; row++) {
      const yTop = row * plankH;
      const offset = ((row * 37) % 10) * (plankW / 10);
      for (let col = -1; col * plankW < w + plankW; col++) {
        const xLeft = col * plankW + offset;
        const hash = Math.sin(row * 127.1 + col * 311.7) * 43758.5453;
        const frac = hash - Math.floor(hash);
        const shade = Math.round((frac - 0.5) * 14);
        ctx.fillStyle = `rgb(${216 + shade}, ${191 + shade}, ${158 + shade})`;
        ctx.fillRect(xLeft, yTop, plankW, plankH);
        ctx.strokeStyle = "rgba(135, 105, 72, 0.22)";
        ctx.lineWidth = 1;
        ctx.strokeRect(xLeft + 0.5, yTop + 0.5, plankW - 1, plankH - 1);
      }
    }

    // Entryway (현관) light stone tile polygon
    const drawTiledZone = (pts, baseColor, lineColor, tileMM) => {
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(px(pts[0][0]), py(pts[0][1]));
      for (let i = 1; i < pts.length; i++) ctx.lineTo(px(pts[i][0]), py(pts[i][1]));
      ctx.closePath();
      ctx.clip();

      ctx.fillStyle = baseColor;
      ctx.fillRect(0, 0, w, h);

      ctx.strokeStyle = lineColor;
      ctx.lineWidth = 1;
      for (let x = 0; x <= TOTAL_W; x += tileMM) {
        ctx.beginPath();
        ctx.moveTo(px(x), 0);
        ctx.lineTo(px(x), h);
        ctx.stroke();
      }
      for (let y = 0; y <= TOTAL_H; y += tileMM) {
        ctx.beginPath();
        ctx.moveTo(0, py(y));
        ctx.lineTo(w, py(y));
        ctx.stroke();
      }
      ctx.restore();
    };

    // Entryway polygon (between kitchen wall IW2 and diagonal wall IW6, below H1)
    drawTiledZone(
      [
        [X_V_KITCHEN, 0],
        [7000, 90],
        [8200, Y_H1],
        [X_V_KITCHEN, Y_H1],
      ],
      "#dcd8d0",
      "rgba(120, 115, 108, 0.30)",
      450
    );

    // Bathroom polygon (right of diagonal wall IW6, below H1)
    drawTiledZone(
      [
        [7000, 90],
        [TOTAL_W, 0],
        [TOTAL_W, Y_H1],
        [8200, Y_H1],
      ],
      "#d5dde0",
      "rgba(110, 125, 132, 0.35)",
      300
    );

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = THREE.ClampToEdgeWrapping;
    tex.wrapT = THREE.ClampToEdgeWrapping;
    // ExtrudeGeometry top UV is in raw shape meters (x, y)
    tex.repeat.set(1000 / TOTAL_W, 1000 / TOTAL_H);
    tex.anisotropy = 4;
    return tex;
  }

  // ---- Materials ----
  const floorTex = createFloorTexture();
  const matFloorTop = new THREE.MeshStandardMaterial({
    color: floorTex ? 0xffffff : 0xd9c2a3,
    map: floorTex || null,
    roughness: 0.78,
    metalness: 0.02,
  });
  const matFloorSide = new THREE.MeshStandardMaterial({
    color: 0xa69c90,
    roughness: 0.9,
    metalness: 0.0,
  });
  const matOuterWall = new THREE.MeshStandardMaterial({
    color: 0xf1eee8,
    roughness: 0.85,
    metalness: 0.0,
  });
  const matInnerWall = new THREE.MeshStandardMaterial({
    color: 0xf7f5f0,
    roughness: 0.85,
    metalness: 0.0,
  });
  const matGlass = new THREE.MeshStandardMaterial({
    color: 0xaad4eb,
    roughness: 0.08,
    metalness: 0.12,
    transparent: true,
    opacity: 0.28,
    depthWrite: false,
  });

  // Furniture materials
  const matOak = new THREE.MeshStandardMaterial({ color: 0xc29563, roughness: 0.65, metalness: 0.02 });
  const matDarkWood = new THREE.MeshStandardMaterial({ color: 0x6f4e32, roughness: 0.65, metalness: 0.04 });
  const matLightWood = new THREE.MeshStandardMaterial({ color: 0xd9b88c, roughness: 0.68, metalness: 0.02 });
  const matCabinetWhite = new THREE.MeshStandardMaterial({ color: 0xf0ede6, roughness: 0.55, metalness: 0.04 });
  const matCounterTop = new THREE.MeshStandardMaterial({ color: 0xe6e3dc, roughness: 0.35, metalness: 0.05 });
  const matSteel = new THREE.MeshStandardMaterial({ color: 0xbac0c6, roughness: 0.3, metalness: 0.75 });
  const matDarkSteel = new THREE.MeshStandardMaterial({ color: 0x32363c, roughness: 0.4, metalness: 0.65 });
  const matCooktop = new THREE.MeshStandardMaterial({ color: 0x1e2024, roughness: 0.15, metalness: 0.3 });
  const matPorcelain = new THREE.MeshStandardMaterial({ color: 0xfafbfc, roughness: 0.18, metalness: 0.05 });
  const matBathWater = new THREE.MeshStandardMaterial({ color: 0xd8ebf2, roughness: 0.25, metalness: 0.05 });
  const matSofa = new THREE.MeshStandardMaterial({ color: 0x6b7c85, roughness: 0.9, metalness: 0.0 });
  const matSofaCushion = new THREE.MeshStandardMaterial({ color: 0x7a8d96, roughness: 0.92, metalness: 0.0 });
  const matMattress = new THREE.MeshStandardMaterial({ color: 0xf5f3ee, roughness: 0.85, metalness: 0.0 });
  const matDuvet = new THREE.MeshStandardMaterial({ color: 0x9aa8b2, roughness: 0.88, metalness: 0.0 });
  const matPillow = new THREE.MeshStandardMaterial({ color: 0xfaf8f5, roughness: 0.85, metalness: 0.0 });
  const matBookColors = [0x9e5045, 0x4b6e82, 0x6e855c, 0xc79b4b, 0x7b658a].map(
    (c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.75, metalness: 0.02 })
  );

  // ---- Lighting ----
  const hemiLight = new THREE.HemisphereLight(0xf6f9ff, 0xd8cbb8, 1.1);
  hemiLight.position.set(TOTAL_W / 2000, 10, -TOTAL_H / 2000);
  scene.add(hemiLight);

  const sunLight = new THREE.DirectionalLight(0xfff6e8, 1.35);
  sunLight.position.set(14, 18, 8);
  sunLight.target.position.set(TOTAL_W / 2000, 0, -TOTAL_H / 2000);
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

  const fillLight = new THREE.DirectionalLight(0xdce8fa, 0.45);
  fillLight.position.set(-8, 12, -16);
  fillLight.target.position.set(TOTAL_W / 2000, 0, -TOTAL_H / 2000);
  scene.add(fillLight);
  scene.add(fillLight.target);

  // ---- Floor Slab (top surface at y = 0) ----
  const houseFootprintMM = [
    [0, 0],
    [TOTAL_W, 0],
    [TOTAL_W, TOTAL_H],
    [X_BED_OUT, TOTAL_H],
    [X_BED_OUT, Y_LIVING_OUT],
    [X_STUDY_OUT, Y_LIVING_OUT],
    [X_STUDY_OUT, Y_STUDY_OUT],
    [0, Y_STUDY_OUT],
  ];
  const floorMesh = createExtrudedPrismMM(
    houseFootprintMM,
    -FLOOR_T,
    0,
    [matFloorTop, matFloorSide],
    "floor"
  );
  floorMesh.castShadow = false;
  scene.add(floorMesh);

  // ---- Wall Builders ----
  const wallsGroup = new THREE.Group();
  wallsGroup.name = "walls";
  scene.add(wallsGroup);

  function addHorizontalWall(y0, y1, xStart, xEnd, openings, mat) {
    const sorted = [...openings].sort((a, b) => a.start - b.start);
    let cursor = xStart;
    const yMid = (y0 + y1) / 2;
    for (const op of sorted) {
      if (op.start > cursor) {
        addBoxMM(wallsGroup, cursor, op.start, y0, y1, 0, CEIL, mat);
      }
      if (op.type === "door") {
        addBoxMM(wallsGroup, op.start, op.end, y0, y1, DOOR_HEAD, CEIL, mat);
      } else if (op.type === "window") {
        addBoxMM(wallsGroup, op.start, op.end, y0, y1, 0, WIN_SILL, mat);
        addBoxMM(wallsGroup, op.start, op.end, y0, y1, WIN_HEAD, CEIL, mat);
        const glass = addBoxMM(
          wallsGroup,
          op.start,
          op.end,
          yMid - 6,
          yMid + 6,
          WIN_SILL,
          WIN_HEAD,
          matGlass,
          op.glassName
        );
        glass.castShadow = false;
        glass.receiveShadow = false;
      }
      cursor = op.end;
    }
    if (cursor < xEnd) {
      addBoxMM(wallsGroup, cursor, xEnd, y0, y1, 0, CEIL, mat);
    }
  }

  function addVerticalWall(x0, x1, yStart, yEnd, openings, mat) {
    const sorted = [...openings].sort((a, b) => a.start - b.start);
    let cursor = yStart;
    const xMid = (x0 + x1) / 2;
    for (const op of sorted) {
      if (op.start > cursor) {
        addBoxMM(wallsGroup, x0, x1, cursor, op.start, 0, CEIL, mat);
      }
      if (op.type === "door") {
        addBoxMM(wallsGroup, x0, x1, op.start, op.end, DOOR_HEAD, CEIL, mat);
      } else if (op.type === "window") {
        addBoxMM(wallsGroup, x0, x1, op.start, op.end, 0, WIN_SILL, mat);
        addBoxMM(wallsGroup, x0, x1, op.start, op.end, WIN_HEAD, CEIL, mat);
        const glass = addBoxMM(
          wallsGroup,
          xMid - 6,
          xMid + 6,
          op.start,
          op.end,
          WIN_SILL,
          WIN_HEAD,
          matGlass,
          op.glassName
        );
        glass.castShadow = false;
        glass.receiveShadow = false;
      }
      cursor = op.end;
    }
    if (cursor < yEnd) {
      addBoxMM(wallsGroup, x0, x1, cursor, yEnd, 0, CEIL, mat);
    }
  }

  function addSlantedWall(cx0, cy0, cx1, cy1, clipY0, clipY1, thickness, mat) {
    const dx = cx1 - cx0;
    const dy = cy1 - cy0;
    const len = Math.hypot(dx, dy);
    const halfDx = (thickness / 2) * (len / Math.abs(dy));
    const xAtY = (y) => cx0 + (dx / dy) * (y - cy0);

    const xBot = xAtY(clipY0);
    const xTop = xAtY(clipY1);
    const poly = [
      [xBot - halfDx, clipY0],
      [xBot + halfDx, clipY0],
      [xTop + halfDx, clipY1],
      [xTop - halfDx, clipY1],
    ];
    wallsGroup.add(createExtrudedPrismMM(poly, 0, CEIL, mat));
  }

  // ---- Outer Walls (180 mm thick, zero overlap at corners) ----
  // Bottom outer wall (y = 0..180) with front entrance door
  addHorizontalWall(
    0,
    OUTER_T,
    0,
    TOTAL_W,
    [{ type: "door", start: 4900, end: 5900 }],
    matOuterWall
  );

  // Right outer wall (x = 10420..10600, y = 180..9800) with bathroom & bedroom windows
  addVerticalWall(
    TOTAL_W - OUTER_T,
    TOTAL_W,
    OUTER_T,
    TOTAL_H,
    [
      { type: "window", start: 1150, end: 2050, glassName: "glass_bath" },
      { type: "window", start: 6000, end: 7800, glassName: "glass_bedroom" },
    ],
    matOuterWall
  );

  // Top-right outer wall (bedroom top, y = 9620..9800, x = 6100..10420)
  addHorizontalWall(
    TOTAL_H - OUTER_T,
    TOTAL_H,
    X_BED_OUT,
    TOTAL_W - OUTER_T,
    [],
    matOuterWall
  );

  // Left outer wall of bedroom wing (x = 6100..6280, y = 7020..9620)
  addVerticalWall(
    X_BED_OUT,
    X_BED_OUT + OUTER_T,
    Y_LIVING_OUT - OUTER_T,
    TOTAL_H - OUTER_T,
    [],
    matOuterWall
  );

  // Living room top outer wall (y = 7020..7200, x = 3600..6100) with living room window
  addHorizontalWall(
    Y_LIVING_OUT - OUTER_T,
    Y_LIVING_OUT,
    X_STUDY_OUT,
    X_BED_OUT,
    [{ type: "window", start: 4100, end: 5600, glassName: "glass_living" }],
    matOuterWall
  );

  // Right outer wall of study wing (x = 3420..3600, y = 7020..9000)
  addVerticalWall(
    X_STUDY_OUT - OUTER_T,
    X_STUDY_OUT,
    Y_LIVING_OUT - OUTER_T,
    Y_STUDY_OUT,
    [],
    matOuterWall
  );

  // Top outer wall of study wing (y = 8820..9000, x = 0..3420)
  addHorizontalWall(
    Y_STUDY_OUT - OUTER_T,
    Y_STUDY_OUT,
    0,
    X_STUDY_OUT - OUTER_T,
    [],
    matOuterWall
  );

  // Left outer wall (x = 0..180, y = 180..8820) with kitchen & study windows
  addVerticalWall(
    0,
    OUTER_T,
    OUTER_T,
    Y_STUDY_OUT - OUTER_T,
    [
      { type: "window", start: 1000, end: 2400, glassName: "glass_kitchen" },
      { type: "window", start: 7000, end: 8200, glassName: "glass_study" },
    ],
    matOuterWall
  );

  // ---- Inner Walls (100 mm thick) ----
  // IW1: Main horizontal inner wall (y = 3350..3450) with living, bedroom, and bathroom doors
  addHorizontalWall(
    Y_H1 - INNER_T / 2,
    Y_H1 + INNER_T / 2,
    OUTER_T,
    TOTAL_W - OUTER_T,
    [
      { type: "door", start: 5000, end: 6100 },
      { type: "door", start: 7150, end: 7950 },
      { type: "door", start: 9100, end: 9850 },
    ],
    matInnerWall
  );

  // IW2: Vertical wall between kitchen and entryway (x = 4050..4150) with kitchen door
  addVerticalWall(
    X_V_KITCHEN - INNER_T / 2,
    X_V_KITCHEN + INNER_T / 2,
    OUTER_T,
    Y_H1 - INNER_T / 2,
    [{ type: "door", start: 1350, end: 2250 }],
    matInnerWall
  );

  // IW3: Vertical wall between workshop/study and living room (x = 3460..3560) with workshop door
  addVerticalWall(
    X_V_WORK - INNER_T / 2,
    X_V_WORK + INNER_T / 2,
    Y_H1 + INNER_T / 2,
    Y_LIVING_OUT - OUTER_T,
    [{ type: "door", start: 4250, end: 5150 }],
    matInnerWall
  );

  // IW4: Horizontal wall between workshop and study (y = 5950..6050) with study door
  addHorizontalWall(
    Y_H2 - INNER_T / 2,
    Y_H2 + INNER_T / 2,
    OUTER_T,
    X_V_WORK - INNER_T / 2,
    [{ type: "door", start: 1900, end: 2700 }],
    matInnerWall
  );

  // IW5: Upper diagonal wall between living room and bedroom
  // Centerline: (6190, 7110) -> (7000, 3400), clipped cleanly between H1 top (3450) and H3 inner (7020)
  addSlantedWall(
    X_BED_OUT + OUTER_T / 2,
    Y_LIVING_OUT - OUTER_T / 2,
    7000,
    Y_H1,
    Y_H1 + INNER_T / 2,
    Y_LIVING_OUT - OUTER_T,
    INNER_T,
    matInnerWall
  );

  // IW6: Lower diagonal wall between entryway and bathroom
  // Centerline: (7000, 90) -> (8200, 3400), clipped cleanly between bottom inner (180) and H1 bottom (3350)
  addSlantedWall(
    7000,
    OUTER_T / 2,
    8200,
    Y_H1,
    OUTER_T,
    Y_H1 - INNER_T / 2,
    INNER_T,
    matInnerWall
  );

  // ---- Furniture Helper (all parts strictly bounded inside [x0, x1] x [y0, y1]) ----
  function makeFurniture(name, x0, x1, y0, y1) {
    const group = new THREE.Group();
    group.name = name;
    scene.add(group);
    const sx = x1 - x0;
    const sy = y1 - y0;
    const part = (fx0, fx1, fy0, fy1, h0m, h1m, mat) =>
      addBoxMM(
        group,
        x0 + sx * fx0,
        x0 + sx * fx1,
        y0 + sy * fy0,
        y0 + sy * fy1,
        h0m * 1000,
        h1m * 1000,
        mat
      );
    return { group, part };
  }

  // 1. 조리대 (item_counter): x = 180..2880 (2700), y = 180..780 (600)
  {
    const { part } = makeFurniture("item_counter", 180, 2880, 180, 780);
    // Recessed toe-kick + main lower cabinetry
    part(0.0, 1.0, 0.0, 0.88, 0.0, 0.09, matDarkSteel);
    part(0.0, 1.0, 0.0, 0.96, 0.09, 0.84, matCabinetWhite);
    // Cabinet front doors (facing +y)
    for (let i = 0; i < 4; i++) {
      const a = 0.01 + i * 0.245;
      const b = a + 0.235;
      part(a, b, 0.96, 0.99, 0.11, 0.82, matCabinetWhite);
      part((a + b) / 2 - 0.025, (a + b) / 2 + 0.025, 0.985, 1.0, 0.72, 0.74, matSteel);
    }
    // Countertop slab filling full box footprint
    part(0.0, 1.0, 0.0, 1.0, 0.84, 0.88, matCounterTop);
    // Sink basin + faucet on left-middle
    part(0.14, 0.42, 0.16, 0.84, 0.865, 0.885, matSteel);
    part(0.16, 0.40, 0.20, 0.80, 0.875, 0.888, matDarkSteel);
    part(0.27, 0.29, 0.06, 0.14, 0.88, 1.06, matSteel);
    part(0.27, 0.29, 0.06, 0.34, 1.04, 1.07, matSteel);
    // Induction cooktop on right
    part(0.64, 0.90, 0.16, 0.84, 0.88, 0.892, matCooktop);
  }

  // 2. 식탁 (item_table): x = 1300..2750 (1450), y = 1650..2500 (850)
  {
    const { part } = makeFurniture("item_table", 1300, 2750, 1650, 2500);
    part(0.0, 1.0, 0.0, 1.0, 0.71, 0.75, matOak);
    part(0.05, 0.95, 0.08, 0.92, 0.65, 0.71, matDarkWood);
    part(0.03, 0.08, 0.05, 0.13, 0.0, 0.71, matDarkWood);
    part(0.92, 0.97, 0.05, 0.13, 0.0, 0.71, matDarkWood);
    part(0.03, 0.08, 0.87, 0.95, 0.0, 0.71, matDarkWood);
    part(0.92, 0.97, 0.87, 0.95, 0.0, 0.71, matDarkWood);
  }

  // 3. 냉장고 (item_fridge): x = 180..930 (750), y = 2550..3350 (800)
  {
    const { part } = makeFurniture("item_fridge", 180, 930, 2550, 3350);
    // Main body against west & north walls, doors facing +x
    part(0.0, 0.92, 0.0, 1.0, 0.0, 1.85, matSteel);
    // Upper fridge door & lower freezer door
    part(0.92, 0.985, 0.01, 0.99, 0.64, 1.84, matSteel);
    part(0.92, 0.985, 0.01, 0.99, 0.02, 0.61, matSteel);
    // Vertical recessed/slim handles staying inside [0, 1]
    part(0.985, 1.0, 0.08, 0.12, 0.78, 1.38, matDarkSteel);
    part(0.985, 1.0, 0.08, 0.12, 0.25, 0.55, matDarkSteel);
  }

  // 4. 신발장 (item_shoes): x = 4150..5000 (850), y = 2950..3350 (400)
  {
    const { part } = makeFurniture("item_shoes", 4150, 5000, 2950, 3350);
    // Against north (H1) and west (IW2) walls, doors facing -y
    part(0.0, 1.0, 0.04, 1.0, 0.0, 1.02, matCabinetWhite);
    part(0.0, 1.0, 0.0, 1.0, 1.02, 1.05, matLightWood);
    part(0.01, 0.49, 0.0, 0.04, 0.05, 1.0, matCabinetWhite);
    part(0.51, 0.99, 0.0, 0.04, 0.05, 1.0, matCabinetWhite);
    part(0.44, 0.465, 0.0, 0.015, 0.65, 0.85, matDarkSteel);
    part(0.535, 0.56, 0.0, 0.015, 0.65, 0.85, matDarkSteel);
  }

  // 5. 욕조 (item_bath): x = 8820..10420 (1600), y = 180..980 (800)
  {
    const { part } = makeFurniture("item_bath", 8820, 10420, 180, 980);
    // Solid tub base + 4 rim walls forming a true recessed interior
    part(0.0, 1.0, 0.0, 1.0, 0.0, 0.12, matPorcelain);
    part(0.0, 1.0, 0.0, 0.12, 0.12, 0.56, matPorcelain);
    part(0.0, 1.0, 0.88, 1.0, 0.12, 0.56, matPorcelain);
    part(0.0, 0.08, 0.12, 0.88, 0.12, 0.56, matPorcelain);
    part(0.92, 1.0, 0.12, 0.88, 0.12, 0.56, matPorcelain);
    // Subtle inner floor tint
    part(0.08, 0.92, 0.12, 0.88, 0.12, 0.14, matBathWater);
    // Chrome filler faucet on the east rim
    part(0.93, 0.98, 0.46, 0.54, 0.56, 0.66, matSteel);
    part(0.84, 0.98, 0.47, 0.53, 0.63, 0.66, matSteel);
  }

  // 6. 소파 (item_sofa): x = 4400..6100 (1700), y = 5320..6170 (850)
  {
    const { part } = makeFurniture("item_sofa", 4400, 6100, 5320, 6170);
    // Short dark wood legs
    part(0.03, 0.07, 0.05, 0.12, 0.0, 0.10, matDarkWood);
    part(0.93, 0.97, 0.05, 0.12, 0.0, 0.10, matDarkWood);
    part(0.03, 0.07, 0.88, 0.95, 0.0, 0.10, matDarkWood);
    part(0.93, 0.97, 0.88, 0.95, 0.0, 0.10, matDarkWood);
    // Base deck covering full footprint
    part(0.0, 1.0, 0.0, 1.0, 0.10, 0.26, matSofa);
    // Backrest (north side, facing -y into living room) & armrests
    part(0.0, 1.0, 0.80, 1.0, 0.26, 0.80, matSofa);
    part(0.0, 0.11, 0.0, 0.80, 0.26, 0.60, matSofa);
    part(0.89, 1.0, 0.0, 0.80, 0.26, 0.60, matSofa);
    // 3 seat cushions + 3 back cushions
    for (let i = 0; i < 3; i++) {
      const a = 0.115 + i * 0.258;
      const b = a + 0.250;
      part(a, b, 0.02, 0.79, 0.26, 0.43, matSofaCushion);
      part(a, b, 0.66, 0.81, 0.43, 0.76, matSofaCushion);
    }
  }

  // 7. 작업대 (item_bench): x = 180..1780 (1600), y = 3450..4150 (700)
  {
    const { part } = makeFurniture("item_bench", 180, 1780, 3450, 4150);
    // Heavy butcher-block top
    part(0.0, 1.0, 0.0, 1.0, 0.80, 0.85, matOak);
    // Steel frame legs & rails
    part(0.02, 0.06, 0.04, 0.12, 0.0, 0.80, matDarkSteel);
    part(0.94, 0.98, 0.04, 0.12, 0.0, 0.80, matDarkSteel);
    part(0.02, 0.06, 0.88, 0.96, 0.0, 0.80, matDarkSteel);
    part(0.94, 0.98, 0.88, 0.96, 0.0, 0.80, matDarkSteel);
    // Lower shelf + under-top tool drawer box
    part(0.04, 0.96, 0.06, 0.94, 0.22, 0.26, matLightWood);
    part(0.06, 0.48, 0.10, 0.94, 0.64, 0.80, matDarkSteel);
  }

  // 8. 책상 (item_desk): x = 180..1680 (1500), y = 8170..8820 (650)
  {
    const { part } = makeFurniture("item_desk", 180, 1680, 8170, 8820);
    // Desktop against north & west walls
    part(0.0, 1.0, 0.0, 1.0, 0.71, 0.75, matLightWood);
    // Left panel leg + modesty back panel
    part(0.01, 0.05, 0.04, 0.96, 0.0, 0.71, matOak);
    part(0.05, 0.70, 0.92, 0.97, 0.28, 0.71, matOak);
    // Right drawer pedestal (facing -y)
    part(0.70, 0.99, 0.05, 0.96, 0.0, 0.71, matCabinetWhite);
    part(0.71, 0.98, 0.02, 0.05, 0.48, 0.69, matLightWood);
    part(0.71, 0.98, 0.02, 0.05, 0.25, 0.46, matLightWood);
    part(0.71, 0.98, 0.02, 0.05, 0.04, 0.23, matLightWood);
  }

  // 9. 책장 (item_shelf): x = 1920..3420 (1500), y = 8420..8820 (400)
  {
    const { part } = makeFurniture("item_shelf", 1920, 3420, 8420, 8820);
    // Carcass against north & east walls, open side facing -y
    part(0.0, 1.0, 0.93, 1.0, 0.0, 1.80, matOak); // back panel
    part(0.0, 0.03, 0.0, 1.0, 0.0, 1.80, matOak); // left side
    part(0.97, 1.0, 0.0, 1.0, 0.0, 1.80, matOak); // right side
    part(0.49, 0.51, 0.02, 0.93, 0.04, 1.76, matOak); // center divider
    const shelfHeights = [0.0, 0.36, 0.72, 1.08, 1.44, 1.76];
    for (const sh of shelfHeights) {
      part(0.0, 1.0, 0.0, 1.0, sh, sh + 0.04, matOak);
    }
    // Neat book blocks tucked inside shelves
    const bookRows = [
      { y: 0.40, fx0: 0.05, fx1: 0.32, h: 0.26, c: 0 },
      { y: 0.40, fx0: 0.54, fx1: 0.85, h: 0.24, c: 1 },
      { y: 0.76, fx0: 0.10, fx1: 0.45, h: 0.25, c: 2 },
      { y: 0.76, fx0: 0.54, fx1: 0.78, h: 0.27, c: 3 },
      { y: 1.12, fx0: 0.05, fx1: 0.38, h: 0.24, c: 4 },
      { y: 1.12, fx0: 0.60, fx1: 0.93, h: 0.25, c: 0 },
      { y: 1.48, fx0: 0.08, fx1: 0.40, h: 0.23, c: 1 },
    ];
    for (const b of bookRows) {
      part(b.fx0, b.fx1, 0.18, 0.88, b.y, b.y + b.h, matBookColors[b.c]);
    }
  }

  // 10. 침대 (item_bed): x = 8420..10420 (2000), y = 6800..8500 (1700)
  {
    const { part } = makeFurniture("item_bed", 8420, 10420, 6800, 8500);
    // Legs
    part(0.02, 0.06, 0.02, 0.07, 0.0, 0.12, matDarkWood);
    part(0.94, 0.98, 0.02, 0.07, 0.0, 0.12, matDarkWood);
    part(0.02, 0.06, 0.93, 0.98, 0.0, 0.12, matDarkWood);
    part(0.94, 0.98, 0.93, 0.98, 0.0, 0.12, matDarkWood);
    // Platform base + headboard against east wall (fx = 0.94..1.0)
    part(0.0, 1.0, 0.0, 1.0, 0.12, 0.28, matOak);
    part(0.94, 1.0, 0.0, 1.0, 0.28, 0.96, matOak);
    // Mattress + duvet + two pillows
    part(0.02, 0.94, 0.02, 0.98, 0.28, 0.50, matMattress);
    part(0.015, 0.66, 0.015, 0.985, 0.48, 0.55, matDuvet);
    part(0.72, 0.91, 0.08, 0.45, 0.50, 0.62, matPillow);
    part(0.72, 0.91, 0.55, 0.92, 0.50, 0.62, matPillow);
  }

  // 11. 옷장 (item_wardrobe): x = 6280..8080 (1800), y = 9020..9620 (600)
  {
    const { part } = makeFurniture("item_wardrobe", 6280, 8080, 9020, 9620);
    // Against north & west walls of bedroom, 3 doors facing -y
    part(0.0, 1.0, 0.04, 1.0, 0.0, 2.10, matCabinetWhite);
    part(0.0, 1.0, 0.0, 0.04, 0.0, 0.06, matLightWood);
    for (let i = 0; i < 3; i++) {
      const a = 0.005 + i * 0.332;
      const b = a + 0.324;
      part(a, b, 0.01, 0.04, 0.06, 2.08, matCabinetWhite);
      const hx = i === 0 ? b - 0.03 : a + 0.02;
      part(hx, hx + 0.012, 0.0, 0.012, 0.85, 1.25, matDarkWood);
    }
  }

  return scene;
}
