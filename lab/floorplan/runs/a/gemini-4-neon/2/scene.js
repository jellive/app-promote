export function createScene(THREE) {
  const scene = new THREE.Scene();

  // ---- Dimensions (mm) ----
  const H = 2400; // ceiling height
  const DOOR_H = 2100; // door head
  const WIN_BOT = 900; // window sill
  const WIN_TOP = 2100; // window head
  const FLOOR_T = 150; // floor slab thickness (top at y = 0)

  // Exterior walls (200mm)
  const W = 11400;
  const D = 8800;
  const X_NOTCH = 4200; // west outer face of upper living room
  const X_NOTCH_IN = 4400; // west inner face of upper living room
  const Y_NOTCH = 6400; // north outer face of bedroom
  const Y_NOTCH_IN = 6200; // north inner face of bedroom

  // Interior wall centerlines (120mm thickness -> +-60mm)
  const Y_MID = 3000;
  const X_BATH = 3300;
  const X_BED = 4300;
  const X_KITCHEN = 7600;
  const SLANT_X0 = 8000;
  const SLANT_Y0 = 3000;
  const SLANT_X1 = 8900;
  const SLANT_Y1 = 8700;

  // ---- Procedural Textures ----
  function makeCanvasTexture(width, height, drawFn, repeatX = 1, repeatY = 1) {
    if (typeof document === "undefined") return null;
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;
    drawFn(ctx, width, height);
    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX, repeatY);
    if ("SRGBColorSpace" in THREE) {
      tex.colorSpace = THREE.SRGBColorSpace;
    }
    return tex;
  }

  const woodFloorTex = makeCanvasTexture(
    512,
    512,
    (ctx, w, h) => {
      ctx.fillStyle = "#c9a679";
      ctx.fillRect(0, 0, w, h);
      const planks = 8;
      const ph = h / planks;
      const shades = ["#caa87d", "#c29d70", "#cfa97e", "#be986b", "#c7a377", "#c49f72", "#cca97e", "#c09b6e"];
      for (let i = 0; i < planks; i++) {
        ctx.fillStyle = shades[i % shades.length];
        ctx.fillRect(0, i * ph, w, ph);
        // subtle wood grain lines
        ctx.strokeStyle = "rgba(110, 74, 38, 0.12)";
        ctx.lineWidth = 1;
        for (let g = 1; g < 5; g++) {
          ctx.beginPath();
          ctx.moveTo(0, i * ph + (ph * g) / 5);
          ctx.lineTo(w, i * ph + (ph * g) / 5 + ((i % 2 === 0 ? 1 : -1) * 2));
          ctx.stroke();
        }
        // horizontal seam
        ctx.fillStyle = "rgba(90, 60, 32, 0.25)";
        ctx.fillRect(0, i * ph, w, 1.5);
        // staggered vertical seam
        const vx = ((i * 193 + 97) % w);
        ctx.fillRect(vx, i * ph, 1.5, ph);
      }
    },
    0.85,
    0.85
  );

  const makeTileTex = (base, alt, grout, cells = 4) =>
    makeCanvasTexture(
      512,
      512,
      (ctx, w, h) => {
        const cw = w / cells;
        const ch = h / cells;
        for (let r = 0; r < cells; r++) {
          for (let c = 0; c < cells; c++) {
            ctx.fillStyle = (r + c) % 2 === 0 ? base : alt;
            ctx.fillRect(c * cw, r * ch, cw, ch);
          }
        }
        ctx.strokeStyle = grout;
        ctx.lineWidth = 4;
        for (let i = 0; i <= cells; i++) {
          ctx.beginPath();
          ctx.moveTo(i * cw, 0);
          ctx.lineTo(i * cw, h);
          ctx.stroke();
          ctx.beginPath();
          ctx.moveTo(0, i * ch);
          ctx.lineTo(w, i * ch);
          ctx.stroke();
        }
      },
      0.8,
      0.8
    );

  const bathTileTex = makeTileTex("#dfe5e8", "#d7dfe3", "#bfc8cd", 4);
  const entryTileTex = makeTileTex("#d8d5ce", "#d1cdc5", "#b7b3ab", 3);
  const kitchenTileTex = makeTileTex("#e3e0d8", "#dcd8cf", "#c4c0b6", 3);

  // ---- Materials ----
  const matWall = new THREE.MeshStandardMaterial({
    color: 0xf1eee8,
    roughness: 0.88,
    metalness: 0.0,
  });
  const matGlass = new THREE.MeshPhysicalMaterial({
    color: 0xd4ecff,
    transparent: true,
    opacity: 0.28,
    roughness: 0.08,
    metalness: 0.08,
    depthWrite: false,
  });

  const matWoodFloor = new THREE.MeshStandardMaterial({
    color: woodFloorTex ? 0xffffff : 0xc6a377,
    map: woodFloorTex,
    roughness: 0.65,
    metalness: 0.02,
  });
  const matBathFloor = new THREE.MeshStandardMaterial({
    color: bathTileTex ? 0xffffff : 0xdbe2e5,
    map: bathTileTex,
    roughness: 0.55,
    metalness: 0.04,
  });
  const matEntryFloor = new THREE.MeshStandardMaterial({
    color: entryTileTex ? 0xffffff : 0xd5d2cb,
    map: entryTileTex,
    roughness: 0.65,
    metalness: 0.02,
  });
  const matKitchenFloor = new THREE.MeshStandardMaterial({
    color: kitchenTileTex ? 0xffffff : 0xdfdcd4,
    map: kitchenTileTex,
    roughness: 0.6,
    metalness: 0.02,
  });

  // Furniture materials
  const matWhitePorcelain = new THREE.MeshStandardMaterial({ color: 0xf7f8fa, roughness: 0.25, metalness: 0.05 });
  const matBathInner = new THREE.MeshStandardMaterial({ color: 0xe6f0f5, roughness: 0.2, metalness: 0.05 });
  const matChrome = new THREE.MeshStandardMaterial({ color: 0xc8ced4, roughness: 0.25, metalness: 0.78 });
  const matAppliance = new THREE.MeshStandardMaterial({ color: 0xe9ecef, roughness: 0.35, metalness: 0.15 });
  const matDarkGlass = new THREE.MeshStandardMaterial({ color: 0x262c34, roughness: 0.2, metalness: 0.3 });
  const matStainless = new THREE.MeshStandardMaterial({ color: 0xbcc3ca, roughness: 0.32, metalness: 0.7 });
  const matOak = new THREE.MeshStandardMaterial({ color: 0xc89f6d, roughness: 0.6, metalness: 0.02 });
  const matWalnut = new THREE.MeshStandardMaterial({ color: 0x7d5638, roughness: 0.55, metalness: 0.03 });
  const matCabinet = new THREE.MeshStandardMaterial({ color: 0xeae5dc, roughness: 0.55, metalness: 0.02 });
  const matCounterTop = new THREE.MeshStandardMaterial({ color: 0xf2f0eb, roughness: 0.35, metalness: 0.05 });
  const matSofa = new THREE.MeshStandardMaterial({ color: 0x6f828d, roughness: 0.88, metalness: 0.0 });
  const matSofaCushion = new THREE.MeshStandardMaterial({ color: 0x7c909b, roughness: 0.9, metalness: 0.0 });
  const matMattress = new THREE.MeshStandardMaterial({ color: 0xf4f2ed, roughness: 0.85, metalness: 0.0 });
  const matBlanket = new THREE.MeshStandardMaterial({ color: 0x8ea4b2, roughness: 0.88, metalness: 0.0 });
  const matPillow = new THREE.MeshStandardMaterial({ color: 0xfaf9f6, roughness: 0.85, metalness: 0.0 });
  const matDarkMetal = new THREE.MeshStandardMaterial({ color: 0x3b3f45, roughness: 0.45, metalness: 0.55 });
  const matWardrobe = new THREE.MeshStandardMaterial({ color: 0xddd7cc, roughness: 0.62, metalness: 0.02 });
  const matBookColors = [0x8c4f45, 0x4b6b84, 0x5c7a5f, 0xb5894d, 0x6f5b7c, 0xc4b7a3].map(
    (c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.78, metalness: 0.0 })
  );

  // ---- Geometry Helpers (Plan mm -> Scene m: (x/1000, h/1000, -y/1000)) ----
  function addBoxMM(parent, x0, x1, y0, y1, h0, h1, material, name) {
    const w = (x1 - x0) / 1000;
    const h = (h1 - h0) / 1000;
    const d = (y1 - y0) / 1000;
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
    mesh.position.set((x0 + x1) / 2000, (h0 + h1) / 2000, -(y0 + y1) / 2000);
    if (name) mesh.name = name;
    parent.add(mesh);
    return mesh;
  }

  function addExtrudedPlanMM(parent, ptsMM, h0, h1, material, name) {
    const shape = new THREE.Shape();
    shape.moveTo(ptsMM[0][0] / 1000, ptsMM[0][1] / 1000);
    for (let i = 1; i < ptsMM.length; i++) {
      shape.lineTo(ptsMM[i][0] / 1000, ptsMM[i][1] / 1000);
    }
    shape.closePath();
    const depth = (h1 - h0) / 1000;
    const geo = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false });
    geo.rotateX(-Math.PI / 2);
    geo.translate(0, h0 / 1000, 0);
    const mesh = new THREE.Mesh(geo, material);
    if (name) mesh.name = name;
    parent.add(mesh);
    return mesh;
  }

  // Build axis-aligned wall along X (fixed y0..y1) with door/window openings
  function addWallX(parent, xStart, xEnd, y0, y1, openings = []) {
    const sorted = [...openings].sort((a, b) => a.a - b.a);
    let cursor = xStart;
    for (const op of sorted) {
      if (op.a > cursor) {
        addBoxMM(parent, cursor, op.a, y0, y1, 0, H, matWall);
      }
      if (op.type === "door") {
        addBoxMM(parent, op.a, op.b, y0, y1, DOOR_H, H, matWall);
      } else if (op.type === "window") {
        addBoxMM(parent, op.a, op.b, y0, y1, 0, WIN_BOT, matWall);
        addBoxMM(parent, op.a, op.b, y0, y1, WIN_TOP, H, matWall);
        const yMid = (y0 + y1) / 2;
        addBoxMM(parent, op.a, op.b, yMid - 8, yMid + 8, WIN_BOT, WIN_TOP, matGlass, op.glassName);
      }
      cursor = op.b;
    }
    if (cursor < xEnd) {
      addBoxMM(parent, cursor, xEnd, y0, y1, 0, H, matWall);
    }
  }

  // Build axis-aligned wall along Y (fixed x0..x1) with door/window openings
  function addWallY(parent, yStart, yEnd, x0, x1, openings = []) {
    const sorted = [...openings].sort((a, b) => a.a - b.a);
    let cursor = yStart;
    for (const op of sorted) {
      if (op.a > cursor) {
        addBoxMM(parent, x0, x1, cursor, op.a, 0, H, matWall);
      }
      if (op.type === "door") {
        addBoxMM(parent, x0, x1, op.a, op.b, DOOR_H, H, matWall);
      } else if (op.type === "window") {
        addBoxMM(parent, x0, x1, op.a, op.b, 0, WIN_BOT, matWall);
        addBoxMM(parent, x0, x1, op.a, op.b, WIN_TOP, H, matWall);
        const xMid = (x0 + x1) / 2;
        addBoxMM(parent, xMid - 8, xMid + 8, op.a, op.b, WIN_BOT, WIN_TOP, matGlass, op.glassName);
      }
      cursor = op.b;
    }
    if (cursor < yEnd) {
      addBoxMM(parent, x0, x1, cursor, yEnd, 0, H, matWall);
    }
  }

  // ---- 1. Floors (top surface at y = 0, exact L-shaped footprint) ----
  const floorGroup = new THREE.Group();
  floorGroup.name = "floors";
  addExtrudedPlanMM(
    floorGroup,
    [
      [0, 0],
      [X_BATH, 0],
      [X_BATH, Y_MID],
      [0, Y_MID],
    ],
    -FLOOR_T,
    0,
    matBathFloor
  );
  addExtrudedPlanMM(
    floorGroup,
    [
      [X_BATH, 0],
      [X_KITCHEN, 0],
      [X_KITCHEN, Y_MID],
      [X_BATH, Y_MID],
    ],
    -FLOOR_T,
    0,
    matEntryFloor
  );
  addExtrudedPlanMM(
    floorGroup,
    [
      [X_KITCHEN, 0],
      [W, 0],
      [W, Y_MID],
      [X_KITCHEN, Y_MID],
    ],
    -FLOOR_T,
    0,
    matKitchenFloor
  );
  addExtrudedPlanMM(
    floorGroup,
    [
      [0, Y_MID],
      [W, Y_MID],
      [W, D],
      [X_NOTCH, D],
      [X_NOTCH, Y_NOTCH],
      [0, Y_NOTCH],
    ],
    -FLOOR_T,
    0,
    matWoodFloor
  );
  scene.add(floorGroup);

  // ---- 2. Exterior & Interior Walls ----
  const wallGroup = new THREE.Group();
  wallGroup.name = "walls";

  // South exterior wall (y = 0..200)
  addWallX(wallGroup, 0, W, 0, 200, [{ type: "door", a: 5000, b: 6000 }]);

  // North exterior wall of living room & study (y = 8600..8800)
  addWallX(wallGroup, X_NOTCH, W, D - 200, D, [
    { type: "window", a: 5200, b: 7200, glassName: "glass_living_north" },
  ]);

  // East exterior wall (x = 11200..11400)
  addWallY(wallGroup, 200, D - 200, W - 200, W, [
    { type: "window", a: 950, b: 2050, glassName: "glass_kitchen_east" },
    { type: "window", a: 5200, b: 6500, glassName: "glass_study_east" },
  ]);

  // West exterior wall of bathroom & bedroom (x = 0..200)
  addWallY(wallGroup, 200, Y_NOTCH, 0, 200, [
    { type: "window", a: 3900, b: 5300, glassName: "glass_bedroom_west" },
  ]);

  // North exterior wall of bedroom (y = 6200..6400)
  addWallX(wallGroup, 200, X_NOTCH, Y_NOTCH_IN, Y_NOTCH, [
    { type: "window", a: 1400, b: 2600, glassName: "glass_bedroom_north" },
  ]);

  // West exterior wall of living room (notch vertical, x = 4200..4400)
  addWallY(wallGroup, Y_NOTCH_IN, D - 200, X_NOTCH, X_NOTCH_IN, []);

  // Main horizontal interior wall (y = 2940..3060)
  addWallX(wallGroup, 200, W - 200, Y_MID - 60, Y_MID + 60, [
    { type: "door", a: 5400, b: 6500 },
    { type: "door", a: 9400, b: 10200 },
  ]);

  // Bathroom / Entryway interior wall (x = 3240..3360)
  addWallY(wallGroup, 200, Y_MID - 60, X_BATH - 60, X_BATH + 60, [
    { type: "door", a: 1200, b: 2000 },
  ]);

  // Entryway / Kitchen interior wall (x = 7540..7660)
  addWallY(wallGroup, 200, Y_MID - 60, X_KITCHEN - 60, X_KITCHEN + 60, [
    { type: "door", a: 1500, b: 2400 },
  ]);

  // Bedroom / Living room interior wall (x = 4240..4360)
  addWallY(wallGroup, Y_MID + 60, Y_NOTCH_IN, X_BED - 60, X_BED + 60, [
    { type: "door", a: 4100, b: 5000 },
  ]);

  // Slanted interior wall between living room & study (120mm perpendicular thickness)
  {
    const sdx = SLANT_X1 - SLANT_X0;
    const sdy = SLANT_Y1 - SLANT_Y0;
    const slen = Math.hypot(sdx, sdy);
    const halfX = (60 * slen) / sdy; // horizontal half-width for 60mm perpendicular offset
    const yBot = Y_MID + 60;
    const yTop = D - 200;
    const xBot = SLANT_X0 + ((yBot - SLANT_Y0) * sdx) / sdy;
    const xTop = SLANT_X0 + ((yTop - SLANT_Y0) * sdx) / sdy;
    addExtrudedPlanMM(
      wallGroup,
      [
        [xBot - halfX, yBot],
        [xBot + halfX, yBot],
        [xTop + halfX, yTop],
        [xTop - halfX, yTop],
      ],
      0,
      H,
      matWall
    );
  }

  scene.add(wallGroup);

  // ---- 3. Furniture Helper (strictly bounded within [x0, x1] x [y0, y1]) ----
  function createFurniture(name, x0, x1, y0, y1) {
    const w = x1 - x0;
    const d = y1 - y0;
    const group = new THREE.Group();
    group.name = name;
    group.position.set((x0 + x1) / 2000, 0, -(y0 + y1) / 2000);
    scene.add(group);

    function box(dx0, dx1, dy0, dy1, h0, h1, material) {
      const bw = (dx1 - dx0) / 1000;
      const bh = (h1 - h0) / 1000;
      const bd = (dy1 - dy0) / 1000;
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, bd), material);
      mesh.position.set(
        (dx0 + dx1 - w) / 2000,
        (h0 + h1) / 2000,
        (d - (dy0 + dy1)) / 2000
      );
      group.add(mesh);
      return mesh;
    }

    function cyl(dx, dy, h0, h1, radius, material, rotX = 0, rotZ = 0) {
      const len = (h1 - h0) / 1000;
      const mesh = new THREE.Mesh(new THREE.CylinderGeometry(radius / 1000, radius / 1000, len, 24), material);
      mesh.rotation.set(rotX, 0, rotZ);
      mesh.position.set((dx - w / 2) / 1000, (h0 + h1) / 2000, (d / 2 - dy) / 1000);
      group.add(mesh);
      return mesh;
    }

    return { group, box, cyl, w, d };
  }

  // 1) item_bath (욕조): x 200..1800, y 200..950 (1600 x 750)
  {
    const f = createFurniture("item_bath", 200, 1800, 200, 950);
    const rim = 90;
    const ht = 550;
    // Bottom base
    f.box(0, f.w, 0, f.d, 0, 120, matWhitePorcelain);
    // Basin floor
    f.box(rim, f.w - rim, rim, f.d - rim, 120, 135, matBathInner);
    // Four surrounding walls
    f.box(0, f.w, 0, rim, 120, ht, matWhitePorcelain); // south wall
    f.box(0, f.w, f.d - rim, f.d, 120, ht, matWhitePorcelain); // north wall
    f.box(0, rim, rim, f.d - rim, 120, ht, matWhitePorcelain); // west wall
    f.box(f.w - rim, f.w, rim, f.d - rim, 120, ht, matWhitePorcelain); // east wall
    // Faucet & drain inside footprint
    f.box(25, 75, f.d / 2 - 40, f.d / 2 + 40, ht, ht + 70, matChrome);
    f.box(75, 190, f.d / 2 - 18, f.d / 2 + 18, ht + 35, ht + 60, matChrome);
    f.cyl(260, f.d / 2, 135, 142, 26, matChrome);
  }

  // 2) item_washer (세탁기): x 2590..3240, y 2240..2940 (650 x 700)
  {
    const f = createFurniture("item_washer", 2590, 3240, 2240, 2940);
    f.box(0, f.w, 20, f.d, 0, 850, matAppliance);
    // Front fascia flush at dy = 0..20 (faces South)
    f.box(0, f.w, 0, 20, 0, 680, matAppliance);
    f.box(0, f.w, 0, 20, 680, 850, matCabinet);
    // Circular front-load door (axis along Z)
    const door = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.21, 0.02, 28), matChrome);
    door.rotation.x = Math.PI / 2;
    door.position.set(0, 0.42, (f.d / 2 - 10) / 1000);
    f.group.add(door);
    const glassDoor = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.022, 28), matDarkGlass);
    glassDoor.rotation.x = Math.PI / 2;
    glassDoor.position.set(0, 0.42, (f.d / 2 - 11) / 1000);
    f.group.add(glassDoor);
    // Control dial & detergent drawer
    f.box(40, 210, 0, 14, 720, 820, matWhitePorcelain);
    const dial = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.018, 20), matDarkMetal);
    dial.rotation.x = Math.PI / 2;
    dial.position.set(0.02, 0.77, (f.d / 2 - 9) / 1000);
    f.group.add(dial);
  }

  // 3) item_shoes (신발장): x 3360..4600, y 2540..2940 (1240 x 400)
  {
    const f = createFurniture("item_shoes", 3360, 4600, 2540, 2940);
    // Recessed plinth
    f.box(20, f.w - 20, 40, f.d, 0, 80, matWalnut);
    // Main cabinet body
    f.box(0, f.w, 20, f.d, 80, 1020, matCabinet);
    // Three door fronts facing South (dy = 0..20)
    const doorW = (f.w - 16) / 3;
    for (let i = 0; i < 3; i++) {
      const sx = 4 + i * (doorW + 4);
      f.box(sx, sx + doorW, 0, 20, 86, 1014, matWhitePorcelain);
    }
    // Wood top board
    f.box(0, f.w, 0, f.d, 1020, 1060, matOak);
  }

  // 4) item_counter (조리대): x 8400..11200, y 200..800 (2800 x 600)
  {
    const f = createFurniture("item_counter", 8400, 11200, 200, 800);
    // Recessed kickplate
    f.box(0, f.w, 0, f.d - 50, 0, 90, matDarkMetal);
    // Lower cabinets
    f.box(0, f.w, 0, f.d - 20, 90, 820, matCabinet);
    // Cabinet doors facing North (dy = d-20..d)
    const count = 4;
    const dw = (f.w - (count + 1) * 6) / count;
    for (let i = 0; i < count; i++) {
      const sx = 6 + i * (dw + 6);
      f.box(sx, sx + dw, f.d - 20, f.d, 96, 814, matWhitePorcelain);
    }
    // Countertop
    f.box(0, f.w, 0, f.d, 820, 860, matCounterTop);
    // Sink basin (left side)
    f.box(320, 1020, 80, 520, 855, 866, matStainless);
    f.box(360, 980, 120, 480, 858, 868, matDarkMetal);
    // Faucet
    f.cyl(670, 65, 860, 1080, 16, matChrome);
    f.box(656, 684, 65, 210, 1055, 1080, matChrome);
    // Induction cooktop (right side)
    f.box(1700, 2400, 70, 530, 860, 872, matDarkGlass);
    f.cyl(1880, 210, 872, 876, 85, matDarkMetal);
    f.cyl(2220, 210, 872, 876, 70, matDarkMetal);
    f.cyl(1880, 395, 872, 876, 70, matDarkMetal);
    f.cyl(2220, 395, 872, 876, 95, matDarkMetal);
  }

  // 5) item_fridge (냉장고): x 10400..11200, y 2190..2940 (800 x 750)
  {
    const f = createFurniture("item_fridge", 10400, 11200, 2190, 2940);
    // Main chassis
    f.box(0, f.w, 40, f.d, 0, 1850, matStainless);
    // Bottom freezer drawer (faces South, dy = 0..38)
    f.box(6, f.w - 6, 0, 38, 12, 620, matAppliance);
    // Upper French doors
    f.box(6, f.w / 2 - 4, 0, 38, 632, 1842, matAppliance);
    f.box(f.w / 2 + 4, f.w - 6, 0, 38, 632, 1842, matAppliance);
    // Recessed vertical handles (within dy = 0..38)
    f.box(f.w / 2 - 28, f.w / 2 - 12, 0, 12, 740, 1180, matDarkMetal);
    f.box(f.w / 2 + 12, f.w / 2 + 28, 0, 12, 740, 1180, matDarkMetal);
  }

  // 6) item_table (식탁): x 6000..7600, y 5000..5900 (1600 x 900)
  {
    const f = createFurniture("item_table", 6000, 7600, 5000, 5900);
    // Tabletop
    f.box(0, f.w, 0, f.d, 710, 750, matWalnut);
    // Apron frame
    f.box(70, f.w - 70, 70, f.d - 70, 650, 710, matWalnut);
    // Four sturdy legs strictly inside corners
    const leg = 60;
    const ins = 50;
    f.box(ins, ins + leg, ins, ins + leg, 0, 710, matWalnut);
    f.box(f.w - ins - leg, f.w - ins, ins, ins + leg, 0, 710, matWalnut);
    f.box(ins, ins + leg, f.d - ins - leg, f.d - ins, 0, 710, matWalnut);
    f.box(f.w - ins - leg, f.w - ins, f.d - ins - leg, f.d - ins, 0, 710, matWalnut);
  }

  // 7) item_sofa (소파): x 4400..5250, y 6550..8400 (850 x 1850, back against West wall)
  {
    const f = createFurniture("item_sofa", 4400, 5250, 6550, 8400);
    // Short wooden feet
    const foot = 60;
    f.box(40, 40 + foot, 40, 40 + foot, 0, 110, matWalnut);
    f.box(f.w - 40 - foot, f.w - 40, 40, 40 + foot, 0, 110, matWalnut);
    f.box(40, 40 + foot, f.d - 40 - foot, f.d - 40, 0, 110, matWalnut);
    f.box(f.w - 40 - foot, f.w - 40, f.d - 40 - foot, f.d - 40, 0, 110, matWalnut);
    // Base frame
    f.box(0, f.w, 0, f.d, 110, 260, matSofa);
    // Backrest (West side, dx = 0..190)
    f.box(0, 190, 0, f.d, 260, 820, matSofa);
    // South & North armrests
    f.box(0, f.w, 0, 160, 260, 600, matSofa);
    f.box(0, f.w, f.d - 160, f.d, 260, 600, matSofa);
    // 3 seat cushions & 3 back cushions
    const innerY = f.d - 320;
    const cLen = (innerY - 24) / 3;
    for (let i = 0; i < 3; i++) {
      const sy = 166 + i * (cLen + 6);
      f.box(195, f.w - 10, sy, sy + cLen, 260, 440, matSofaCushion);
      f.box(195, 340, sy, sy + cLen, 440, 780, matSofaCushion);
    }
  }

  // 8) item_bed (침대): x 200..2200, y 4300..5800 (2000 x 1500, head against West wall)
  {
    const f = createFurniture("item_bed", 200, 2200, 4300, 5800);
    // Wooden legs & platform frame
    f.box(40, 110, 40, 110, 0, 120, matOak);
    f.box(f.w - 110, f.w - 40, 40, 110, 0, 120, matOak);
    f.box(40, 110, f.d - 110, f.d - 40, 0, 120, matOak);
    f.box(f.w - 110, f.w - 40, f.d - 110, f.d - 40, 0, 120, matOak);
    f.box(0, f.w, 0, f.d, 120, 290, matOak);
    // Headboard (West wall)
    f.box(0, 90, 0, f.d, 290, 980, matOak);
    // Mattress
    f.box(95, f.w - 20, 20, f.d - 20, 290, 510, matMattress);
    // Duvet covering lower two-thirds
    f.box(720, f.w - 10, 12, f.d - 12, 510, 560, matBlanket);
    // Two pillows
    f.box(140, 540, 110, f.d / 2 - 40, 510, 625, matPillow);
    f.box(140, 540, f.d / 2 + 40, f.d - 110, 510, 625, matPillow);
  }

  // 9) item_wardrobe (옷장): x 1800..3600, y 3060..3660 (1800 x 600, faces North)
  {
    const f = createFurniture("item_wardrobe", 1800, 3600, 3060, 3660);
    // Base kickplate
    f.box(0, f.w, 0, f.d - 30, 0, 70, matOak);
    // Main wardrobe carcass
    f.box(0, f.w, 0, f.d - 22, 70, 2100, matWardrobe);
    // 4 tall doors facing North (dy = d-22..d)
    const nDoors = 4;
    const dw = (f.w - (nDoors + 1) * 5) / nDoors;
    for (let i = 0; i < nDoors; i++) {
      const sx = 5 + i * (dw + 5);
      f.box(sx, sx + dw, f.d - 22, f.d, 74, 2094, matCabinet);
      // Slim vertical handle inset on inner edge
      const hx = i % 2 === 0 ? sx + dw - 28 : sx + 14;
      f.box(hx, hx + 14, f.d - 6, f.d, 920, 1220, matWalnut);
    }
  }

  // 10) item_desk (책상): x 10450..11200, y 5100..6700 (750 x 1600, East wall)
  {
    const f = createFurniture("item_desk", 10450, 11200, 5100, 6700);
    // Desktop
    f.box(0, f.w, 0, f.d, 710, 750, matOak);
    // Drawer pedestal at South end (dy = 20..440)
    f.box(20, f.w - 20, 20, 440, 0, 710, matCabinet);
    // 3 drawer fronts facing West (dx = 0..20)
    for (let i = 0; i < 3; i++) {
      const h0 = 30 + i * 222;
      f.box(0, 20, 26, 434, h0, h0 + 210, matWhitePorcelain);
      f.box(0, 8, 180, 280, h0 + 98, h0 + 114, matDarkMetal);
    }
    // Metal leg frame at North end (dy = d-80..d-30)
    f.box(30, 80, f.d - 80, f.d - 30, 0, 710, matDarkMetal);
    f.box(f.w - 80, f.w - 30, f.d - 80, f.d - 30, 0, 710, matDarkMetal);
    f.box(30, f.w - 30, f.d - 75, f.d - 35, 0, 40, matDarkMetal);
    f.box(30, f.w - 30, f.d - 75, f.d - 35, 670, 710, matDarkMetal);
    // Modesty back bar near East edge
    f.box(f.w - 60, f.w - 30, 440, f.d - 80, 650, 710, matDarkMetal);
  }

  // 11) item_shelf (책장): x 9450..10900, y 8200..8600 (1450 x 400, faces South)
  {
    const f = createFurniture("item_shelf", 9450, 10900, 8200, 8600);
    const t = 28;
    const shH = 1850;
    // Back panel (North side)
    f.box(0, f.w, f.d - 20, f.d, 0, shH, matOak);
    // Left, right, center vertical panels
    f.box(0, t, 0, f.d - 20, 0, shH, matOak);
    f.box(f.w - t, f.w, 0, f.d - 20, 0, shH, matOak);
    f.box(f.w / 2 - t / 2, f.w / 2 + t / 2, 0, f.d - 20, 0, shH, matOak);
    // 6 horizontal boards (bottom, 4 shelves, top)
    const levels = [0, 360, 720, 1080, 1440, shH - t];
    for (const ly of levels) {
      f.box(t, f.w - t, 0, f.d - 20, ly, ly + t, matOak);
    }
    // Decorative book blocks strictly inside shelves
    const bays = [
      [t + 20, f.w / 2 - t / 2 - 20],
      [f.w / 2 + t / 2 + 20, f.w - t - 20],
    ];
    let colorIdx = 0;
    for (let s = 0; s < 5; s++) {
      const baseH = levels[s] + t;
      for (let b = 0; b < 2; b++) {
        let bx = bays[b][0] + ((s + b) % 2) * 30;
        const bxMax = bays[b][1] - 40;
        while (bx + 90 < bxMax) {
          const bw = 40 + ((colorIdx * 17) % 45);
          const bh = 210 + ((colorIdx * 29) % 85);
          f.box(bx, bx + bw, 70, f.d - 35, baseH, baseH + bh, matBookColors[colorIdx % matBookColors.length]);
          bx += bw + 10 + ((colorIdx * 13) % 25);
          colorIdx++;
        }
      }
    }
  }

  // ---- 4. Lighting (Lights only, no fixture meshes) ----
  const hemi = new THREE.HemisphereLight(0xf6f9ff, 0xd8cfc2, 0.95);
  hemi.position.set(5.7, 10, -4.4);
  scene.add(hemi);

  const keyLight = new THREE.DirectionalLight(0xfff6e8, 1.05);
  keyLight.position.set(16, 22, 12);
  keyLight.target.position.set(5.7, 0, -4.4);
  scene.add(keyLight);
  scene.add(keyLight.target);

  const fillLight = new THREE.DirectionalLight(0xdce8ff, 0.42);
  fillLight.position.set(-10, 15, -16);
  fillLight.target.position.set(5.7, 0, -4.4);
  scene.add(fillLight);
  scene.add(fillLight.target);

  const ambient = new THREE.AmbientLight(0xffffff, 0.22);
  scene.add(ambient);

  return scene;
}
