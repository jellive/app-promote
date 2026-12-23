export function createScene(THREE) {
  const scene = new THREE.Scene();

  const CEILING_H = 2400;
  const DOOR_H = 2100;
  const WIN_SILL = 900;
  const WIN_HEAD = 2100;
  const OUTER_T = 200;
  const INNER_T = 120;

  // --- Procedural textures ---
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
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  const floorTex = makeCanvasTexture(
    512,
    512,
    (ctx, w, h) => {
      ctx.fillStyle = "#d4b48c";
      ctx.fillRect(0, 0, w, h);
      const planks = 6;
      const pw = w / planks;
      const tones = ["#d8ba93", "#cfa97e", "#d5b288", "#c9a378", "#dcbf99", "#d1ad83"];
      for (let i = 0; i < planks; i++) {
        ctx.fillStyle = tones[i % tones.length];
        ctx.fillRect(i * pw, 0, pw, h);
        // Subtle wood grain lines
        ctx.strokeStyle = "rgba(120, 82, 45, 0.08)";
        ctx.lineWidth = 1;
        for (let g = 0; g < 14; g++) {
          const gx = i * pw + ((g * 19 + i * 7) % Math.floor(pw));
          ctx.beginPath();
          ctx.moveTo(gx, 0);
          ctx.bezierCurveTo(gx + 3, h * 0.33, gx - 3, h * 0.66, gx, h);
          ctx.stroke();
        }
        // Plank longitudinal seam
        ctx.strokeStyle = "rgba(90, 60, 32, 0.25)";
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(i * pw, 0);
        ctx.lineTo(i * pw, h);
        ctx.stroke();
        // Staggered cross joint
        const jointY = ((i * 173 + 64) % h);
        ctx.beginPath();
        ctx.moveTo(i * pw, jointY);
        ctx.lineTo((i + 1) * pw, jointY);
        ctx.stroke();
      }
    },
    1,
    1
  );

  const wallTex = makeCanvasTexture(
    256,
    256,
    (ctx, w, h) => {
      ctx.fillStyle = "#f2efe9";
      ctx.fillRect(0, 0, w, h);
      for (let i = 0; i < 1800; i++) {
        const x = (i * 73) % w;
        const y = (i * 137 + Math.floor(i / 4) * 11) % h;
        ctx.fillStyle = i % 2 === 0 ? "rgba(0,0,0,0.018)" : "rgba(255,255,255,0.03)";
        ctx.fillRect(x, y, 2, 2);
      }
    },
    2,
    2
  );

  const woodTex = makeCanvasTexture(
    256,
    256,
    (ctx, w, h) => {
      ctx.fillStyle = "#9c6f46";
      ctx.fillRect(0, 0, w, h);
      for (let i = 0; i < 64; i++) {
        const y = (i / 64) * h;
        ctx.fillStyle = i % 3 === 0 ? "rgba(65, 38, 18, 0.14)" : "rgba(215, 175, 130, 0.08)";
        ctx.fillRect(0, y, w, 3);
      }
    },
    1,
    1
  );

  const fabricTex = makeCanvasTexture(
    128,
    128,
    (ctx, w, h) => {
      ctx.fillStyle = "#d8d4cc";
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = "rgba(0,0,0,0.04)";
      for (let y = 0; y < h; y += 4) ctx.fillRect(0, y, w, 1);
      for (let x = 0; x < w; x += 4) ctx.fillRect(x, 0, 1, h);
    },
    3,
    3
  );

  // --- Materials ---
  const floorMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: floorTex,
    roughness: 0.72,
    metalness: 0.02,
  });

  const outerWallMat = new THREE.MeshStandardMaterial({
    color: 0xf4f1eb,
    map: wallTex,
    roughness: 0.9,
    metalness: 0.0,
  });

  const innerWallMat = new THREE.MeshStandardMaterial({
    color: 0xf7f5f0,
    map: wallTex,
    roughness: 0.9,
    metalness: 0.0,
  });

  const glassMat = new THREE.MeshStandardMaterial({
    color: 0xb7dce8,
    transparent: true,
    opacity: 0.28,
    roughness: 0.08,
    metalness: 0.15,
    depthWrite: false,
  });

  const oakMat = new THREE.MeshStandardMaterial({
    color: 0xc29568,
    map: woodTex,
    roughness: 0.6,
    metalness: 0.02,
  });

  const walnutMat = new THREE.MeshStandardMaterial({
    color: 0x7c5333,
    map: woodTex,
    roughness: 0.52,
    metalness: 0.04,
  });

  const cabinetMat = new THREE.MeshStandardMaterial({
    color: 0xebe6dc,
    roughness: 0.62,
    metalness: 0.02,
  });

  const cabinetDoorMat = new THREE.MeshStandardMaterial({
    color: 0xf3efe7,
    roughness: 0.55,
    metalness: 0.02,
  });

  const metalHandleMat = new THREE.MeshStandardMaterial({
    color: 0x5c554c,
    roughness: 0.35,
    metalness: 0.75,
  });

  const mattressMat = new THREE.MeshStandardMaterial({
    color: 0xf6f4ef,
    map: fabricTex,
    roughness: 0.92,
  });

  const duvetMat = new THREE.MeshStandardMaterial({
    color: 0x6f847c,
    map: fabricTex,
    roughness: 0.9,
  });

  const pillowMat = new THREE.MeshStandardMaterial({
    color: 0xfbf9f4,
    map: fabricTex,
    roughness: 0.9,
  });

  const headboardPadMat = new THREE.MeshStandardMaterial({
    color: 0xd9d1c5,
    map: fabricTex,
    roughness: 0.88,
  });

  const sofaBaseMat = new THREE.MeshStandardMaterial({
    color: 0x5e656c,
    map: fabricTex,
    roughness: 0.88,
  });

  const sofaCushionMat = new THREE.MeshStandardMaterial({
    color: 0x727a82,
    map: fabricTex,
    roughness: 0.9,
  });

  // --- Geometry helpers (drawing mm -> scene meters: (x/1000, h/1000, -y/1000)) ---
  function addBox(parent, x0, x1, y0, y1, h0, h1, mat, name = "") {
    const w = (x1 - x0) / 1000;
    const h = (h1 - h0) / 1000;
    const d = (y1 - y0) / 1000;
    const geo = new THREE.BoxGeometry(w, h, d);
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set((x0 + x1) / 2000, (h0 + h1) / 2000, -(y0 + y1) / 2000);
    if (name) mesh.name = name;
    mesh.castShadow = !name.startsWith("glass_");
    mesh.receiveShadow = !name.startsWith("glass_");
    parent.add(mesh);
    return mesh;
  }

  function createExtrudedFootprint(pointsMm, h0Mm, h1Mm, mat, name = "") {
    const shape = new THREE.Shape();
    shape.moveTo(pointsMm[0][0] / 1000, pointsMm[0][1] / 1000);
    for (let i = 1; i < pointsMm.length; i++) {
      shape.lineTo(pointsMm[i][0] / 1000, pointsMm[i][1] / 1000);
    }
    shape.closePath();

    const depth = (h1Mm - h0Mm) / 1000;
    const geo = new THREE.ExtrudeGeometry(shape, {
      depth,
      bevelEnabled: false,
      curveSegments: 1,
    });
    // Maps shape (x, y) and extrusion z in [0, depth] -> world (x, z, -y)
    geo.rotateX(-Math.PI / 2);
    if (h0Mm !== 0) {
      geo.translate(0, h0Mm / 1000, 0);
    }
    const mesh = new THREE.Mesh(geo, mat);
    if (name) mesh.name = name;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    return mesh;
  }

  // --- Floor (top surface at y = 0, exact L-shaped outer footprint) ---
  const floorFootprint = [
    [0, 0],
    [9000, 0],
    [9000, 4800],
    [5200, 4800],
    [5200, 7400],
    [0, 7400],
  ];
  const floorMesh = createExtrudedFootprint(floorFootprint, -150, 0, floorMat, "floor");
  floorMesh.castShadow = false;
  scene.add(floorMesh);

  // --- Outer walls (thickness 200 mm, height 2400 mm) ---
  const wallsGroup = new THREE.Group();
  wallsGroup.name = "walls";
  scene.add(wallsGroup);

  // South outer wall (y: 0..200, x: 0..9000), front door at x: 4300..5300 (9000 - 3700 - 1000 .. 9000 - 3700)
  addBox(wallsGroup, 0, 4300, 0, OUTER_T, 0, CEILING_H, outerWallMat);
  addBox(wallsGroup, 4300, 5300, 0, OUTER_T, DOOR_H, CEILING_H, outerWallMat);
  addBox(wallsGroup, 5300, 9000, 0, OUTER_T, 0, CEILING_H, outerWallMat);

  // East outer wall (x: 8800..9000, y: 200..4800)
  addBox(wallsGroup, 9000 - OUTER_T, 9000, OUTER_T, 4800, 0, CEILING_H, outerWallMat);

  // East-north step horizontal outer wall (y: 4600..4800, x: 5000..8800)
  addBox(wallsGroup, 5200 - OUTER_T, 9000 - OUTER_T, 4800 - OUTER_T, 4800, 0, CEILING_H, outerWallMat);

  // Middle-north step vertical outer wall (x: 5000..5200, y: 4800..7400)
  addBox(wallsGroup, 5200 - OUTER_T, 5200, 4800, 7400, 0, CEILING_H, outerWallMat);

  // North outer wall (y: 7200..7400, x: 0..5000), north window at x: 3000..4600 (5200 - 600 - 1600 .. 5200 - 600)
  addBox(wallsGroup, 0, 3000, 7400 - OUTER_T, 7400, 0, CEILING_H, outerWallMat);
  addBox(wallsGroup, 3000, 4600, 7400 - OUTER_T, 7400, 0, WIN_SILL, outerWallMat);
  addBox(wallsGroup, 3000, 4600, 7400 - OUTER_T, 7400, WIN_HEAD, CEILING_H, outerWallMat);
  addBox(wallsGroup, 4600, 5200 - OUTER_T, 7400 - OUTER_T, 7400, 0, CEILING_H, outerWallMat);
  addBox(wallsGroup, 3000, 4600, 7290, 7310, WIN_SILL, WIN_HEAD, glassMat, "glass_north");

  // West outer wall (x: 0..200, y: 200..7200), west window at y: 4800..6300 (2300 + 2500 .. + 1500)
  addBox(wallsGroup, 0, OUTER_T, OUTER_T, 4800, 0, CEILING_H, outerWallMat);
  addBox(wallsGroup, 0, OUTER_T, 4800, 6300, 0, WIN_SILL, outerWallMat);
  addBox(wallsGroup, 0, OUTER_T, 4800, 6300, WIN_HEAD, CEILING_H, outerWallMat);
  addBox(wallsGroup, 0, OUTER_T, 6300, 7400 - OUTER_T, 0, CEILING_H, outerWallMat);
  addBox(wallsGroup, 90, 110, 4800, 6300, WIN_SILL, WIN_HEAD, glassMat, "glass_west");

  // --- Interior walls (thickness 120 mm, height 2400 mm) ---
  // Horizontal interior wall: centerline y = 2300 -> y: 2240..2360, x: 200..8800
  // Bedroom door: x = 1500..2400; Living room door: x = 5600..6600
  const hwY0 = 2300 - INNER_T / 2;
  const hwY1 = 2300 + INNER_T / 2;
  addBox(wallsGroup, OUTER_T, 1500, hwY0, hwY1, 0, CEILING_H, innerWallMat);
  addBox(wallsGroup, 1500, 2400, hwY0, hwY1, DOOR_H, CEILING_H, innerWallMat);
  addBox(wallsGroup, 2400, 5600, hwY0, hwY1, 0, CEILING_H, innerWallMat);
  addBox(wallsGroup, 5600, 6600, hwY0, hwY1, DOOR_H, CEILING_H, innerWallMat);
  addBox(wallsGroup, 6600, 9000 - OUTER_T, hwY0, hwY1, 0, CEILING_H, innerWallMat);

  // Diagonal interior wall: centerline from (3800, 2300) to (2300, 7300), thickness 120 mm
  // Clipped cleanly between horizontal interior wall north face (y = 2360) and north outer wall inner face (y = 7200)
  const diagSlope = (2300 - 3800) / (7300 - 2300); // -0.3
  const halfDx = (INNER_T / 2) * Math.hypot(1, diagSlope);
  const yBot = hwY1; // 2360
  const yTop = 7400 - OUTER_T; // 7200
  const cxBot = 3800 + diagSlope * (yBot - 2300);
  const cxTop = 3800 + diagSlope * (yTop - 2300);
  const diagFootprint = [
    [cxBot - halfDx, yBot],
    [cxBot + halfDx, yBot],
    [cxTop + halfDx, yTop],
    [cxTop - halfDx, yTop],
  ];
  wallsGroup.add(createExtrudedFootprint(diagFootprint, 0, CEILING_H, innerWallMat));

  // --- Furniture helper (local mm within exact [0..W, 0..D] footprint) ---
  function createFurnitureGroup(name, x0, x1, y0, y1) {
    const W = x1 - x0;
    const D = y1 - y0;
    const group = new THREE.Group();
    group.name = name;
    group.position.set((x0 + x1) / 2000, 0, -(y0 + y1) / 2000);
    scene.add(group);

    function part(lx0, lx1, ly0, ly1, h0, h1, mat) {
      const w = (lx1 - lx0) / 1000;
      const h = (h1 - h0) / 1000;
      const d = (ly1 - ly0) / 1000;
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
      mesh.position.set(
        (lx0 + lx1 - W) / 2000,
        (h0 + h1) / 2000,
        (D - (ly0 + ly1)) / 2000
      );
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      group.add(mesh);
      return mesh;
    }

    return { group, part };
  }

  // 1. Bed: item_bed (2000 x 1500), x: 200..2200, y: 5200..6700
  {
    const { part } = createFurnitureGroup("item_bed", 200, 2200, 5200, 6700);
    // Legs
    part(20, 90, 20, 90, 0, 140, walnutMat);
    part(1910, 1980, 20, 90, 0, 140, walnutMat);
    part(20, 90, 1410, 1480, 0, 140, walnutMat);
    part(1910, 1980, 1410, 1480, 0, 140, walnutMat);
    // Frame base (exact 0..2000 x 0..1500)
    part(0, 2000, 0, 1500, 140, 280, oakMat);
    // Headboard against West wall (below 900 mm window sill)
    part(0, 80, 0, 1500, 280, 850, oakMat);
    part(80, 115, 60, 1440, 380, 800, headboardPadMat);
    // Mattress
    part(115, 1960, 40, 1460, 280, 490, mattressMat);
    // Duvet + folded cuff + side drapes (all strictly inside 0..2000 x 0..1500)
    part(680, 1980, 25, 1475, 490, 540, duvetMat);
    part(680, 880, 25, 1475, 540, 560, pillowMat);
    part(680, 1980, 25, 45, 320, 490, duvetMat);
    part(680, 1980, 1455, 1475, 320, 490, duvetMat);
    part(1960, 1980, 25, 1475, 320, 490, duvetMat);
    // Pillows
    part(150, 550, 120, 710, 490, 610, pillowMat);
    part(150, 550, 790, 1380, 490, 610, pillowMat);
  }

  // 2. Wardrobe: item_wardrobe (1200 x 600), x: 200..1400, y: 2360..2960
  {
    const { part } = createFurnitureGroup("item_wardrobe", 200, 1400, 2360, 2960);
    // Plinth & main carcass
    part(0, 1200, 0, 565, 0, 90, oakMat);
    part(0, 1200, 0, 565, 90, 1970, cabinetMat);
    part(0, 1200, 0, 588, 1970, 2000, cabinetMat);
    // Double doors facing +y (bedroom)
    part(6, 594, 565, 588, 95, 1968, cabinetDoorMat);
    part(606, 1194, 565, 588, 95, 1968, cabinetDoorMat);
    // Handles ending cleanly at ly = 600
    part(550, 568, 588, 600, 820, 1220, metalHandleMat);
    part(632, 650, 588, 600, 820, 1220, metalHandleMat);
  }

  // 3. Dining table: item_table (1200 x 800), x: 3300..4500, y: 5600..6400
  {
    const { part } = createFurnitureGroup("item_table", 3300, 4500, 5600, 6400);
    // Tabletop (exact 0..1200 x 0..800)
    part(0, 1200, 0, 800, 710, 750, walnutMat);
    // Apron rails
    part(60, 1140, 60, 100, 640, 710, walnutMat);
    part(60, 1140, 700, 740, 640, 710, walnutMat);
    part(60, 100, 100, 700, 640, 710, walnutMat);
    part(1100, 1140, 100, 700, 640, 710, walnutMat);
    // 4 legs
    part(55, 115, 55, 115, 0, 710, walnutMat);
    part(1085, 1145, 55, 115, 0, 710, walnutMat);
    part(55, 115, 685, 745, 0, 710, walnutMat);
    part(1085, 1145, 685, 745, 0, 710, walnutMat);
  }

  // 4. Sofa: item_sofa (900 x 1700), x: 7900..8800, y: 2700..4400 (back against East wall)
  {
    const { part } = createFurnitureGroup("item_sofa", 7900, 8800, 2700, 4400);
    // Legs
    part(50, 110, 50, 110, 0, 110, walnutMat);
    part(790, 850, 50, 110, 0, 110, walnutMat);
    part(50, 110, 1590, 1650, 0, 110, walnutMat);
    part(790, 850, 1590, 1650, 0, 110, walnutMat);
    // Base frame (exact 0..900 x 0..1700)
    part(0, 900, 0, 1700, 110, 270, sofaBaseMat);
    // Backrest against East wall (lx: 700..900)
    part(700, 900, 0, 1700, 270, 780, sofaBaseMat);
    // Armrests
    part(0, 700, 0, 160, 270, 600, sofaBaseMat);
    part(0, 700, 1540, 1700, 270, 600, sofaBaseMat);
    // Seat cushions
    part(5, 700, 165, 845, 270, 430, sofaCushionMat);
    part(5, 700, 855, 1535, 270, 430, sofaCushionMat);
    // Back cushions
    part(550, 700, 170, 842, 430, 810, sofaCushionMat);
    part(550, 700, 858, 1530, 430, 810, sofaCushionMat);
  }

  // 5. Shoe cabinet: item_shoes (1400 x 450), x: 2200..3600, y: 200..650 (back against South wall)
  {
    const { part } = createFurnitureGroup("item_shoes", 2200, 3600, 200, 650);
    // Plinth & cabinet body
    part(0, 1400, 0, 420, 0, 80, walnutMat);
    part(0, 1400, 0, 420, 80, 1020, cabinetMat);
    // Top counter slab (exact 0..1400 x 0..450)
    part(0, 1400, 0, 450, 1020, 1050, oakMat);
    // 3 front doors facing +y (hallway)
    part(6, 462, 420, 440, 85, 1015, cabinetDoorMat);
    part(472, 928, 420, 440, 85, 1015, cabinetDoorMat);
    part(938, 1394, 420, 440, 85, 1015, cabinetDoorMat);
    // Handles ending cleanly at ly = 450
    part(425, 442, 440, 450, 740, 920, metalHandleMat);
    part(490, 507, 440, 450, 740, 920, metalHandleMat);
    part(956, 973, 440, 450, 740, 920, metalHandleMat);
  }

  // --- Lighting (Three.js Light objects only) ---
  const hemiLight = new THREE.HemisphereLight(0xfffaf2, 0xc9bfb2, 1.15);
  hemiLight.position.set(4.5, 8, -3.7);
  scene.add(hemiLight);

  const sunLight = new THREE.DirectionalLight(0xfff4e0, 1.35);
  sunLight.position.set(-4.5, 9.5, 4.0);
  sunLight.target.position.set(4.5, 0, -3.7);
  sunLight.castShadow = true;
  sunLight.shadow.mapSize.set(2048, 2048);
  sunLight.shadow.camera.near = 1;
  sunLight.shadow.camera.far = 26;
  sunLight.shadow.camera.left = -8;
  sunLight.shadow.camera.right = 8;
  sunLight.shadow.camera.top = 8;
  sunLight.shadow.camera.bottom = -8;
  sunLight.shadow.bias = -0.0005;
  scene.add(sunLight);
  scene.add(sunLight.target);

  const fillLight = new THREE.DirectionalLight(0xdde8f5, 0.45);
  fillLight.position.set(11, 6, -9);
  fillLight.target.position.set(4.5, 0, -3.7);
  scene.add(fillLight);
  scene.add(fillLight.target);

  return scene;
}
