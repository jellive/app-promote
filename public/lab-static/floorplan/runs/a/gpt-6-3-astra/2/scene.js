export function createScene(THREE) {
  const scene = new THREE.Scene();
  const mm = 0.001;

  // 모든 설계 좌표는 평면도의 mm 단위로 작성한다.
  // (x, y, h) → (x, h, -y) / 1000
  const H = 2400;
  const doorHead = 2100;
  const sill = 900;
  const windowHead = 2100;

  function group(name, parent = scene, x = 0, y = 0, h = 0) {
    const g = new THREE.Group();
    g.name = name;
    g.position.set(x * mm, h * mm, -y * mm);
    parent.add(g);
    return g;
  }

  function material(color, roughness = 0.75, metalness = 0) {
    return new THREE.MeshStandardMaterial({
      color,
      roughness,
      metalness
    });
  }

  const plaster = material(0xf5f1e9, 0.92);
  const wallTop = material(0xd8d4cb, 0.88);
  const white = material(0xf7f6f1, 0.58);
  const ivory = material(0xeee8dc, 0.8);
  const porcelain = material(0xfafaf7, 0.22);
  const enamel = material(0xe9edeb, 0.32);
  const steel = material(0xb8c1c2, 0.35, 0.57);
  const chrome = material(0xcbd2d4, 0.2, 0.8);
  const darkMetal = material(0x343b3d, 0.37, 0.48);
  const black = material(0x202729, 0.3, 0.16);
  const darkGlass = material(0x23363e, 0.15, 0.35);
  const oak = material(0xc99d70, 0.65);
  const lightOak = material(0xdcb98e, 0.68);
  const walnut = material(0x80583d, 0.64);
  const woodEdge = material(0x9e7553, 0.72);
  const cabinet = material(0x82948a, 0.68);
  const stone = material(0xe7e5df, 0.4);
  const fabric = material(0x48736f, 0.97);
  const fabricLight = material(0x608a84, 0.96);
  const fabricDark = material(0x365c59, 0.98);
  const linen = material(0xf2ece0, 0.98);
  const blanket = material(0x839eaa, 0.95);
  const blanketEdge = material(0x688793, 0.95);
  const accent = material(0xc68b61, 0.96);
  const seam = material(0x484944, 0.82);

  // 모서리를 둥글게 하되 지정한 바깥 치수를 그대로 유지한다.
  function roundedGeometry(w, h, d, radius) {
    const r = Math.min(radius, w / 2, h / 2, d / 2);
    if (r <= 0) return new THREE.BoxGeometry(w, h, d);

    const segments = 7;
    const geo = new THREE.BoxGeometry(1, 1, 1, segments, segments, segments);
    const p = geo.attributes.position;
    const n = geo.attributes.normal;
    const v = new THREE.Vector3();

    function component(t) {
      return Math.sign(t) * Math.max(0, (Math.abs(t) * 14 - 1) / 6);
    }

    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i);
      const y = p.getY(i);
      const z = p.getZ(i);

      v.set(component(x), component(y), component(z)).normalize();

      p.setXYZ(
        i,
        Math.sign(x) * (w / 2 - r) + v.x * r,
        Math.sign(y) * (h / 2 - r) + v.y * r,
        Math.sign(z) * (d / 2 - r) + v.z * r
      );
      n.setXYZ(i, v.x, v.y, v.z);
    }

    geo.computeBoundingBox();
    geo.computeBoundingSphere();
    return geo;
  }

  function mesh(parent, geo, mat, x, y, h) {
    const obj = new THREE.Mesh(geo, mat);
    obj.position.set(x * mm, h * mm, -y * mm);
    obj.castShadow = true;
    obj.receiveShadow = true;
    parent.add(obj);
    return obj;
  }

  // x0, y0, x1, y1은 평면상의 외곽 경계, h0, h1은 높이 경계이다.
  function box(parent, mat, x0, y0, x1, y1, h0, h1, radius = 0) {
    const geo = roundedGeometry(
      (x1 - x0) * mm,
      (h1 - h0) * mm,
      (y1 - y0) * mm,
      radius * mm
    );
    return mesh(
      parent, geo, mat,
      (x0 + x1) / 2,
      (y0 + y1) / 2,
      (h0 + h1) / 2
    );
  }

  function cylinder(parent, mat, x, y, h, radius, length, axis = "Y") {
    const geo = new THREE.CylinderGeometry(
      radius * mm, radius * mm, length * mm, 48
    );
    const obj = mesh(parent, geo, mat, x, y, h);
    if (axis === "Z") obj.rotation.x = Math.PI / 2;
    if (axis === "X") obj.rotation.z = Math.PI / 2;
    return obj;
  }

  function ring(parent, mat, x, y, h, radius, tube, axis = "Z") {
    const geo = new THREE.TorusGeometry(
      radius * mm, tube * mm, 12, 64
    );
    const obj = mesh(parent, geo, mat, x, y, h);
    if (axis === "Y") obj.rotation.x = Math.PI / 2;
    if (axis === "X") obj.rotation.y = Math.PI / 2;
    return obj;
  }

  // 바닥 재질
  function floorMaterial(kind) {
    const fallback = kind === "wood" ? 0xd8bb97 : 0xd4d5cf;

    if (
      typeof document === "undefined" ||
      typeof document.createElement !== "function"
    ) {
      return material(fallback, 0.85);
    }

    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 1024;
    const ctx = canvas.getContext("2d");
    if (!ctx) return material(fallback, 0.85);

    let seed = 78521;
    function random() {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return seed / 4294967296;
    }

    if (kind === "wood") {
      ctx.fillStyle = "#b79976";
      ctx.fillRect(0, 0, 1024, 1024);

      const colors = [
        "#d9bd99", "#d8ba95", "#dfc5a4",
        "#d5b792", "#e1c6a2", "#dbc09e"
      ];

      for (let row = 0; row < 16; row++) {
        const y = row * 64;
        const offset = [0, 174, 348, 92][row % 4];

        for (let col = -1; col < 3; col++) {
          const x = col * 512 + offset;
          ctx.fillStyle = colors[Math.floor(random() * colors.length)];
          ctx.fillRect(x + 0.75, y + 0.75, 510.5, 62.5);

          ctx.save();
          ctx.beginPath();
          ctx.rect(x + 1, y + 1, 510, 62);
          ctx.clip();

          for (let j = 0; j < 25; j++) {
            const yy = y + random() * 64;
            const a = random() * 3;
            ctx.strokeStyle = random() > 0.5
              ? "rgba(112,73,39,0.070)"
              : "rgba(255,248,223,0.16)";
            ctx.lineWidth = 0.4 + random() * 0.9;
            ctx.beginPath();
            ctx.moveTo(x, yy);
            ctx.bezierCurveTo(
              x + 130, yy + a,
              x + 320, yy - a,
              x + 512, yy + random() * 2 - 1
            );
            ctx.stroke();
          }
          ctx.restore();
        }
      }
    } else {
      ctx.fillStyle = "#aaaead";
      ctx.fillRect(0, 0, 1024, 1024);

      for (let i = 0; i < 4; i++) {
        for (let j = 0; j < 4; j++) {
          const v = 204 + Math.floor(random() * 10);
          ctx.fillStyle = `rgb(${v},${v + 2},${v})`;
          ctx.fillRect(i * 256 + 1, j * 256 + 1, 254, 254);
        }
      }

      for (let i = 0; i < 14000; i++) {
        ctx.fillStyle = random() > 0.5
          ? "rgba(255,255,255,0.12)"
          : "rgba(60,65,62,0.055)";
        ctx.fillRect(random() * 1024, random() * 1024, 1.5, 1.5);
      }
    }

    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.wrapS = THREE.RepeatWrapping;
    texture.wrapT = THREE.RepeatWrapping;
    texture.anisotropy = 8;

    return new THREE.MeshStandardMaterial({
      map: texture,
      roughness: kind === "wood" ? 0.76 : 0.63
    });
  }

  const floors = group("floors");
  const woodFloor = floorMaterial("wood");
  const tileFloor = floorMaterial("tile");

  function floor(x0, y0, x1, y1, mat) {
    const obj = box(floors, mat, x0, y0, x1, y1, -100, 0);
    obj.castShadow = false;

    const geo = obj.geometry;
    const p = geo.attributes.position;
    const uv = geo.attributes.uv;

    for (let i = 0; i < p.count; i++) {
      uv.setXY(
        i,
        (obj.position.x + p.getX(i)) / 2.4,
        -(obj.position.z + p.getZ(i)) / 2.4
      );
    }
    uv.needsUpdate = true;
  }

  // ㄱ자 외곽선과 방별 바닥
  floor(0, 0, 3300, 3000, tileFloor);
  floor(3300, 0, 7600, 3000, woodFloor);
  floor(7600, 0, 11400, 3000, tileFloor);
  floor(0, 3000, 11400, 6500, woodFloor);
  floor(4200, 6500, 11400, 8800, woodFloor);

  // 벽체
  const walls = group("walls");
  let wallNumber = 0;

  function wallBlock(x0, y0, x1, y1, h0 = 0, h1 = H) {
    const mats = [
      plaster, plaster,
      h1 === H ? wallTop : plaster,
      plaster, plaster, plaster
    ];
    const obj = box(walls, mats, x0, y0, x1, y1, h0, h1);
    obj.name = "wall_" + (++wallNumber);
    return obj;
  }

  // opening = [시작점, 끝점, "door" 또는 "window"]
  function wallRun(axis, edge0, edge1, start, end, openings = []) {
    function piece(a, b, bottom, top) {
      if (b <= a || top <= bottom) return;
      if (axis === "X") {
        wallBlock(a, edge0, b, edge1, bottom, top);
      } else {
        wallBlock(edge0, a, edge1, b, bottom, top);
      }
    }

    let cursor = start;

    for (const [a, b, type] of openings) {
      piece(cursor, a, 0, H);

      if (type === "window") {
        piece(a, b, 0, sill);
        piece(a, b, windowHead, H);
      } else {
        piece(a, b, doorHead, H);
      }
      cursor = b;
    }

    piece(cursor, end, 0, H);
  }

  // 외벽 두께 200
  // 남쪽 외벽과 현관 출입구
  wallRun("X", 0, 200, 0, 11400, [
    [5000, 6000, "door"]
  ]);

  // 서쪽 외벽과 침실 서쪽 창
  wallRun("Y", 0, 200, 200, 6300, [
    [3900, 5300, "window"]
  ]);

  // 침실 북쪽 외벽
  wallRun("X", 6300, 6500, 0, 4200, [
    [1500, 2600, "window"]
  ]);

  // 거실 왼쪽으로 들어간 외벽
  wallRun("Y", 4200, 4400, 6300, 8600);

  // 북쪽 외벽과 거실 창
  wallRun("X", 8600, 8800, 4200, 11400, [
    [5200, 7200, "window"]
  ]);

  // 동쪽 외벽과 부엌 및 서재의 창
  wallRun("Y", 11200, 11400, 200, 8600, [
    [900, 2000, "window"],
    [5200, 6500, "window"]
  ]);

  // 내벽 두께 120
  // 욕실·현관·부엌 위쪽에 걸친 수평 내벽
  wallRun("X", 2940, 3060, 200, 11200, [
    [5400, 6500, "door"],
    [9300, 10150, "door"]
  ]);

  // 욕실과 현관
  wallRun("Y", 3240, 3360, 200, 2940, [
    [1200, 2000, "door"]
  ]);

  // 현관과 부엌
  wallRun("Y", 7540, 7660, 200, 2940, [
    [1500, 2400, "door"]
  ]);

  // 침실과 거실
  wallRun("Y", 4240, 4360, 3060, 6300, [
    [4100, 5000, "door"]
  ]);

  // 거실과 서재 사이의 사선 내벽
  // 중심선 (8000, 3000) ~ (8900, 8700)
  // 수평 벽과 맞닿는 양 끝을 수평으로 자르고 법선 두께를 120으로 유지한다.
  {
    const slope = 900 / 5700;
    const y0 = 3060;
    const y1 = 8600;
    const yc = (y0 + y1) / 2;
    const xc = 8000 + (yc - 3000) * slope;
    const halfWidth = 60 * Math.sqrt(1 + slope * slope);

    const obj = wallBlock(
      xc - halfWidth, y0,
      xc + halfWidth, y1
    );

    const geo = obj.geometry;
    const p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) {
      p.setX(i, p.getX(i) - slope * p.getZ(i));
    }
    p.needsUpdate = true;
    geo.computeVertexNormals();
    geo.computeBoundingBox();
    geo.computeBoundingSphere();
    obj.name = "wall_study_diagonal";
  }

  // 가구는 각 외곽 상자의 왼쪽 아래를 로컬 원점으로 사용한다.
  const furniture = group("furniture");

  function item(name, x, y) {
    return group("item_" + name, furniture, x, y);
  }

  // 둥근 사각형 단면을 가진 욕조
  function bathtubShell(parent) {
    const sections = [
      [690, 275, 0],
      [727, 310, 28],
      [790, 365, 470],
      [800, 375, 505],
      [798, 373, 530],
      [784, 359, 540],
      [710, 285, 540],
      [690, 265, 525],
      [677, 252, 490],
      [617, 206, 170],
      [585, 178, 130],
      [530, 145, 116]
    ];

    const count = 96;
    const vertices = [];
    const indices = [];

    function superellipse(t) {
      return Math.sign(t) * Math.pow(Math.abs(t), 0.48);
    }

    for (const [a, b, h] of sections) {
      for (let i = 0; i < count; i++) {
        const angle = i * Math.PI * 2 / count;
        vertices.push(
          a * superellipse(Math.cos(angle)) * mm,
          h * mm,
          -b * superellipse(Math.sin(angle)) * mm
        );
      }
    }

    for (let j = 0; j < sections.length - 1; j++) {
      for (let i = 0; i < count; i++) {
        const next = (i + 1) % count;
        const a = j * count + i;
        const b = j * count + next;
        const c = (j + 1) * count + next;
        const d = (j + 1) * count + i;
        indices.push(a, b, d, b, c, d);
      }
    }

    const bottom = vertices.length / 3;
    vertices.push(0, 0, 0);
    const inside = vertices.length / 3;
    vertices.push(0, 116 * mm, 0);

    const last = (sections.length - 1) * count;
    for (let i = 0; i < count; i++) {
      const next = (i + 1) % count;
      indices.push(bottom, next, i);
      indices.push(inside, last + i, last + next);
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute(
      "position",
      new THREE.Float32BufferAttribute(vertices, 3)
    );
    geo.setIndex(indices);
    geo.computeVertexNormals();

    mesh(parent, geo, porcelain, 800, 375, 0);
  }

  // 욕조 1600 × 750
  {
    const g = item("bath", 200, 200);
    bathtubShell(g);
    cylinder(g, chrome, 1200, 375, 120, 35, 6);
    cylinder(g, darkMetal, 1200, 375, 124, 20, 3);

    cylinder(g, chrome, 1400, 690, 590, 22, 110);
    cylinder(g, chrome, 1400, 610, 638, 18, 160, "Z");
    cylinder(g, chrome, 1400, 535, 619, 18, 40);
    cylinder(g, chrome, 1300, 690, 562, 25, 44);
  }

  // 세탁기 700 × 700
  {
    const g = item("washer", 2540, 2240);

    box(g, darkMetal, 35, 45, 665, 675, 0, 65, 12);
    box(g, enamel, 0, 35, 700, 700, 45, 845, 24);
    box(g, white, 0, 25, 700, 700, 835, 865, 10);
    box(g, white, 12, 22, 688, 55, 706, 827, 8);

    cylinder(g, darkMetal, 350, 28, 395, 235, 34, "Z");
    cylinder(g, steel, 350, 18, 395, 218, 22, "Z");
    cylinder(g, darkGlass, 350, 12, 395, 179, 20, "Z");
    ring(g, chrome, 350, 12, 395, 194, 11);

    box(g, darkGlass, 405, 13, 652, 25, 738, 798, 5);
    cylinder(g, steel, 318, 13, 766, 40, 22, "Z");
    box(g, enamel, 35, 15, 235, 30, 735, 807, 5);
    box(g, seam, 63, 12, 207, 17, 785, 793, 2);
  }

  // 신발장 1300 × 400
  {
    const g = item("shoes", 3360, 2540);

    box(g, woodEdge, 40, 45, 1260, 380, 0, 75);
    box(g, oak, 0, 25, 1300, 400, 75, 920, 6);

    for (let i = 0; i < 3; i++) {
      const x = i * 430;
      box(g, ivory, x + 7, 8, x + 427, 30, 85, 908, 4);
      box(g, walnut, x + 340, 0, x + 402, 12, 820, 835, 3);
    }
    box(g, lightOak, 0, 0, 1300, 400, 920, 960, 7);
  }

  // 조리대 2900 × 600
  {
    const g = item("counter", 8300, 200);

    box(g, darkMetal, 35, 25, 2865, 535, 0, 100);
    box(g, cabinet, 0, 0, 2900, 565, 100, 855, 4);

    for (let i = 0; i < 5; i++) {
      const x = i * 580;

      if (i === 2) {
        for (let j = 0; j < 3; j++) {
          const h = 108 + j * 248;
          box(g, cabinet, x + 5, 564, x + 575, 588, h, h + 240, 3);
          box(g, darkMetal, x + 195, 588, x + 385, 598, h + 195, h + 208, 3);
        }
      } else {
        box(g, cabinet, x + 5, 564, x + 575, 588, 108, 846, 3);
        box(g, darkMetal, x + 195, 588, x + 385, 598, 800, 813, 3);
      }
    }

    // 상판과 싱크대 개구부
    box(g, stone, 0, 0, 2900, 110, 855, 900);
    box(g, stone, 0, 510, 2900, 600, 855, 900);
    box(g, stone, 0, 110, 235, 510, 855, 900);
    box(g, stone, 925, 110, 2900, 510, 855, 900);

    box(g, steel, 235, 110, 925, 510, 855, 863, 4);
    box(g, steel, 225, 100, 935, 125, 860, 911, 6);
    box(g, steel, 225, 495, 935, 520, 860, 911, 6);
    box(g, steel, 225, 115, 250, 505, 860, 911, 6);
    box(g, steel, 910, 115, 935, 505, 860, 911, 6);
    cylinder(g, darkMetal, 580, 310, 865, 38, 4);

    cylinder(g, chrome, 580, 65, 1035, 19, 270);
    cylinder(g, chrome, 580, 170, 1160, 17, 210, "Z");
    cylinder(g, chrome, 580, 270, 1133, 17, 55);

    // 매립형 쿡탑
    box(g, black, 1880, 65, 2570, 545, 900, 918, 15);
    for (const [x, y, r] of [
      [2040, 190, 93],
      [2395, 190, 72],
      [2040, 414, 77],
      [2395, 414, 99]
    ]) {
      ring(g, steel, x, y, 920, r, 2.4, "Y");
      ring(g, darkMetal, x, y, 920, r - 12, 2.1, "Y");
    }
  }

  // 냉장고 800 × 750
  {
    const g = item("fridge", 10400, 2190);

    box(g, darkMetal, 60, 35, 775, 715, 0, 65, 12);
    box(g, steel, 48, 0, 800, 750, 50, 1880, 24);
    box(g, enamel, 20, 3, 65, 747, 65, 660, 14);
    box(g, enamel, 20, 3, 65, 747, 672, 1875, 14);
    box(g, darkMetal, 17, 18, 50, 732, 660, 672, 3);

    box(g, darkMetal, 0, 50, 25, 74, 745, 1250, 8);
    box(g, darkMetal, 0, 50, 25, 74, 275, 585, 8);
  }

  // 식탁 1600 × 900
  {
    const g = item("table", 6000, 5000);

    for (const x of [85, 1435]) {
      for (const y of [75, 745]) {
        box(g, walnut, x, y, x + 80, y + 80, 0, 710, 10);
      }
    }

    box(g, woodEdge, 108, 105, 1492, 150, 620, 710, 4);
    box(g, woodEdge, 108, 750, 1492, 795, 620, 710, 4);
    box(g, woodEdge, 108, 150, 153, 750, 620, 710, 4);
    box(g, woodEdge, 1447, 150, 1492, 750, 620, 710, 4);
    box(g, oak, 0, 0, 1600, 900, 700, 750, 24);
  }

  // 소파 850 × 1800, 거실 안쪽을 바라보는 방향
  {
    const g = item("sofa", 4400, 6600);

    for (const x of [70, 715]) {
      for (const y of [85, 1650]) {
        box(g, walnut, x, y, x + 65, y + 65, 0, 140, 10);
      }
    }

    box(g, fabricDark, 15, 15, 835, 1785, 110, 340, 65);
    box(g, fabric, 0, 0, 210, 1800, 170, 830, 80);

    for (const y of [0, 1620]) {
      box(g, fabric, 20, y, 850, y + 180, 175, 610, 70);
    }

    for (let i = 0; i < 2; i++) {
      const y = 175 + i * 730;
      box(g, fabricLight, 185, y, 850, y + 720, 320, 480, 65);
      box(g, fabric, 115, y + 5, 335, y + 715, 440, 845, 90);
    }

    box(g, accent, 295, 205, 475, 515, 465, 755, 85);
    box(g, linen, 295, 1270, 470, 1585, 465, 760, 85);
  }

  // 침대 2000 × 1500
  {
    const g = item("bed", 200, 4400);

    box(g, walnut, 45, 55, 1945, 1445, 0, 185, 20);
    box(g, oak, 0, 0, 2000, 1500, 160, 330, 28);
    box(g, lightOak, 0, 0, 100, 1500, 170, 910, 35);
    box(g, ivory, 70, 35, 150, 1465, 390, 875, 30);
    box(g, white, 100, 15, 1995, 1485, 310, 555, 65);

    box(g, linen, 150, 75, 575, 710, 535, 685, 72);
    box(g, linen, 150, 790, 575, 1425, 535, 685, 72);

    box(g, blanket, 555, 0, 2000, 1500, 480, 635, 65);
    box(g, blanketEdge, 565, 5, 795, 1495, 575, 660, 35);
    box(g, ivory, 1645, 10, 1890, 1490, 610, 667, 25);
  }

  // 옷장 1800 × 600
  {
    const g = item("wardrobe", 1800, 3060);

    box(g, woodEdge, 35, 40, 1765, 550, 0, 85);
    box(g, lightOak, 0, 0, 1800, 565, 80, 2150, 8);

    for (let i = 0; i < 4; i++) {
      const x = i * 450;
      box(g, ivory, x + 4, 560, x + 446, 587, 87, 2139, 4);

      const handleX = x + (i % 2 === 0 ? 397 : 37);
      box(g, walnut, handleX, 585, handleX + 16, 600, 875, 1240, 5);
    }

    box(g, oak, 0, 0, 1800, 600, 2140, 2180, 7);
  }

  // 책상 750 × 1600
  {
    const g = item("desk", 10450, 5100);

    box(g, oak, 0, 0, 750, 1600, 710, 755, 15);
    box(g, woodEdge, 645, 60, 710, 1540, 575, 715, 5);

    box(g, lightOak, 40, 35, 710, 505, 60, 710, 7);
    box(g, walnut, 75, 55, 680, 485, 0, 65, 4);

    for (let i = 0; i < 3; i++) {
      const h = 72 + i * 210;
      box(g, ivory, 15, 43, 45, 497, h, h + 202, 4);
      box(g, darkMetal, 4, 195, 18, 345, h + 146, h + 160, 3);
    }

    box(g, walnut, 40, 1495, 105, 1560, 0, 710, 7);
    box(g, walnut, 645, 1495, 710, 1560, 0, 710, 7);
    box(g, woodEdge, 60, 1495, 695, 1560, 620, 710, 5);
  }

  // 책장 1500 × 400
  {
    const g = item("shelf", 9400, 8200);

    box(g, walnut, 0, 375, 1500, 400, 0, 1950, 3);
    box(g, oak, 0, 0, 38, 400, 0, 1950, 4);
    box(g, oak, 1462, 0, 1500, 400, 0, 1950, 4);
    box(g, lightOak, 730, 8, 770, 375, 35, 1915, 3);

    for (const h of [0, 380, 765, 1150, 1535, 1915]) {
      box(g, lightOak, 0, 0, 1500, 400, h, h + 35, 4);
    }
  }

  // 천장을 열어 둔 상태에서 실내 전체를 볼 수 있는 조명
  const ambient = new THREE.HemisphereLight(0xfff8ed, 0xd5d6d2, 1.7);
  ambient.name = "ambient_light";
  scene.add(ambient);

  const sun = new THREE.DirectionalLight(0xfff0d8, 2.15);
  sun.name = "sun_light";
  sun.position.set(3, 11, -1);
  sun.target.position.set(5.7, 0, -4.4);
  scene.add(sun, sun.target);

  const fill = new THREE.DirectionalLight(0xe1edff, 0.72);
  fill.name = "fill_light";
  fill.position.set(11, 7, -10);
  fill.target.position.set(5.7, 0, -4.4);
  scene.add(fill, fill.target);

  return scene;
}
