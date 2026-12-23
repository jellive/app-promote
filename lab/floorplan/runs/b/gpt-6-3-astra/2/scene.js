export function createScene(THREE) {
  const scene = new THREE.Scene();
  const mm = 0.001;
  const H = 2600;
  const HEAD = 2100;
  const SILL = 900;

  // 평면도 좌표와 치수는 모두 mm 단위로 계산한다.
  // 평면도 (x, y)는 장면의 (x, 높이, -y)에 대응한다.
  const architecture = new THREE.Group();
  architecture.name = "architecture";
  scene.add(architecture);

  const furniture = new THREE.Group();
  furniture.name = "furniture";
  scene.add(furniture);

  const wallFootprints = [];
  const itemFootprints = [];

  // 재질과 무늬
  let seed = 73129;
  function random() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  }

  function canvasTexture(w, h, draw) {
    if (typeof document === "undefined") return null;
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;

    draw(ctx, w, h);

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.anisotropy = 8;
    return tex;
  }

  function material(color, roughness = 0.78, metalness = 0, map = null) {
    return new THREE.MeshStandardMaterial({
      color,
      roughness,
      metalness,
      map
    });
  }

  const grain = canvasTexture(1024, 256, (c, w, h) => {
    c.fillStyle = "#faf7f1";
    c.fillRect(0, 0, w, h);

    for (let i = 0; i < 650; i++) {
      const y = random() * h;
      const amplitude = 0.4 + random() * 3.5;
      const phase = random() * Math.PI * 2;

      c.beginPath();
      for (let x = 0; x <= w; x += 8) {
        const v = y + amplitude * Math.sin(x * 0.012 + phase)
          + 0.6 * Math.sin(x * 0.038 + phase);
        if (x === 0) c.moveTo(x, v);
        else c.lineTo(x, v);
      }

      c.strokeStyle = `rgba(121,83,45,${0.015 + random() * 0.055})`;
      c.lineWidth = 0.35 + random() * 1.3;
      c.stroke();
    }
  });

  const wallMat = material(0xeeeae1, 0.92);
  const wallCap = material(0xb9b1a4, 0.88);
  const floorEdge = material(0x978776, 0.9);

  const oak = material(0xd6ae7f, 0.68, 0, grain);
  const paleOak = material(0xe4c49a, 0.72, 0, grain);
  const walnut = material(0x916543, 0.68, 0, grain);
  const darkWood = material(0x684936, 0.72, 0, grain);
  const ivory = material(0xf4efe4, 0.85);
  const linen = material(0xe9e1d2, 0.95);
  const sage = material(0x92a99b, 0.92);
  const sageDark = material(0x718d7f, 0.9);
  const sofaFabric = material(0x52756d, 0.94);
  const sofaLight = material(0x64877d, 0.96);
  const sofaDark = material(0x3f5f58, 0.92);
  const cabinetWhite = material(0xe8e6dd, 0.66);
  const kitchenGreen = material(0x83998c, 0.72);
  const stone = material(0xe5dfd2, 0.48);
  const dark = material(0x393b39, 0.58, 0.24);
  const brass = material(0xb79860, 0.38, 0.65);
  const steel = material(0xc2c9ca, 0.34, 0.46);
  const steelDark = material(0x858f91, 0.38, 0.5);
  const ceramic = material(0xf5f6f2, 0.26);
  const ceramicInner = material(0xe0ebe8, 0.32);

  // 평면 다각형을 지정한 두 높이 사이에서 수직으로 돌출한다.
  function prism(parent, name, points, bottom, top, cap, side) {
    const shape = new THREE.Shape();
    shape.moveTo(points[0][0] * mm, points[0][1] * mm);

    for (let i = 1; i < points.length; i++) {
      shape.lineTo(points[i][0] * mm, points[i][1] * mm);
    }
    shape.closePath();

    const geometry = new THREE.ExtrudeGeometry(shape, {
      depth: (top - bottom) * mm,
      steps: 1,
      bevelEnabled: false
    });

    geometry.translate(0, 0, bottom * mm);
    geometry.rotateX(-Math.PI / 2);

    const mesh = new THREE.Mesh(geometry, [cap, side]);
    mesh.name = name;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  }

  let wallNumber = 0;

  function wallPolygon(points, bottom = 0, top = H) {
    if (top <= bottom) return;
    if (bottom === 0) wallFootprints.push(points);

    return prism(
      architecture,
      "wall_" + (++wallNumber),
      points,
      bottom,
      top,
      wallCap,
      wallMat
    );
  }

  function wallBox(x0, y0, x1, y1, bottom = 0, top = H) {
    if (x1 <= x0 || y1 <= y0) return;
    return wallPolygon([
      [x0, y0],
      [x1, y0],
      [x1, y1],
      [x0, y1]
    ], bottom, top);
  }

  // openings의 각 원소는 [시작점, 끝점, 개구부 하단 높이]이다.
  // 하단 높이가 0이면 문, 900이면 창이다.
  function wallRun(x0, y0, x1, y1, openings = []) {
    const horizontal = x1 - x0 > y1 - y0;
    const start = horizontal ? x0 : y0;
    const end = horizontal ? x1 : y1;

    function section(a, b, low = 0, high = H) {
      if (b <= a || high <= low) return;
      if (horizontal) {
        wallBox(a, y0, b, y1, low, high);
      } else {
        wallBox(x0, a, x1, b, low, high);
      }
    }

    let cursor = start;

    for (const [a, b, sill = 0] of openings) {
      section(cursor, a);

      if (sill > 0) section(a, b, 0, sill);
      section(a, b, HEAD, H);

      cursor = b;
    }

    section(cursor, end);
  }

  // 비스듬한 안벽은 중심선에 수직인 방향의 두께가 140mm이다.
  // 두 끝은 맞닿은 벽의 안쪽 면에 맞춰 자른다.
  function diagonalWall(xa, ya, xb, yb, yMin, yMax) {
    const slope = (xb - xa) / (yb - ya);
    const halfWidth = 70 * Math.hypot(1, slope);
    const centerX = y => xa + (y - ya) * slope;

    const a = centerX(yMin);
    const b = centerX(yMax);

    wallPolygon([
      [a - halfWidth, yMin],
      [a + halfWidth, yMin],
      [b + halfWidth, yMax],
      [b - halfWidth, yMax]
    ]);
  }

  // ────────────────────────────────────
  // 바깥벽 240mm
  // 전체 크기 14200 × 7600
  // 오른쪽 아래가 들어간 ㄱ자 외곽
  // ────────────────────────────────────

  // 남쪽 외벽과 현관 출입구
  wallRun(0, 0, 8600, 240, [
    [5200, 6200, 0]
  ]);

  // 현관 오른쪽 외벽
  wallRun(8360, 240, 8600, 2040);

  // 창고와 욕실 아래쪽 외벽
  wallRun(8600, 1800, 14200, 2040);

  // 동쪽 외벽과 욕실 창
  wallRun(13960, 2040, 14200, 7360, [
    [2700, 3400, SILL]
  ]);

  // 북쪽 외벽과 거실·부엌 창
  wallRun(0, 7360, 14200, 7600, [
    [5900, 8200, SILL],
    [11400, 12900, SILL]
  ]);

  // 서쪽 외벽과 작은방·침실 창
  wallRun(0, 240, 240, 7360, [
    [1500, 2800, SILL],
    [5200, 6600, SILL]
  ]);

  // ────────────────────────────────────
  // 안벽 140mm
  // ────────────────────────────────────

  // 중심선 y = 4200인 가로 벽
  wallRun(240, 4130, 13960, 4270, [
    [1300, 2150, 0],
    [5900, 7000, 0],
    [10200, 11100, 0],
    [12500, 13300, 0]
  ]);

  // 침실과 거실 사이
  wallRun(4630, 4270, 4770, 7360, [
    [5300, 6200, 0]
  ]);

  // 현관과 창고 사이
  wallRun(8410, 2040, 8550, 4130, [
    [2700, 3500, 0]
  ]);

  // 창고와 욕실 사이
  wallRun(11530, 2040, 11670, 4130);

  // 작은방과 현관 사이의 경사 벽
  diagonalWall(3000, 120, 3900, 4200, 240, 4130);

  // 거실과 부엌 사이의 경사 벽
  diagonalWall(9700, 4200, 8900, 7480, 4270, 7360);

  // ────────────────────────────────────
  // 가구 공통 형상
  // ────────────────────────────────────

  // 모서리를 둥글게 만들면서 원래의 외곽 치수를 유지한다.
  function boxGeometry(width, height, depth, radius = 0) {
    const w = width * mm;
    const h = height * mm;
    const d = depth * mm;

    const r = Math.min(
      radius * mm,
      w * 0.499,
      h * 0.499,
      d * 0.499
    );

    const segments = r > 0 ? 7 : 1;
    const g = new THREE.BoxGeometry(
      2, 2, 2, segments, segments, segments
    );

    const pos = g.attributes.position;
    const normal = g.attributes.normal;
    const uv = g.attributes.uv;
    const n = new THREE.Vector3();

    function cornerComponent(v) {
      return Math.sign(v) *
        Math.max(0, (Math.round(Math.abs(v) * 7) - 1) / 6);
    }

    for (let i = 0; i < pos.count; i++) {
      const a = pos.getX(i);
      const b = pos.getY(i);
      const c = pos.getZ(i);

      const nx = normal.getX(i);
      const ny = normal.getY(i);

      let x, y, z;

      if (r > 0) {
        n.set(
          cornerComponent(a),
          cornerComponent(b),
          cornerComponent(c)
        ).normalize();

        x = Math.sign(a) * (w / 2 - r) + n.x * r;
        y = Math.sign(b) * (h / 2 - r) + n.y * r;
        z = Math.sign(c) * (d / 2 - r) + n.z * r;

        normal.setXYZ(i, n.x, n.y, n.z);
      } else {
        x = a * w / 2;
        y = b * h / 2;
        z = c * d / 2;
      }

      pos.setXYZ(i, x, y, z);

      let u, v;
      if (Math.abs(ny) > 0.5) {
        u = x;
        v = z;
      } else {
        u = Math.abs(nx) > 0.5 ? z : x;
        v = y;
        if (height > Math.max(width, depth)) {
          const t = u;
          u = v;
          v = t;
        }
      }

      uv.setXY(i, u * 0.8 + 0.5, v * 2 + 0.5);
    }

    pos.needsUpdate = true;
    normal.needsUpdate = true;
    uv.needsUpdate = true;
    g.computeBoundingBox();
    g.computeBoundingSphere();
    return g;
  }

  // 가구의 경계는 평면도 기준 (x0,y0) ~ (x1,y1)이다.
  // 가구 내부 좌표는 왼쪽 뒤 아래 모서리에서 시작한다.
  // 내부 +X는 오른쪽, +Y는 위, +Z는 가구의 앞쪽이다.
  function item(name, x0, y0, x1, y1, facing = "S") {
    const group = new THREE.Group();
    group.name = name;

    let width = x1 - x0;
    let depth = y1 - y0;

    switch (facing) {
      case "N":
        group.position.set(x1 * mm, 0, -y0 * mm);
        group.rotation.y = Math.PI;
        break;

      case "E":
        group.position.set(x0 * mm, 0, -y0 * mm);
        group.rotation.y = Math.PI / 2;
        [width, depth] = [depth, width];
        break;

      case "W":
        group.position.set(x1 * mm, 0, -y1 * mm);
        group.rotation.y = -Math.PI / 2;
        [width, depth] = [depth, width];
        break;

      default:
        group.position.set(x0 * mm, 0, -y1 * mm);
    }

    furniture.add(group);
    itemFootprints.push([x0, y0, x1, y1, name]);

    function add(mat, x, y, z, w, h, d, radius = 0) {
      const mesh = new THREE.Mesh(
        boxGeometry(w, h, d, radius),
        mat
      );

      mesh.position.set(
        (x + w / 2) * mm,
        (y + h / 2) * mm,
        (z + d / 2) * mm
      );

      mesh.castShadow = true;
      mesh.receiveShadow = true;
      group.add(mesh);
      return mesh;
    }

    return { group, add, w: width, d: depth };
  }

  function legs(f, mat, insetX, insetZ, size, height) {
    const { add, w, d } = f;
    for (const x of [insetX, w - insetX - size]) {
      for (const z of [insetZ, d - insetZ - size]) {
        add(mat, x, 0, z, size, height, size, 6);
      }
    }
  }

  function cabinet(f, height, count, body, front, top, handles = true) {
    const { add, w, d } = f;
    const plinth = 78;
    const topH = 32;
    const gap = 4;
    const doorW = (w - gap * (count + 1)) / count;
    const doorH = height - plinth - topH - 8;

    add(darkWood, 35, 0, 25, w - 70, plinth, d - 85, 4);
    add(body, 0, plinth, 0, w, height - plinth - topH, d - 38, 5);
    add(top, 0, height - topH, 0, w, topH, d, 6);

    for (let i = 0; i < count; i++) {
      const x = gap + i * (doorW + gap);

      add(
        front, x, plinth + 4, d - 38,
        doorW, doorH, 24, 4
      );

      if (handles) {
        const handleX = i % 2 === 0
          ? x + doorW - 42
          : x + 28;

        const handleH = Math.min(240, doorH * 0.32);
        const handleY = plinth + (doorH - handleH) * 0.57;

        add(
          brass, handleX, handleY, d - 14,
          12, handleH, 14, 4
        );
      }
    }
  }

  function openShelf(f, height, levels, mat, backing, thickness = 24) {
    const { add, w, d } = f;
    const t = thickness;

    add(backing, 0, 0, 0, w, height, 16, 2);
    add(mat, 0, 0, 16, t, height, d - 16, 3);
    add(mat, w - t, 0, 16, t, height, d - 16, 3);

    for (let i = 0; i <= levels; i++) {
      const y = i * (height - t) / levels;
      add(mat, t, y, 16, w - 2 * t, t, d - 16, 3);
    }
  }

  // ────────────────────────────────────
  // 침실
  // ────────────────────────────────────

  // 침대 2000 × 1600
  {
    const f = item("item_bed", 240, 5200, 2240, 6800, "E");
    const { add, w, d } = f;

    add(darkWood, 60, 0, 60, w - 120, 135, d - 120, 15);
    add(oak, 0, 125, 0, w, 175, d, 35);

    // 머리판의 높이는 창턱보다 낮게 둔다.
    add(oak, 0, 0, 0, w, 855, 85, 28);
    add(linen, 35, 340, 85, w - 70, 470, 55, 25);

    add(ivory, 14, 300, 105, w - 28, 235, 1880, 85);

    // 베개
    add(ivory, 78, 530, 160, 690, 145, 405, 70);
    add(ivory, 832, 530, 160, 690, 145, 405, 70);

    // 이불과 접힌 끝단
    add(sage, 5, 505, 575, 1590, 130, 1415, 62);
    add(sageDark, 8, 565, 595, 1584, 105, 220, 45);
    add(linen, 18, 624, 605, 1564, 46, 65, 20);
  }

  // 옷장 2230 × 600
  {
    const f = item("item_wardrobe", 2400, 6760, 4630, 7360);
    cabinet(f, 2280, 4, oak, cabinetWhite, paleOak);
  }

  // ────────────────────────────────────
  // 작은방
  // ────────────────────────────────────

  // 책상 1400 × 650
  {
    const f = item("item_desk", 240, 240, 1640, 890, "N");
    const { add, w, d } = f;

    add(paleOak, 0, 710, 0, w, 40, d, 12);

    add(oak, 20, 0, 25, 42, 710, d - 50, 5);
    add(oak, 62, 535, 25, w - 124, 175, 25, 3);

    add(darkWood, 997, 0, 45, 350, 60, 525, 5);
    add(oak, 980, 60, 25, 400, 650, 565, 6);

    for (let i = 0; i < 3; i++) {
      const y = 65 + i * 214;
      add(cabinetWhite, 985, y, 590, 390, 207, 30, 5);
      add(walnut, 1115, y + 166, 620, 130, 12, 14, 4);
    }
  }

  // 책장 1200 × 400
  {
    const f = item("item_shelf", 2350, 3730, 3550, 4130);
    openShelf(f, 1830, 5, paleOak, walnut, 26);

    for (let i = 0; i < 5; i++) {
      const step = (1830 - 26) / 5;
      f.add(
        paleOak, 588, 26 + i * step, 16,
        24, step - 26, 384, 2
      );
    }
  }

  // ────────────────────────────────────
  // 현관과 창고
  // ────────────────────────────────────

  // 신발장 1400 × 400
  {
    const f = item("item_shoes", 6960, 240, 8360, 640, "N");
    cabinet(f, 980, 4, oak, ivory, oak, false);

    for (let i = 0; i < 4; i++) {
      const x = 4 + i * 349;
      f.add(walnut, x + 93, 873, 386, 158, 13, 14, 4);
    }
  }

  // 선반 1500 × 450
  {
    const f = item("item_rack", 8550, 2040, 10050, 2490, "N");
    openShelf(f, 1510, 4, oak, darkWood, 28);

    for (let i = 0; i < 4; i++) {
      const step = (1510 - 28) / 4;
      f.add(
        oak, 738, 28 + i * step, 16,
        24, step - 28, 434, 3
      );
    }
  }

  // ────────────────────────────────────
  // 욕실
  // ────────────────────────────────────

  // 욕조 1600 × 750
  {
    const f = item("item_bath", 11670, 2040, 13270, 2790, "N");
    const { group, w, d } = f;

    // 외벽, 둥근 테두리, 오목한 내부와 바닥을 하나로 연결한다.
    const profiles = [
      [24,   0,  68],
      [18,  24,  72],
      [12, 465,  78],
      [ 0, 510,  84],
      [ 0, 546,  84],
      [ 7, 560,  82],
      [20, 566,  80],
      [70, 566, 118],
      [86, 560, 128],
      [96, 545, 134],
      [106, 510, 140],
      [130, 225, 150],
      [147, 175, 155],
      [170, 144, 158],
      [192, 130, 154],
      [210, 126, 148]
    ];

    const positions = [];
    const indices = [];
    const steps = 12;
    const ringSize = 4 * (steps + 1);

    function ring(inset, height, radius) {
      const x0 = inset;
      const x1 = w - inset;
      const z0 = inset;
      const z1 = d - inset;
      const r = Math.min(radius, (z1 - z0) * 0.5);

      const corners = [
        [x1 - r, z1 - r, 0],
        [x0 + r, z1 - r, Math.PI / 2],
        [x0 + r, z0 + r, Math.PI],
        [x1 - r, z0 + r, Math.PI * 1.5]
      ];

      for (const [cx, cz, start] of corners) {
        for (let i = 0; i <= steps; i++) {
          const a = start + i * Math.PI / (2 * steps);
          positions.push(
            (cx + Math.cos(a) * r) * mm,
            height * mm,
            (cz + Math.sin(a) * r) * mm
          );
        }
      }
    }

    for (const profile of profiles) ring(...profile);

    for (let j = 0; j < profiles.length - 1; j++) {
      const lower = j * ringSize;
      const upper = lower + ringSize;

      for (let i = 0; i < ringSize; i++) {
        const next = (i + 1) % ringSize;
        indices.push(
          lower + i, upper + i, lower + next,
          lower + next, upper + i, upper + next
        );
      }
    }

    const centerBottom = positions.length / 3;
    positions.push(w * mm / 2, 0, d * mm / 2);

    const centerInside = positions.length / 3;
    positions.push(w * mm / 2, 126 * mm, d * mm / 2);

    const last = (profiles.length - 1) * ringSize;

    for (let i = 0; i < ringSize; i++) {
      const next = (i + 1) % ringSize;
      indices.push(i, next, centerBottom);
      indices.push(last + i, centerInside, last + next);
    }

    const g = new THREE.BufferGeometry();
    g.setAttribute(
      "position",
      new THREE.Float32BufferAttribute(positions, 3)
    );
    g.setIndex(indices);
    g.computeVertexNormals();

    const outsideCount = 8 * ringSize * 6;
    g.addGroup(0, outsideCount, 0);
    g.addGroup(outsideCount, indices.length - outsideCount, 1);

    const bath = new THREE.Mesh(g, [ceramic, ceramicInner]);
    bath.castShadow = true;
    bath.receiveShadow = true;
    group.add(bath);
  }

  // ────────────────────────────────────
  // 거실
  // ────────────────────────────────────

  // 소파 2200 × 900
  {
    const f = item("item_sofa", 5600, 5600, 7800, 6500, "N");
    const { add, w, d } = f;

    legs(f, darkWood, 75, 65, 65, 125);

    add(sofaDark, 0, 108, 0, w, 230, d, 52);
    add(sofaFabric, 0, 250, 0, w, 535, 180, 75);

    // 양쪽 팔걸이
    add(sofaFabric, 0, 225, 50, 190, 425, 850, 80);
    add(sofaFabric, w - 190, 225, 50, 190, 425, 850, 80);

    const cushionWidth = 899;

    for (let i = 0; i < 2; i++) {
      const x = 195 + i * 911;

      add(
        sofaLight, x, 325, 215,
        cushionWidth, 175, 675, 76
      );

      add(
        sofaFabric, x, 448, 110,
        cushionWidth, 410, 205, 92
      );
    }
  }

  // TV장 1000 × 450
  {
    const f = item("item_tv", 4770, 6910, 5770, 7360);
    const { add, w, d } = f;

    legs(f, darkWood, 45, 40, 44, 110);

    add(walnut, 0, 100, 0, w, 34, d, 6);
    add(walnut, 0, 448, 0, w, 34, d, 6);

    add(darkWood, 0, 134, 0, w, 314, 22, 3);
    add(walnut, 0, 134, 22, 25, 314, d - 22, 3);
    add(walnut, w - 25, 134, 22, 25, 314, d - 22, 3);
    add(walnut, 480, 134, 22, 24, 314, d - 22, 3);

    add(oak, 28, 137, 412, 449, 308, 30, 5);
    add(brass, 195, 380, 442, 120, 12, 8, 3);
    add(oak, 504, 280, 22, 471, 22, 420, 3);
  }

  // ────────────────────────────────────
  // 부엌
  // ────────────────────────────────────

  // 조리대 3060 × 620
  {
    const f = item("item_counter", 10900, 6740, 13960, 7360);
    const { add, w, d } = f;

    add(dark, 30, 0, 20, w - 60, 100, d - 90, 4);
    add(kitchenGreen, 0, 100, 0, w, 754, d - 45, 5);
    add(stone, 0, 854, 0, w, 46, d, 9);

    const sections = 5;
    const gap = 5;
    const panelWidth = (w - (sections + 1) * gap) / sections;

    for (let i = 0; i < sections; i++) {
      const x = gap + i * (panelWidth + gap);

      if (i === 0 || i === 3) {
        for (let j = 0; j < 3; j++) {
          const y = 105 + j * 249;

          add(
            kitchenGreen, x, y, 575,
            panelWidth, 242, 27, 5
          );

          add(
            brass, x + (panelWidth - 180) / 2, y + 190, 602,
            180, 12, 15, 4
          );
        }
      } else {
        add(
          kitchenGreen, x, 105, 575,
          panelWidth, 742, 27, 5
        );

        add(
          brass, x + (panelWidth - 180) / 2, 786, 602,
          180, 12, 15, 4
        );
      }
    }
  }

  // 냉장고 850 × 800
  {
    const f = item("item_fridge", 13110, 5640, 13960, 6440, "W");
    const { add, w, d } = f;

    add(dark, 32, 0, 30, w - 64, 65, d - 90, 8);
    add(steelDark, 0, 55, 0, w, 1810, 775, 24);

    add(steel, 3, 65, 765, w - 6, 585, 63, 21);
    add(steel, 3, 663, 765, w - 6, 1198, 63, 21);

    add(dark, 18, 650, 778, w - 36, 13, 42, 3);
    add(steelDark, 45, 748, 828, 28, 470, 22, 9);
    add(steelDark, 45, 165, 828, 28, 395, 22, 9);
  }

  // 식탁 1400 × 900
  {
    const f = item("item_table", 10600, 5200, 12000, 6100);
    const { add, w, d } = f;

    legs(f, walnut, 95, 90, 75, 705);

    add(oak, 120, 615, 100, w - 240, 90, 32, 4);
    add(oak, 120, 615, d - 132, w - 240, 90, 32, 4);
    add(oak, 105, 615, 130, 32, 90, d - 260, 4);
    add(oak, w - 137, 615, 130, 32, 90, d - 260, 4);

    add(paleOak, 0, 705, 0, w, 55, d, 24);
  }

  // ────────────────────────────────────
  // 바닥
  // ────────────────────────────────────

  const floorTexture = canvasTexture(2840, 1520, (c, width, height) => {
    c.setTransform(
      width / 14200, 0,
      0, -height / 7600,
      0, height
    );

    c.fillStyle = "#c4a27b";
    c.fillRect(0, 0, 14200, 7600);

    // 밝은 오크 마루
    const plankHeight = 190;
    const tones = [
      "#dec6a6", "#e1c9a8", "#ddc3a1",
      "#e5cdad", "#d9bf9e", "#e0c7a5",
      "#e2caaa", "#dcc29f"
    ];

    for (let row = 0; row < 40; row++) {
      const y = row * plankHeight;
      let x = -random() * 1600;

      while (x < 14200) {
        const length = 1150 + random() * 820;

        c.fillStyle = tones[Math.floor(random() * tones.length)];
        c.fillRect(x + 1.7, y + 1.7, length - 3.4, plankHeight - 3.4);

        for (let i = 0; i < 15; i++) {
          const gy = y + 8 + random() * (plankHeight - 16);
          const gx = x + random() * length * 0.2;
          const end = x + length * (0.7 + random() * 0.29);

          c.beginPath();
          c.moveTo(gx, gy);
          c.bezierCurveTo(
            gx + length * 0.25, gy + random() * 9 - 4.5,
            gx + length * 0.5, gy + random() * 9 - 4.5,
            end, gy
          );
          c.strokeStyle = `rgba(114,77,43,${0.025 + random() * 0.045})`;
          c.lineWidth = 1 + random() * 2.5;
          c.stroke();
        }

        x += length;
      }
    }

    function path(points) {
      c.beginPath();
      c.moveTo(points[0][0], points[0][1]);
      for (let i = 1; i < points.length; i++) {
        c.lineTo(points[i][0], points[i][1]);
      }
      c.closePath();
    }

    function tiles(points, size, colors, grout) {
      c.save();
      path(points);
      c.clip();

      c.fillStyle = grout;
      c.fillRect(0, 0, 14200, 7600);

      for (let y = 0; y < 7600; y += size) {
        for (let x = 0; x < 14200; x += size) {
          c.fillStyle = colors[Math.floor(random() * colors.length)];
          c.fillRect(x + 3, y + 3, size - 6, size - 6);
        }
      }
      c.restore();
    }

    // 부엌 바닥
    tiles(
      [[9700, 4200], [14200, 4200], [14200, 7600],
       [8871, 7600], [8900, 7480]],
      600,
      ["#dedbd1", "#e1ded4", "#dad7ce", "#dfddd4"],
      "#b8b7ad"
    );

    // 욕실 바닥
    tiles(
      [[11600, 1920], [14200, 1920],
       [14200, 4200], [11600, 4200]],
      300,
      ["#bccbc7", "#c0cfca", "#bdcac7", "#c5d2ce"],
      "#9fafa9"
    );

    // 바닥 무늬에 벽과 가구의 부드러운 접촉 음영을 넣는다.
    c.lineJoin = "round";

    for (const points of wallFootprints) {
      path(points);
      for (const [lineWidth, alpha] of [
        [230, 0.022],
        [135, 0.032],
        [70, 0.045],
        [32, 0.065],
        [12, 0.075]
      ]) {
        c.lineWidth = lineWidth;
        c.strokeStyle = `rgba(65,49,35,${alpha})`;
        c.stroke();
      }
    }

    for (const [x0, y0, x1, y1, name] of itemFootprints) {
      const lightShadow = name === "item_table" || name === "item_desk";
      c.fillStyle = lightShadow
        ? "rgba(64,48,32,0.008)"
        : "rgba(64,48,32,0.018)";

      for (let i = 0; i < 9; i++) {
        const s = 66 - i * 17;
        c.fillRect(
          x0 - s, y0 - s,
          x1 - x0 + 2 * s,
          y1 - y0 + 2 * s
        );
      }
    }
  });

  if (floorTexture) {
    floorTexture.repeat.set(1 / 14.2, 1 / 7.6);
  }

  const floorMat = material(
    floorTexture ? 0xffffff : 0xdec6a6,
    0.82, 0, floorTexture
  );

  const floor = prism(
    architecture,
    "floor",
    [
      [0, 0],
      [8600, 0],
      [8600, 1800],
      [14200, 1800],
      [14200, 7600],
      [0, 7600]
    ],
    -100, 0,
    floorMat, floorEdge
  );

  // 바닥 윗면을 정확하게 Y = 0으로 맞춘다.
  const floorPositions = floor.geometry.attributes.position;
  for (let i = 0; i < floorPositions.count; i++) {
    if (Math.abs(floorPositions.getY(i)) < 0.00001) {
      floorPositions.setY(i, 0);
    }
  }
  floorPositions.needsUpdate = true;
  floor.geometry.computeBoundingBox();
  floor.geometry.computeBoundingSphere();
  floor.castShadow = false;

  // ────────────────────────────────────
  // 조명
  // ────────────────────────────────────

  const ambient = new THREE.HemisphereLight(
    0xfffaf0,
    0xd8d3c9,
    1.85
  );
  scene.add(ambient);

  const sunlight = new THREE.DirectionalLight(0xfff2dc, 1.65);
  sunlight.position.set(-4, 9, 5);
  scene.add(sunlight);

  const fill = new THREE.DirectionalLight(0xe3edff, 0.68);
  fill.position.set(5, 6, -4);
  scene.add(fill);

  // 위에서 집 전체와 개구부를 볼 수 있도록 천장은 생략한다.
  scene.updateMatrixWorld(true);
  return scene;
}
