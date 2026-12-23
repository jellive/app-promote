export function createScene(THREE) {
  const scene = new THREE.Scene();
  const mm = 0.001;
  const H = 2400;
  const outer = 180;
  const inner = 100;
  const doorHead = 2100;
  const windowSill = 900;
  const windowHead = 2100;

  // 모든 평면 좌표와 부재 치수는 mm로 작성한다.
  // 평면의 (x, y)를 장면의 (x, 높이, -y)로 변환한다.
  const material = (color, roughness = 0.8, metalness = 0) =>
    new THREE.MeshStandardMaterial({ color, roughness, metalness });

  const plaster = material(0xf3efe6, 0.92);
  const wallTop = material(0xd9d4c9, 0.95);
  const slabSide = material(0xb5a999);
  const oak = material(0xc39970);
  const lightOak = material(0xd9b58b);
  const darkOak = material(0x916744);
  const walnut = material(0x765039);
  const cream = material(0xeee9dd);
  const white = material(0xf8f7f2);
  const stone = material(0xe0ded5, 0.42);
  const charcoal = material(0x373d3d, 0.55, 0.25);
  const brass = material(0xb59761, 0.35, 0.65);
  const steel = material(0xbcc4c5, 0.32, 0.45);
  const fridgeWhite = material(0xe1e5e3, 0.35, 0.14);
  const green = material(0x55766c);
  const sage = material(0x759087);
  const darkGreen = material(0x405e56);
  const fabric = material(0x9aadae, 0.98);
  const linen = material(0xe7e2d7, 0.98);
  const duvet = material(0xa6bdc1, 0.98);
  const blanket = material(0x58777f, 0.98);
  const porcelain = material(0xf7faf9, 0.22);
  const benchGreen = material(0x455e59);
  const recessed = material(0x514539);

  const walls = new THREE.Group();
  walls.name = "walls";
  scene.add(walls);

  const contacts = [];

  function rectangle(x0, x1, y0, y1) {
    return [
      [x0, y0],
      [x1, y0],
      [x1, y1],
      [x0, y1]
    ];
  }

  function prism(parent, name, polygon, bottom, top, cap, side) {
    const shape = new THREE.Shape();
    shape.moveTo(polygon[0][0] * mm, polygon[0][1] * mm);
    for (let i = 1; i < polygon.length; i++) {
      shape.lineTo(polygon[i][0] * mm, polygon[i][1] * mm);
    }
    shape.closePath();

    const geometry = new THREE.ExtrudeGeometry(shape, {
      depth: (top - bottom) * mm,
      bevelEnabled: false,
      steps: 1,
      curveSegments: 1
    });

    geometry.rotateX(-Math.PI / 2);

    const mesh = new THREE.Mesh(geometry, [cap, side]);
    mesh.name = name;
    mesh.position.y = bottom * mm;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  }

  function wall(name, polygon, bottom = 0, top = H) {
    if (top <= bottom) return;
    prism(
      walls,
      name,
      polygon,
      bottom,
      top,
      top === H ? wallTop : plaster,
      plaster
    );
    if (bottom === 0) contacts.push([polygon, 1]);
  }

  // 개구부는 [시작, 끝, 창턱 또는 문 하단, 상단] 순서다.
  function strip(name, axis, offset, thickness, start, end, openings = []) {
    let cursor = start;
    let index = 0;

    function segment(a, b, low, high) {
      if (b <= a || high <= low) return;
      const polygon = axis === "x"
        ? rectangle(a, b, offset, offset + thickness)
        : rectangle(offset, offset + thickness, a, b);

      wall(`${name}_${index++}`, polygon, low, high);
    }

    for (const [a, b, low, high] of openings) {
      segment(cursor, a, 0, H);
      segment(a, b, 0, low);
      segment(a, b, high, H);
      cursor = b;
    }
    segment(cursor, end, 0, H);
  }

  const door = (a, b) => [a, b, 0, doorHead];
  const windowOpening = (a, b) => [a, b, windowSill, windowHead];

  // 바깥벽. 전체 외곽은 10600 × 9800이다.
  strip("exterior_south", "x", 0, outer, 0, 10600, [
    door(4900, 5900)
  ]);

  strip("exterior_west", "y", 0, outer, 180, 8820, [
    windowOpening(1000, 2400),
    windowOpening(7000, 8200)
  ]);

  strip("exterior_study_north", "x", 8820, outer, 0, 3600);

  strip("exterior_study_east", "y", 3420, outer, 7200, 8820);

  strip("exterior_living_north", "x", 7020, outer, 3420, 6280, [
    windowOpening(4100, 5600)
  ]);

  strip("exterior_bedroom_west", "y", 6100, outer, 7200, 9620);

  strip("exterior_north", "x", 9620, outer, 6100, 10600);

  strip("exterior_east", "y", 10420, outer, 180, 9620, [
    windowOpening(1300, 2000),
    windowOpening(6000, 7800)
  ]);

  // 안벽 중심선 y = 3400.
  strip("partition_hall", "x", 3350, inner, 180, 10420, [
    door(5000, 6100),
    door(7150, 7950),
    door(9100, 9850)
  ]);

  // 부엌과 현관 사이의 중심선 x = 4100.
  strip("partition_kitchen", "y", 4050, inner, 180, 3350, [
    door(1400, 2300)
  ]);

  // 작업실과 거실 사이의 중심선 x = 3510.
  strip("partition_workroom", "y", 3460, inner, 3450, 7020, [
    door(4200, 5050)
  ]);

  // 서재와 작업실 사이의 중심선 y = 6000.
  strip("partition_study", "x", 5950, inner, 180, 3460, [
    door(1900, 2700)
  ]);

  // 경사벽은 중심선에 수직인 방향으로 정확히 100 mm 두께를 갖는다.
  // 양 끝은 맞닿는 가로벽의 면에 맞춰 절단한다.
  function diagonalWall(name, x0, y0, x1, y1, cutLow, cutHigh) {
    const slope = (x1 - x0) / (y1 - y0);
    const halfWidth = (inner / 2) * Math.sqrt(1 + slope * slope);
    const centerX = y => x0 + slope * (y - y0);

    wall(name, [
      [centerX(cutLow) - halfWidth, cutLow],
      [centerX(cutLow) + halfWidth, cutLow],
      [centerX(cutHigh) + halfWidth, cutHigh],
      [centerX(cutHigh) - halfWidth, cutHigh]
    ]);
  }

  diagonalWall(
    "partition_bedroom",
    7000, 3400,
    6190, 7110,
    3450, 7020
  );

  diagonalWall(
    "partition_bathroom",
    7000, 90,
    8200, 3400,
    180, 3350
  );

  // 둥근 모서리를 가진 직육면체.
  // 각 축의 최외곽 치수는 입력한 크기와 동일하다.
  function roundedBoxGeometry(width, height, depth, radius) {
    const r = Math.min(radius, width / 2, height / 2, depth / 2);

    if (r <= 0.00001) {
      return new THREE.BoxGeometry(width, height, depth);
    }

    const n = 7;
    const geometry = new THREE.BoxGeometry(1, 1, 1, n, n, n);
    const pos = geometry.attributes.position;
    const normal = geometry.attributes.normal;
    const v = new THREE.Vector3();

    const component = a =>
      Math.sign(a) * Math.max(0, Math.abs(a) - 1 / n - 0.000001);

    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i) * 2;
      const y = pos.getY(i) * 2;
      const z = pos.getZ(i) * 2;

      v.set(component(x), component(y), component(z)).normalize();

      pos.setXYZ(
        i,
        Math.sign(x) * (width / 2 - r) + v.x * r,
        Math.sign(y) * (height / 2 - r) + v.y * r,
        Math.sign(z) * (depth / 2 - r) + v.z * r
      );
      normal.setXYZ(i, v.x, v.y, v.z);
    }

    pos.needsUpdate = true;
    normal.needsUpdate = true;
    geometry.computeBoundingBox();
    geometry.computeBoundingSphere();
    return geometry;
  }

  // 가구의 기준점은 도면상 회색 상자의 왼쪽 아래 모서리다.
  function furniture(name, x, y, width, depth, build) {
    const group = new THREE.Group();
    group.name = name;
    group.position.set(x * mm, 0, -y * mm);
    scene.add(group);

    let index = 0;

    function part(mat, x0, x1, y0, y1, bottom, top, radius = 0) {
      const geometry = roundedBoxGeometry(
        (x1 - x0) * mm,
        (top - bottom) * mm,
        (y1 - y0) * mm,
        radius * mm
      );

      const mesh = new THREE.Mesh(geometry, mat);
      mesh.name = `part_${index++}`;
      mesh.position.set(
        (x0 + x1) * 0.5 * mm,
        (bottom + top) * 0.5 * mm,
        -(y0 + y1) * 0.5 * mm
      );
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      group.add(mesh);

      if (bottom === 0) {
        contacts.push([
          rectangle(x + x0, x + x1, y + y0, y + y1),
          0.75
        ]);
      }
      return mesh;
    }

    build(part, width, depth, group);
    return group;
  }

  // 조리대 2600 × 600
  furniture("item_counter", 180, 180, 2600, 600, (p, w, d) => {
    p(recessed, 35, w - 35, 25, 525, 0, 100);
    p(oak, 5, w - 5, 5, 553, 100, 855, 5);
    p(stone, 0, w, 0, d, 855, 900, 9);

    const bay = w / 5;
    for (let i = 0; i < 5; i++) {
      const a = i * bay + 4;
      const b = (i + 1) * bay - 4;
      const mid = (a + b) / 2;

      if (i === 0 || i === 3) {
        for (let j = 0; j < 3; j++) {
          const bottom = 108 + j * 248;
          p(lightOak, a, b, 553, 575, bottom, bottom + 240, 4);
          p(brass, mid - 72, mid + 72, 575, 592,
            bottom + 188, bottom + 200, 4);
        }
      } else {
        p(lightOak, a, b, 553, 575, 108, 844, 4);
        p(brass, mid - 72, mid + 72, 575, 592, 785, 797, 4);
      }
    }
  });

  // 식탁 1400 × 850
  furniture("item_table", 1300, 1700, 1400, 850, (p, w, d) => {
    for (const x of [85, w - 155]) {
      for (const y of [75, d - 145]) {
        p(darkOak, x, x + 70, y, y + 70, 0, 705, 9);
      }
    }
    p(oak, 100, w - 100, 91, 126, 595, 710, 4);
    p(oak, 100, w - 100, d - 126, d - 91, 595, 710, 4);
    p(oak, 100, 135, 100, d - 100, 595, 710, 4);
    p(oak, w - 135, w - 100, 100, d - 100, 595, 710, 4);
    p(lightOak, 0, w, 0, d, 705, 755, 22);
  });

  // 냉장고 750 × 800
  furniture("item_fridge", 180, 2550, 750, 800, (p, w, d) => {
    p(charcoal, 42, w - 42, 65, d - 35, 0, 85, 8);
    p(steel, 0, w, 83, d, 65, 1870, 22);
    p(charcoal, 8, w - 8, 68, 95, 78, 1850, 5);
    p(fridgeWhite, 2, w - 2, 28, 85, 80, 640, 18);
    p(fridgeWhite, 2, w - 2, 28, 85, 653, 1865, 18);
    p(steel, 40, w - 40, 0, 29, 580, 604, 9);
    p(steel, 40, 63, 0, 29, 715, 1170, 9);
  });

  // 신발장 800 × 400
  furniture("item_shoes", 4150, 2950, 800, 400, (p, w, d) => {
    p(darkOak, 32, w - 32, 50, d - 15, 0, 75, 4);
    p(oak, 0, w, 32, d, 75, 1025, 6);
    for (let i = 0; i < 3; i++) {
      const h = 84 + 310 * i;
      p(cream, 6, w - 6, 12, 34, h, h + 300, 4);
      p(brass, 330, 470, 0, 14, h + 247, h + 259, 3);
    }
    p(lightOak, 0, w, 0, d, 1025, 1055, 7);
  });

  // 욕조 1600 × 750. 외벽, 테두리, 내부 곡면과 바닥을 연결한다.
  furniture("item_bath", 8820, 180, 1600, 750, (p, w, d, group) => {
    const vertices = [];
    const indices = [];
    const steps = 10;
    const ringSize = 4 * (steps + 1);

    function ring(insetX, insetY, radius, height) {
      const x0 = insetX;
      const x1 = w - insetX;
      const y0 = insetY;
      const y1 = d - insetY;

      const corners = [
        [x1 - radius, y0 + radius, -Math.PI / 2],
        [x1 - radius, y1 - radius, 0],
        [x0 + radius, y1 - radius, Math.PI / 2],
        [x0 + radius, y0 + radius, Math.PI]
      ];

      for (const [cx, cy, start] of corners) {
        for (let i = 0; i <= steps; i++) {
          const angle = start + Math.PI * 0.5 * i / steps;
          vertices.push(
            (cx + Math.cos(angle) * radius) * mm,
            height * mm,
            -(cy + Math.sin(angle) * radius) * mm
          );
        }
      }
    }

    const profile = [
      [25, 25, 90, 0],
      [8, 8, 95, 20],
      [0, 0, 100, 65],
      [0, 0, 100, 530],
      [3, 3, 100, 550],
      [15, 15, 100, 565],
      [72, 72, 125, 565],
      [87, 87, 130, 554],
      [95, 95, 135, 529],
      [130, 120, 155, 265],
      [170, 145, 165, 178],
      [205, 165, 170, 150],
      [235, 180, 170, 145]
    ];

    for (const args of profile) ring(...args);

    for (let k = 0; k < profile.length - 1; k++) {
      for (let i = 0; i < ringSize; i++) {
        const a = k * ringSize + i;
        const b = k * ringSize + (i + 1) % ringSize;
        const c = b + ringSize;
        const e = a + ringSize;
        indices.push(a, b, c, a, c, e);
      }
    }

    const basinCenter = vertices.length / 3;
    vertices.push(w * mm / 2, 145 * mm, -d * mm / 2);
    const bottomCenter = vertices.length / 3;
    vertices.push(w * mm / 2, 0, -d * mm / 2);

    const last = (profile.length - 1) * ringSize;
    for (let i = 0; i < ringSize; i++) {
      const j = (i + 1) % ringSize;
      indices.push(basinCenter, last + i, last + j);
      indices.push(bottomCenter, j, i);
    }

    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute(
      "position",
      new THREE.Float32BufferAttribute(vertices, 3)
    );
    geometry.setIndex(indices);
    geometry.computeVertexNormals();

    const tub = new THREE.Mesh(geometry, porcelain);
    tub.name = "basin";
    tub.castShadow = true;
    tub.receiveShadow = true;
    group.add(tub);

    contacts.push([rectangle(8845, 10395, 205, 905), 0.7]);
  });

  // 소파 1700 × 850
  furniture("item_sofa", 4400, 5300, 1700, 850, (p, w, d) => {
    for (const x of [95, w - 155]) {
      for (const y of [92, d - 152]) {
        p(walnut, x, x + 60, y, y + 60, 0, 155, 12);
      }
    }
    p(darkGreen, 14, w - 14, 12, d - 12, 135, 325, 45);
    p(green, 0, 165, 0, d, 215, 650, 65);
    p(green, w - 165, w, 0, d, 215, 650, 65);
    p(green, 105, w - 105, 666, d, 250, 815, 65);

    for (let i = 0; i < 2; i++) {
      const a = 163 + i * 687;
      p(sage, a, a + 684, 5, 660, 306, 463, 51);
      p(green, a, a + 684, 528, 766, 445, 845, 81);
    }
  });

  // 작업대 1600 × 700
  furniture("item_bench", 180, 3450, 1600, 700, (p, w, d) => {
    for (const x of [35, w - 95]) {
      for (const y of [34, d - 94]) {
        p(charcoal, x, x + 60, y, y + 60, 0, 850, 5);
      }
    }
    p(charcoal, 45, w - 45, 48, 88, 740, 850, 3);
    p(charcoal, 45, w - 45, d - 88, d - 48, 740, 850, 3);
    p(benchGreen, 103, 595, 48, 630, 125, 825, 9);
    for (let i = 0; i < 4; i++) {
      const h = 137 + i * 169;
      p(green, 110, 588, 630, 654, h, h + 159, 4);
      p(steel, 258, 440, 654, 672, h + 110, h + 123, 4);
    }
    p(charcoal, 605, w - 80, 50, 90, 185, 234, 4);
    p(oak, 0, w, 0, d, 850, 910, 10);
  });

  // 책상 1500 × 650
  furniture("item_desk", 180, 8170, 1500, 650, (p, w, d) => {
    p(darkOak, 44, 445, 58, 604, 0, 65, 5);
    p(oak, 28, 462, 43, 620, 65, 705, 6);
    for (let i = 0; i < 3; i++) {
      const h = 77 + i * 207;
      p(lightOak, 35, 455, 20, 45, h, h + 198, 4);
      p(brass, 185, 305, 5, 22, h + 145, h + 156, 3);
    }
    for (const y of [50, d - 100]) {
      p(darkOak, w - 90, w - 40, y, y + 50, 0, 710, 7);
    }
    p(oak, 450, w - 55, d - 80, d - 48, 545, 715, 4);
    p(lightOak, 0, w, 0, d, 705, 750, 13);
  });

  // 책장 1500 × 400
  furniture("item_shelf", 1920, 8420, 1500, 400, (p, w, d) => {
    p(darkOak, 20, w - 20, 25, d - 5, 0, 80, 3);
    p(walnut, 0, w, d - 17, d, 75, 2095, 2);
    p(oak, 0, 32, 0, d, 75, 2100, 3);
    p(oak, w - 32, w, 0, d, 75, 2100, 3);
    p(oak, 735, 765, 0, d - 17, 80, 2080, 3);
    for (const h of [75, 408, 741, 1074, 1407, 1740, 2070]) {
      p(lightOak, 0, w, 0, d, h, h + 30, 3);
    }
  });

  // 침대 2000 × 1700. 머리판은 동쪽 벽에 붙는다.
  furniture("item_bed", 8420, 6800, 2000, 1700, (p, w, d) => {
    p(darkOak, 75, w - 65, 75, d - 75, 0, 175, 20);
    p(oak, 0, w, 0, d, 155, 325, 28);
    p(fabric, 1885, w, 0, d, 240, 1010, 50);
    p(white, 15, 1890, 20, d - 20, 311, 555, 63);
    p(linen, 20, 1880, 18, d - 18, 465, 580, 48);

    p(duvet, 0, 1440, 0, d, 500, 665, 71);
    p(linen, 1325, 1475, 8, d - 8, 572, 688, 42);
    p(blanket, 94, 454, 0, d, 600, 694, 38);

    p(white, 1465, 1867, 90, 824, 565, 753, 91);
    p(white, 1465, 1867, 876, 1610, 565, 753, 91);
  });

  // 옷장 1800 × 600
  furniture("item_wardrobe", 6280, 9020, 1800, 600, (p, w, d) => {
    p(darkOak, 28, w - 28, 55, d - 10, 0, 90, 4);
    p(oak, 0, w, 40, d, 85, 2240, 6);
    p(lightOak, 0, w, 0, d, 2230, 2270, 5);

    for (let i = 0; i < 4; i++) {
      const a = i * 450 + 4;
      const b = (i + 1) * 450 - 4;
      p(cream, a, b, 17, 43, 95, 2228, 4);
      const handleX = i % 2 === 0 ? b - 45 : a + 45;
      p(brass, handleX - 6, handleX + 6, 0, 19, 880, 1250, 5);
    }
  });

  // 실내 바닥 무늬. 도면 좌표와 같은 방향으로 텍스처를 그린다.
  function makeFloorMaterial() {
    const fallback = material(0xd3b998, 0.88);
    if (typeof document === "undefined") return fallback;

    const canvas = document.createElement("canvas");
    canvas.width = 2120;
    canvas.height = 1960;
    const ctx = canvas.getContext("2d");
    if (!ctx) return fallback;

    const scale = 0.2;
    ctx.setTransform(scale, 0, 0, -scale, 0, canvas.height);

    let seed = 17391;
    function random() {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return seed / 4294967296;
    }

    function path(points) {
      ctx.beginPath();
      ctx.moveTo(points[0][0], points[0][1]);
      for (let i = 1; i < points.length; i++) {
        ctx.lineTo(points[i][0], points[i][1]);
      }
      ctx.closePath();
    }

    ctx.fillStyle = "#ac9275";
    ctx.fillRect(0, 0, 10600, 9800);

    const boardDepth = 160;
    for (let row = 0; row * boardDepth < 9800; row++) {
      const y = row * boardDepth;
      let x = -(row % 3) * 510;

      while (x < 10600) {
        const length = 1450 + random() * 480;
        const tone = Math.floor(random() * 13) - 6;
        ctx.fillStyle = `rgb(${215 + tone},${190 + tone},${156 + tone})`;
        ctx.fillRect(x + 1.5, y + 1.5, length - 3, boardDepth - 3);

        ctx.lineWidth = 1.6;
        for (let i = 0; i < 5; i++) {
          const gy = y + 12 + random() * (boardDepth - 24);
          ctx.strokeStyle = random() > 0.5
            ? "rgba(108,70,38,0.12)"
            : "rgba(255,246,218,0.21)";
          ctx.beginPath();
          ctx.moveTo(x + 8, gy);
          ctx.bezierCurveTo(
            x + length * 0.28, gy + random() * 16 - 8,
            x + length * 0.72, gy + random() * 16 - 8,
            x + length - 8, gy + random() * 8 - 4
          );
          ctx.stroke();
        }
        x += length;
      }
    }

    function tiles(polygon, tileSize, base, grout) {
      ctx.save();
      path(polygon);
      ctx.clip();
      ctx.fillStyle = grout;
      ctx.fillRect(0, 0, 10600, 9800);

      for (let y = 0; y < 3500; y += tileSize) {
        for (let x = 3900; x < 10600; x += tileSize) {
          const t = Math.floor(random() * 7) - 3;
          ctx.fillStyle =
            `rgb(${base[0] + t},${base[1] + t},${base[2] + t})`;
          ctx.fillRect(x + 2, y + 2, tileSize - 4, tileSize - 4);
        }
      }
      ctx.restore();
    }

    tiles(
      [[4100, 0], [7000, 0], [8200, 3400], [4100, 3400]],
      600,
      [211, 207, 196],
      "#aaa69c"
    );

    tiles(
      [[7000, 0], [10600, 0], [10600, 3400], [8200, 3400], [7000, 90]],
      400,
      [194, 207, 205],
      "#99aaa9"
    );

    // 벽과 바닥이 만나는 부분의 부드러운 접촉 음영.
    ctx.lineJoin = "round";
    for (const [polygon, strength] of contacts) {
      path(polygon);
      for (const [width, alpha] of [
        [170, 0.018],
        [110, 0.023],
        [68, 0.032],
        [36, 0.043],
        [15, 0.055]
      ]) {
        ctx.lineWidth = width;
        ctx.strokeStyle = `rgba(60,43,28,${alpha * strength})`;
        ctx.stroke();
      }
    }

    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.wrapS = THREE.ClampToEdgeWrapping;
    texture.wrapT = THREE.ClampToEdgeWrapping;
    texture.repeat.set(1 / 10.6, 1 / 9.8);
    texture.anisotropy = 8;

    return new THREE.MeshStandardMaterial({
      map: texture,
      color: 0xffffff,
      roughness: 0.86
    });
  }

  // 외곽선에 맞춘 단일 바닥 슬래브. 윗면 높이는 정확히 0이다.
  const footprint = [
    [0, 0],
    [10600, 0],
    [10600, 9800],
    [6100, 9800],
    [6100, 7200],
    [3600, 7200],
    [3600, 9000],
    [0, 9000]
  ];

  const floor = prism(
    scene,
    "floor",
    footprint,
    -120,
    0,
    makeFloorMaterial(),
    slabSide
  );
  floor.castShadow = false;

  // 지붕과 천장은 생략하여 위에서도 실내를 볼 수 있게 한다.
  const ambient = new THREE.HemisphereLight(0xfff9ee, 0xd6d4cc, 1.85);
  ambient.name = "ambient_daylight";
  scene.add(ambient);

  const daylight = new THREE.DirectionalLight(0xfff2db, 1.75);
  daylight.name = "daylight";
  daylight.position.set(-3, 11, 4);
  daylight.target.position.set(5.3, 0, -4.9);
  daylight.castShadow = true;
  daylight.shadow.mapSize.set(2048, 2048);
  daylight.shadow.camera.left = -8.5;
  daylight.shadow.camera.right = 8.5;
  daylight.shadow.camera.top = 8.5;
  daylight.shadow.camera.bottom = -8.5;
  daylight.shadow.camera.near = 0.1;
  daylight.shadow.camera.far = 35;
  daylight.shadow.normalBias = 0.012;
  daylight.shadow.bias = -0.00015;
  daylight.shadow.camera.updateProjectionMatrix();
  scene.add(daylight, daylight.target);

  const fill = new THREE.DirectionalLight(0xe3efff, 0.65);
  fill.name = "soft_fill";
  fill.position.set(12, 8, -12);
  fill.target.position.set(5.3, 0, -4.9);
  scene.add(fill, fill.target);

  return scene;
}
