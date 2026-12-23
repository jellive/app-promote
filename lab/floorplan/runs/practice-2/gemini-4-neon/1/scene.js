export function createScene(THREE) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0xeae7e1);

  const MM = 0.001;
  const WALL_H = 2500;
  const DOOR_H = 2100;
  const WIN_SILL = 900;
  const WIN_HEAD = 2100;
  const EXT_T = 220;
  const INT_T = 130;
  const INT_HALF = INT_T / 2;

  // --- Procedural floor texture (with headless fallback) ---
  function createWoodFloorTexture() {
    if (typeof document === "undefined") return null;
    const canvas = document.createElement("canvas");
    canvas.width = 512;
    canvas.height = 512;
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;

    ctx.fillStyle = "#c8a982";
    ctx.fillRect(0, 0, 512, 512);

    const rows = 8;
    const rowH = 512 / rows;
    const tones = ["#caa982", "#c3a179", "#d0b18a", "#be9b72", "#c7a67e", "#cfb088"];

    for (let r = 0; r < rows; r++) {
      const y = r * rowH;
      const offset = (r % 3) * 170;
      const cols = 2;
      const colW = 512 / cols;
      for (let c = -1; c <= cols; c++) {
        const x = c * colW + offset;
        const tone = tones[(r * 5 + c + 6) % tones.length];
        ctx.fillStyle = tone;
        ctx.fillRect(x, y, colW, rowH);

        // Subtle grain lines
        ctx.strokeStyle = "rgba(110, 75, 42, 0.12)";
        ctx.lineWidth = 1;
        for (let g = 4; g < rowH; g += 8) {
          ctx.beginPath();
          ctx.moveTo(x, y + g);
          ctx.lineTo(x + colW, y + g + ((r + g) % 3) - 1);
          ctx.stroke();
        }

        // Plank vertical seam
        ctx.strokeStyle = "rgba(95, 68, 42, 0.35)";
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x, y + rowH);
        ctx.stroke();
      }
      // Plank horizontal seam
      ctx.strokeStyle = "rgba(95, 68, 42, 0.35)";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(512, y);
      ctx.stroke();
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(0.5, 0.5);
    if (THREE.SRGBColorSpace) tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  // --- Materials ---
  const floorTex = createWoodFloorTexture();
  const matFloor = new THREE.MeshStandardMaterial({
    color: floorTex ? 0xffffff : 0xc8a982,
    map: floorTex || null,
    roughness: 0.72,
    metalness: 0.04,
  });

  const matExtWall = new THREE.MeshStandardMaterial({
    color: 0xe3dfd6,
    roughness: 0.88,
    metalness: 0.0,
  });

  const matIntWall = new THREE.MeshStandardMaterial({
    color: 0xf4f2ed,
    roughness: 0.85,
    metalness: 0.0,
  });

  const matGlass = new THREE.MeshPhysicalMaterial({
    color: 0xaad4f5,
    transparent: true,
    opacity: 0.28,
    roughness: 0.08,
    metalness: 0.05,
    depthWrite: false,
  });

  const matOak = new THREE.MeshStandardMaterial({ color: 0xc59a6c, roughness: 0.65 });
  const matWalnut = new THREE.MeshStandardMaterial({ color: 0x765338, roughness: 0.62 });
  const matWoodLight = new THREE.MeshStandardMaterial({ color: 0xd9be98, roughness: 0.68 });
  const matWhiteCab = new THREE.MeshStandardMaterial({ color: 0xeeece7, roughness: 0.55 });
  const matCream = new THREE.MeshStandardMaterial({ color: 0xe9e3d8, roughness: 0.85 });
  const matSofa = new THREE.MeshStandardMaterial({ color: 0x6c7f7d, roughness: 0.9 });
  const matSofaCushion = new THREE.MeshStandardMaterial({ color: 0x798d8b, roughness: 0.92 });
  const matBlanket1 = new THREE.MeshStandardMaterial({ color: 0xa66953, roughness: 0.9 });
  const matBlanket2 = new THREE.MeshStandardMaterial({ color: 0x52697d, roughness: 0.9 });
  const matSteel = new THREE.MeshStandardMaterial({ color: 0xc7ccd1, roughness: 0.32, metalness: 0.65 });
  const matDarkMetal = new THREE.MeshStandardMaterial({ color: 0x2e3236, roughness: 0.45, metalness: 0.45 });
  const matScreen = new THREE.MeshStandardMaterial({ color: 0x16191d, roughness: 0.2, metalness: 0.2 });
  const matCounterTop = new THREE.MeshStandardMaterial({ color: 0xdcd9d2, roughness: 0.35, metalness: 0.05 });

  // --- Geometry helpers (plan mm -> Three.js meters: x, h, -y) ---
  function addPlanBox(parent, x0, x1, y0, y1, h0, h1, material, name) {
    const w = (x1 - x0) * MM;
    const d = (y1 - y0) * MM;
    const h = (h1 - h0) * MM;
    const geo = new THREE.BoxGeometry(w, h, d);
    const mesh = new THREE.Mesh(geo, material);
    mesh.position.set(
      (x0 + x1) * 0.5 * MM,
      (h0 + h1) * 0.5 * MM,
      -(y0 + y1) * 0.5 * MM
    );
    if (name) mesh.name = name;
    parent.add(mesh);
    return mesh;
  }

  function addPlanPolygon(parent, ptsMm, h0, h1, material, name) {
    const shape = new THREE.Shape();
    ptsMm.forEach(([x, y], i) => {
      if (i === 0) shape.moveTo(x * MM, y * MM);
      else shape.lineTo(x * MM, y * MM);
    });
    shape.closePath();

    const geo = new THREE.ExtrudeGeometry(shape, {
      depth: (h1 - h0) * MM,
      bevelEnabled: false,
    });
    // Map shape (x, y, z_extrude) -> Three.js (x, h0 + z_extrude, -y)
    geo.rotateX(-Math.PI / 2);
    geo.translate(0, h0 * MM, 0);

    const mesh = new THREE.Mesh(geo, material);
    if (name) mesh.name = name;
    parent.add(mesh);
    return mesh;
  }

  // Build an axis-aligned wall along X (constant y0..y1) with door/window openings
  // openings: [{ from, to, type: 'door'|'window', glassName? }]
  function addWallX(parent, xStart, xEnd, y0, y1, openings, mat) {
    const sorted = [...openings].sort((a, b) => a.from - b.from);
    let cursor = xStart;
    for (const op of sorted) {
      if (op.from > cursor) {
        addPlanBox(parent, cursor, op.from, y0, y1, 0, WALL_H, mat);
      }
      if (op.type === "door") {
        addPlanBox(parent, op.from, op.to, y0, y1, DOOR_H, WALL_H, mat);
      } else if (op.type === "window") {
        addPlanBox(parent, op.from, op.to, y0, y1, 0, WIN_SILL, mat);
        addPlanBox(parent, op.from, op.to, y0, y1, WIN_HEAD, WALL_H, mat);
        if (op.glassName) {
          const ym = (y0 + y1) * 0.5;
          addPlanBox(parent, op.from, op.to, ym - 10, ym + 10, WIN_SILL, WIN_HEAD, matGlass, op.glassName);
        }
      }
      cursor = op.to;
    }
    if (cursor < xEnd) {
      addPlanBox(parent, cursor, xEnd, y0, y1, 0, WALL_H, mat);
    }
  }

  // Build an axis-aligned wall along Y (constant x0..x1) with door/window openings
  function addWallY(parent, yStart, yEnd, x0, x1, openings, mat) {
    const sorted = [...openings].sort((a, b) => a.from - b.from);
    let cursor = yStart;
    for (const op of sorted) {
      if (op.from > cursor) {
        addPlanBox(parent, x0, x1, cursor, op.from, 0, WALL_H, mat);
      }
      if (op.type === "door") {
        addPlanBox(parent, x0, x1, op.from, op.to, DOOR_H, WALL_H, mat);
      } else if (op.type === "window") {
        addPlanBox(parent, x0, x1, op.from, op.to, 0, WIN_SILL, mat);
        addPlanBox(parent, x0, x1, op.from, op.to, WIN_HEAD, WALL_H, mat);
        if (op.glassName) {
          const xm = (x0 + x1) * 0.5;
          addPlanBox(parent, xm - 10, xm + 10, op.from, op.to, WIN_SILL, WIN_HEAD, matGlass, op.glassName);
        }
      }
      cursor = op.to;
    }
    if (cursor < yEnd) {
      addPlanBox(parent, x0, x1, cursor, yEnd, 0, WALL_H, mat);
    }
  }

  // --- 1. Floor (top surface at y = 0, exact house outer footprint) ---
  const floorFootprint = [
    [0, 0],
    [12800, 0],
    [12800, 6100],
    [9700, 6100],
    [9700, 9600],
    [3400, 9600],
    [3400, 8200],
    [0, 8200],
  ];
  addPlanPolygon(scene, floorFootprint, -150, 0, matFloor, "floor");

  // --- 2. Exterior Walls (thickness 220 mm, outer faces match plan dimensions) ---
  const wallsGroup = new THREE.Group();
  wallsGroup.name = "walls";
  scene.add(wallsGroup);

  // Bottom exterior wall: x 0..12800, y 0..220 (front entrance door 5500..6500)
  addWallX(wallsGroup, 0, 12800, 0, EXT_T, [
    { from: 5500, to: 6500, type: "door" },
  ], matExtWall);

  // Right exterior wall: x 12580..12800, y 220..6100 (kitchen window 1200..2500)
  addWallY(wallsGroup, EXT_T, 6100, 12800 - EXT_T, 12800, [
    { from: 1200, to: 2500, type: "window", glassName: "glass_kitchen" },
  ], matExtWall);

  // Upper-right horizontal exterior wall: x 9480..12580, y 5880..6100 (study window 11200..12200)
  addWallX(wallsGroup, 9700 - EXT_T, 12800 - EXT_T, 6100 - EXT_T, 6100, [
    { from: 11200, to: 12200, type: "window", glassName: "glass_study" },
  ], matExtWall);

  // Upper-right vertical exterior wall: x 9480..9700, y 6100..9600
  addWallY(wallsGroup, 6100, 9600, 9700 - EXT_T, 9700, [], matExtWall);

  // Top exterior wall: x 3400..9480, y 9380..9600 (living room window 6600..8900)
  addWallX(wallsGroup, 3400, 9700 - EXT_T, 9600 - EXT_T, 9600, [
    { from: 6600, to: 8900, type: "window", glassName: "glass_living" },
  ], matExtWall);

  // Upper-left vertical exterior wall (alcove): x 3400..3620, y 7980..9380
  addWallY(wallsGroup, 8200 - EXT_T, 9600 - EXT_T, 3400, 3400 + EXT_T, [], matExtWall);

  // Upper-left horizontal exterior wall (bedroom top): x 220..3400, y 7980..8200
  addWallX(wallsGroup, EXT_T, 3400, 8200 - EXT_T, 8200, [], matExtWall);

  // Left exterior wall: x 0..220, y 220..8200 (small room window 1300..2600, bedroom window 6500..7600)
  addWallY(wallsGroup, EXT_T, 8200, 0, EXT_T, [
    { from: 1300, to: 2600, type: "window", glassName: "glass_smallroom" },
    { from: 6500, to: 7600, type: "window", glassName: "glass_bedroom" },
  ], matExtWall);

  // --- 3. Interior Walls (thickness 130 mm, centerlines match plan dimensions) ---

  // Main horizontal interior wall: centerline y = 3700 (3635..3765), x 220..12580
  // Doors: 현관-거실 (5700..6800), 부엌-복도 (9150..10050)
  addWallX(wallsGroup, EXT_T, 12800 - EXT_T, 3700 - INT_HALF, 3700 + INT_HALF, [
    { from: 5700, to: 6800, type: "door" },
    { from: 9150, to: 10050, type: "door" },
  ], matIntWall);

  // Lower-left vertical interior wall: centerline x = 3900 (3835..3965), y 220..3635
  // Door: 작은방 (1460..2260)
  addWallY(wallsGroup, EXT_T, 3700 - INT_HALF, 3900 - INT_HALF, 3900 + INT_HALF, [
    { from: 1460, to: 2260, type: "door" },
  ], matIntWall);

  // Upper-middle vertical interior wall: centerline x = 4900 (4835..4965), y 3765..9380
  // Doors: 작업실 (4300..5100), 침실 (7300..8200)
  addWallY(wallsGroup, 3700 + INT_HALF, 9600 - EXT_T, 4900 - INT_HALF, 4900 + INT_HALF, [
    { from: 4300, to: 5100, type: "door" },
    { from: 7300, to: 8200, type: "door" },
  ], matIntWall);

  // Upper-right vertical interior wall (study): centerline x = 10600 (10535..10665), y 3765..5880
  // Door: 서재 (4600..5450)
  addWallY(wallsGroup, 3700 + INT_HALF, 6100 - EXT_T, 10600 - INT_HALF, 10600 + INT_HALF, [
    { from: 4600, to: 5450, type: "door" },
  ], matIntWall);

  // Slanted interior wall 1 (작업실 / 침실):
  // Centerline from (110, 5200) to (4900, 6400), clipped flush to x = 220 and x = 4835
  {
    const xA = 110, yA = 5200;
    const xB = 4900, yB = 6400;
    const dx = xB - xA;
    const dy = yB - yA;
    const len = Math.hypot(dx, dy);
    const halfDy = (INT_HALF * len) / dx;
    const yAt = (x) => yA + ((x - xA) * dy) / dx;
    const xLeft = EXT_T;
    const xRight = 4900 - INT_HALF;
    addPlanPolygon(wallsGroup, [
      [xLeft, yAt(xLeft) - halfDy],
      [xRight, yAt(xRight) - halfDy],
      [xRight, yAt(xRight) + halfDy],
      [xLeft, yAt(xLeft) + halfDy],
    ], 0, WALL_H, matIntWall);
  }

  // Slanted interior wall 2 (현관 / 부엌):
  // Centerline from (7900, 110) to (8800, 3700), clipped flush to y = 220 and y = 3635
  {
    const xA = 7900, yA = 110;
    const xB = 8800, yB = 3700;
    const dx = xB - xA;
    const dy = yB - yA;
    const len = Math.hypot(dx, dy);
    const halfDx = (INT_HALF * len) / dy;
    const xAt = (y) => xA + ((y - yA) * dx) / dy;
    const yBot = EXT_T;
    const yTop = 3700 - INT_HALF;
    addPlanPolygon(wallsGroup, [
      [xAt(yBot) - halfDx, yBot],
      [xAt(yBot) + halfDx, yBot],
      [xAt(yTop) + halfDx, yTop],
      [xAt(yTop) - halfDx, yTop],
    ], 0, WALL_H, matIntWall);
  }

  // --- 4. Furniture Helper (exact footprint in meters, strictly within box) ---
  function createItem(name, x0mm, x1mm, y0mm, y1mm) {
    const g = new THREE.Group();
    g.name = name;
    g.position.set(
      (x0mm + x1mm) * 0.5 * MM,
      0,
      -(y0mm + y1mm) * 0.5 * MM
    );
    scene.add(g);
    const w = (x1mm - x0mm) * MM;
    const d = (y1mm - y0mm) * MM;

    // Add a box inside local bounds [-w/2, w/2], [0, H], [-d/2, d/2]
    // Note: local -z is +Y in plan (north/up), local +z is -Y in plan (south/down)
    function part(lx0, lx1, ly0, ly1, lz0, lz1, mat) {
      const pw = lx1 - lx0;
      const ph = ly1 - ly0;
      const pd = lz1 - lz0;
      const m = new THREE.Mesh(new THREE.BoxGeometry(pw, ph, pd), mat);
      m.position.set((lx0 + lx1) * 0.5, (ly0 + ly1) * 0.5, (lz0 + lz1) * 0.5);
      g.add(m);
      return m;
    }
    return { group: g, w, d, part };
  }

  // 1) 책상 -> item_desk: x [2100, 3600], y [220, 870] (1500x650), back at +z
  {
    const { w, d, part } = createItem("item_desk", 2100, 3600, 220, 870);
    const hw = w / 2, hd = d / 2;
    // Tabletop (full footprint)
    part(-hw, hw, 0.71, 0.75, -hd, hd, matOak);
    // Left side panel leg
    part(-hw, -hw + 0.045, 0, 0.71, -hd + 0.02, hd, matOak);
    // Right drawer pedestal
    part(hw - 0.42, hw, 0.04, 0.71, -hd + 0.02, hd, matWhiteCab);
    part(hw - 0.40, hw - 0.02, 0, 0.04, -hd + 0.04, hd - 0.02, matDarkMetal);
    // Drawer reveal grooves on front (-z)
    part(hw - 0.40, hw - 0.02, 0.25, 0.26, -hd + 0.015, -hd + 0.025, matDarkMetal);
    part(hw - 0.40, hw - 0.02, 0.48, 0.49, -hd + 0.015, -hd + 0.025, matDarkMetal);
    // Back modesty panel (+z)
    part(-hw + 0.045, hw - 0.42, 0.30, 0.71, hd - 0.03, hd, matOak);
  }

  // 2) 작은 침대 -> item_daybed: x [220, 2220], y [2685, 3635] (2000x950), walls at -x and -z
  {
    const { w, d, part } = createItem("item_daybed", 220, 2220, 2685, 3635);
    const hw = w / 2, hd = d / 2;
    // Legs at corners
    const leg = 0.06;
    part(-hw, -hw + leg, 0, 0.12, -hd, -hd + leg, matOak);
    part(hw - leg, hw, 0, 0.12, -hd, -hd + leg, matOak);
    part(-hw, -hw + leg, 0, 0.12, hd - leg, hd, matOak);
    part(hw - leg, hw, 0, 0.12, hd - leg, hd, matOak);
    // Base frame (full footprint)
    part(-hw, hw, 0.12, 0.28, -hd, hd, matOak);
    // Back rail along north wall (-z) & headboard along west wall (-x)
    part(-hw, hw, 0.28, 0.74, -hd, -hd + 0.06, matOak);
    part(-hw, -hw + 0.06, 0.28, 0.74, -hd + 0.06, hd, matOak);
    // Mattress
    part(-hw + 0.06, hw - 0.02, 0.28, 0.46, -hd + 0.06, hd - 0.02, matCream);
    // Blanket on right half
    part(0.05, hw - 0.01, 0.46, 0.49, -hd + 0.07, hd - 0.01, matBlanket2);
    // Pillow on left end
    part(-hw + 0.10, -hw + 0.50, 0.46, 0.58, -hd + 0.14, hd - 0.14, matWhiteCab);
  }

  // 3) 신발장 -> item_shoes: x [3965, 4965], y [220, 620] (1000x400), back at +z, front at -z
  {
    const { w, d, part } = createItem("item_shoes", 3965, 4965, 220, 620);
    const hw = w / 2, hd = d / 2;
    // Recessed plinth
    part(-hw + 0.02, hw - 0.02, 0, 0.06, -hd + 0.04, hd, matDarkMetal);
    // Main cabinet body
    part(-hw, hw, 0.06, 1.02, -hd + 0.02, hd, matWhiteCab);
    // Top oak cap (full footprint)
    part(-hw, hw, 1.02, 1.05, -hd, hd, matOak);
    // Two front door panels (-z)
    part(-hw + 0.005, -0.004, 0.065, 1.015, -hd, -hd + 0.02, matWhiteCab);
    part(0.004, hw - 0.005, 0.065, 1.015, -hd, -hd + 0.02, matWhiteCab);
    // Slim recessed handles (staying inside -hd)
    part(-0.04, -0.02, 0.72, 0.90, -hd, -hd + 0.01, matDarkMetal);
    part(0.02, 0.04, 0.72, 0.90, -hd, -hd + 0.01, matDarkMetal);
  }

  // 4) 조리대 -> item_counter: x [9700, 12580], y [220, 840] (2880x620), back at +z, front at -z
  {
    const { w, d, part } = createItem("item_counter", 9700, 12580, 220, 840);
    const hw = w / 2, hd = d / 2;
    // Plinth
    part(-hw, hw, 0, 0.08, -hd + 0.05, hd, matDarkMetal);
    // Lower cabinet body
    part(-hw, hw, 0.08, 0.82, -hd + 0.02, hd, matWhiteCab);
    // Cabinet door panels (-z)
    const doors = 4;
    const dw = w / doors;
    for (let i = 0; i < doors; i++) {
      const dx0 = -hw + i * dw + 0.005;
      const dx1 = -hw + (i + 1) * dw - 0.005;
      part(dx0, dx1, 0.09, 0.81, -hd, -hd + 0.02, matWhiteCab);
    }
    // Countertop (full footprint)
    part(-hw, hw, 0.82, 0.86, -hd, hd, matCounterTop);
    // Sink basin (left side)
    part(-hw + 0.30, -hw + 0.95, 0.855, 0.868, -hd + 0.08, hd - 0.10, matSteel);
    // Faucet (within counter bounds)
    part(-hw + 0.60, -hw + 0.64, 0.86, 1.08, hd - 0.09, hd - 0.05, matSteel);
    part(-hw + 0.60, -hw + 0.64, 1.05, 1.08, hd - 0.20, hd - 0.05, matSteel);
    // Induction cooktop (right side)
    part(hw - 0.92, hw - 0.30, 0.86, 0.87, -hd + 0.09, hd - 0.09, matScreen);
  }

  // 5) 냉장고 -> item_fridge: x [11780, 12580], y [2785, 3635] (800x850), back at -z, front at +z
  {
    const { w, d, part } = createItem("item_fridge", 11780, 12580, 2785, 3635);
    const hw = w / 2, hd = d / 2;
    // Main body
    part(-hw, hw, 0.02, 1.85, -hd, hd - 0.06, matSteel);
    // Feet
    part(-hw + 0.04, hw - 0.04, 0, 0.02, -hd + 0.04, hd - 0.08, matDarkMetal);
    // Upper double fridge doors (+z)
    part(-hw, -0.005, 0.74, 1.845, hd - 0.055, hd, matSteel);
    part(0.005, hw, 0.74, 1.845, hd - 0.055, hd, matSteel);
    // Lower freezer drawer (+z)
    part(-hw, hw, 0.03, 0.72, hd - 0.055, hd, matSteel);
    // Recessed dark handle strips
    part(-0.025, -0.006, 0.85, 1.35, hd - 0.015, hd, matDarkMetal);
    part(0.006, 0.025, 0.85, 1.35, hd - 0.015, hd, matDarkMetal);
  }

  // 6) 식탁 -> item_table: x [9500, 11000], y [1500, 2400] (1500x900)
  {
    const { w, d, part } = createItem("item_table", 9500, 11000, 1500, 2400);
    const hw = w / 2, hd = d / 2;
    // Tabletop (full footprint)
    part(-hw, hw, 0.71, 0.75, -hd, hd, matOak);
    // Apron
    part(-hw + 0.08, hw - 0.08, 0.64, 0.71, -hd + 0.08, hd - 0.08, matWalnut);
    // Four sturdy legs
    const leg = 0.065;
    const inset = 0.06;
    part(-hw + inset, -hw + inset + leg, 0, 0.71, -hd + inset, -hd + inset + leg, matWalnut);
    part(hw - inset - leg, hw - inset, 0, 0.71, -hd + inset, -hd + inset + leg, matWalnut);
    part(-hw + inset, -hw + inset + leg, 0, 0.71, hd - inset - leg, hd - inset, matWalnut);
    part(hw - inset - leg, hw - inset, 0, 0.71, hd - inset - leg, hd - inset, matWalnut);
  }

  // 7) 소파 -> item_sofa: x [5600, 8000], y [5900, 6850] (2400x950), faces TV (-z), backrest at +z
  {
    const { w, d, part } = createItem("item_sofa", 5600, 8000, 5900, 6850);
    const hw = w / 2, hd = d / 2;
    // Legs
    const leg = 0.05;
    part(-hw + 0.04, -hw + 0.04 + leg, 0, 0.10, -hd + 0.04, -hd + 0.04 + leg, matWalnut);
    part(hw - 0.04 - leg, hw - 0.04, 0, 0.10, -hd + 0.04, -hd + 0.04 + leg, matWalnut);
    part(-hw + 0.04, -hw + 0.04 + leg, 0, 0.10, hd - 0.04 - leg, hd - 0.04, matWalnut);
    part(hw - 0.04 - leg, hw - 0.04, 0, 0.10, hd - 0.04 - leg, hd - 0.04, matWalnut);
    // Base frame (full footprint)
    part(-hw, hw, 0.10, 0.26, -hd, hd, matSofa);
    // Armrests
    const armW = 0.18;
    part(-hw, -hw + armW, 0.26, 0.62, -hd, hd, matSofa);
    part(hw - armW, hw, 0.26, 0.62, -hd, hd, matSofa);
    // Backrest (+z)
    part(-hw + armW, hw - armW, 0.26, 0.80, hd - 0.20, hd, matSofa);
    // Three seat cushions
    const innerW = w - armW * 2;
    const cw = innerW / 3;
    for (let i = 0; i < 3; i++) {
      const cx0 = -hw + armW + i * cw + 0.01;
      const cx1 = -hw + armW + (i + 1) * cw - 0.01;
      part(cx0, cx1, 0.26, 0.44, -hd + 0.01, hd - 0.20, matSofaCushion);
      // Back cushion
      part(cx0 + 0.01, cx1 - 0.01, 0.44, 0.78, hd - 0.34, hd - 0.20, matSofaCushion);
    }
  }

  // 8) TV장 -> item_tv: x [4965, 6465], y [8930, 9380] (1500x450), back at -z, front at +z
  {
    const { w, d, part } = createItem("item_tv", 4965, 6465, 8930, 9380);
    const hw = w / 2, hd = d / 2;
    // Legs
    const leg = 0.04;
    part(-hw + 0.05, -hw + 0.05 + leg, 0, 0.12, -hd + 0.05, -hd + 0.05 + leg, matDarkMetal);
    part(hw - 0.05 - leg, hw - 0.05, 0, 0.12, -hd + 0.05, -hd + 0.05 + leg, matDarkMetal);
    part(-hw + 0.05, -hw + 0.05 + leg, 0, 0.12, hd - 0.05 - leg, hd - 0.05, matDarkMetal);
    part(hw - 0.05 - leg, hw - 0.05, 0, 0.12, hd - 0.05 - leg, hd - 0.05, matDarkMetal);
    // Console body (full footprint)
    part(-hw, hw, 0.12, 0.46, -hd, hd, matWalnut);
    // Open dark media recess in center (+z front)
    part(-0.28, 0.28, 0.17, 0.41, hd - 0.04, hd, matDarkMetal);
    // TV stand & sleek flat screen on top (strictly within bounds)
    part(-0.18, 0.18, 0.46, 0.48, -0.08, 0.08, matDarkMetal);
    part(-0.04, 0.04, 0.48, 0.56, -0.03, 0.03, matDarkMetal);
    part(-0.58, 0.58, 0.54, 1.18, -0.025, 0.025, matScreen);
  }

  // 9) 책장 -> item_shelf: x [11080, 12580], y [3765, 4165] (1500x400), back at +z, open front at -z
  {
    const { w, d, part } = createItem("item_shelf", 11080, 12580, 3765, 4165);
    const hw = w / 2, hd = d / 2;
    const H = 1.90;
    const t = 0.03;
    // Outer frame (full footprint)
    part(-hw, hw, 0, 0.06, -hd, hd, matOak);
    part(-hw, hw, H - t, H, -hd, hd, matOak);
    part(-hw, -hw + t, 0.06, H - t, -hd, hd, matOak);
    part(hw - t, hw, 0.06, H - t, -hd, hd, matOak);
    // Back panel (+z)
    part(-hw + t, hw - t, 0.06, H - t, hd - 0.02, hd, matWoodLight);
    // Center vertical divider
    part(-0.015, 0.015, 0.06, H - t, -hd + 0.01, hd - 0.02, matOak);
    // Horizontal shelves + decorative book blocks
    const bookColors = [matBlanket2, matBlanket1, matSofa, matWalnut, matWhiteCab];
    const levels = [0.42, 0.78, 1.14, 1.50];
    levels.forEach((sy, idx) => {
      part(-hw + t, hw - t, sy, sy + t, -hd + 0.01, hd - 0.02, matOak);
      // Left bay books
      part(-hw + 0.08, -0.18, sy + t, sy + t + 0.23, -hd + 0.08, hd - 0.04, bookColors[idx % bookColors.length]);
      // Right bay books
      part(0.14, hw - 0.12, sy + t, sy + t + 0.21, -hd + 0.08, hd - 0.04, bookColors[(idx + 2) % bookColors.length]);
    });
  }

  // 10) 작업대 -> item_bench: x [220, 1920], y [3765, 4465] (1700x700), back at +z
  {
    const { w, d, part } = createItem("item_bench", 220, 1920, 3765, 4465);
    const hw = w / 2, hd = d / 2;
    // Butcher block top (full footprint)
    part(-hw, hw, 0.79, 0.85, -hd, hd, matWoodLight);
    // Steel frame legs
    const leg = 0.05;
    part(-hw + 0.02, -hw + 0.02 + leg, 0, 0.79, -hd + 0.02, -hd + 0.02 + leg, matDarkMetal);
    part(hw - 0.02 - leg, hw - 0.02, 0, 0.79, -hd + 0.02, -hd + 0.02 + leg, matDarkMetal);
    part(-hw + 0.02, -hw + 0.02 + leg, 0, 0.79, hd - 0.02 - leg, hd - 0.02, matDarkMetal);
    part(hw - 0.02 - leg, hw - 0.02, 0, 0.79, hd - 0.02 - leg, hd - 0.02, matDarkMetal);
    // Lower storage shelf
    part(-hw + 0.02, hw - 0.02, 0.18, 0.21, -hd + 0.02, hd - 0.02, matOak);
    // Under-top drawer unit on right side
    part(hw - 0.56, hw - 0.07, 0.56, 0.79, -hd + 0.04, hd - 0.04, matDarkMetal);
  }

  // 11) 침대 -> item_bed: x [1000, 2500], y [6080, 7980] (1500x1900), headboard at -z
  {
    const { w, d, part } = createItem("item_bed", 1000, 2500, 6080, 7980);
    const hw = w / 2, hd = d / 2;
    // Corner feet
    const leg = 0.07;
    part(-hw, -hw + leg, 0, 0.10, -hd, -hd + leg, matWalnut);
    part(hw - leg, hw, 0, 0.10, -hd, -hd + leg, matWalnut);
    part(-hw, -hw + leg, 0, 0.10, hd - leg, hd, matWalnut);
    part(hw - leg, hw, 0, 0.10, hd - leg, hd, matWalnut);
    // Bed frame (full footprint)
    part(-hw, hw, 0.10, 0.28, -hd, hd, matWalnut);
    // Headboard (-z)
    part(-hw, hw, 0.28, 1.05, -hd, -hd + 0.07, matWalnut);
    // Mattress
    part(-hw + 0.03, hw - 0.03, 0.28, 0.50, -hd + 0.07, hd - 0.03, matCream);
    // Duvet covering lower 2/3
    part(-hw + 0.02, hw - 0.02, 0.50, 0.54, -hd + 0.62, hd - 0.02, matBlanket1);
    // Two pillows at headboard (-z)
    part(-hw + 0.10, -0.06, 0.50, 0.62, -hd + 0.12, -hd + 0.50, matWhiteCab);
    part(0.06, hw - 0.10, 0.50, 0.62, -hd + 0.12, -hd + 0.50, matWhiteCab);
  }

  // 12) 옷장 -> item_wardrobe: x [3620, 4520], y [8780, 9380] (900x600), back at -z, front doors at +z
  {
    const { w, d, part } = createItem("item_wardrobe", 3620, 4520, 8780, 9380);
    const hw = w / 2, hd = d / 2;
    // Recessed plinth
    part(-hw + 0.02, hw - 0.02, 0, 0.06, -hd, hd - 0.04, matDarkMetal);
    // Cabinet carcass
    part(-hw, hw, 0.06, 2.10, -hd, hd - 0.025, matWhiteCab);
    // Double doors (+z front, exact to +hd)
    part(-hw, -0.004, 0.065, 2.095, hd - 0.02, hd, matWhiteCab);
    part(0.004, hw, 0.065, 2.095, hd - 0.02, hd, matWhiteCab);
    // Recessed vertical handles (staying inside +hd)
    part(-0.04, -0.02, 0.90, 1.30, hd - 0.01, hd, matOak);
    part(0.02, 0.04, 0.90, 1.30, hd - 0.01, hd, matOak);
  }

  // --- 5. Lighting (Three.js Lights only) ---
  const hemi = new THREE.HemisphereLight(0xfffaf2, 0xd4cec4, 0.95);
  hemi.position.set(6.4, 8, -4.8);
  scene.add(hemi);

  const sun = new THREE.DirectionalLight(0xfff6e8, 1.15);
  sun.position.set(11, 16, 7);
  sun.target.position.set(6.4, 0, -4.8);
  scene.add(sun);
  scene.add(sun.target);

  const fill = new THREE.DirectionalLight(0xdbe7ff, 0.45);
  fill.position.set(-6, 10, -14);
  fill.target.position.set(6.4, 0, -4.8);
  scene.add(fill);
  scene.add(fill.target);

  const interiorLights = [
    [7.2, 2.2, -6.8, 0.45],
    [6.0, 2.2, -1.8, 0.35],
    [2.5, 2.2, -7.0, 0.35],
    [11.2, 2.2, -2.0, 0.35],
  ];
  for (const [lx, ly, lz, intensity] of interiorLights) {
    const pt = new THREE.PointLight(0xfff1dc, intensity, 9, 1.5);
    pt.position.set(lx, ly, lz);
    scene.add(pt);
  }

  return scene;
}
