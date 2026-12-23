export function createScene(THREE) {
  const scene = new THREE.Scene();

  // 모든 설계 좌표와 가구 치수는 mm 단위로 작성한다.
  const m = v => v / 1000;
  const H = 2400;
  const HEAD = 2100;
  const SILL = 900;

  const architecture = new THREE.Group();
  architecture.name = "architecture";
  scene.add(architecture);

  const furniture = new THREE.Group();
  furniture.name = "furniture";
  scene.add(furniture);

  // 재현 가능한 무늬를 위한 난수
  let seed = 37129;
  function random() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  }

  function canvasContext(w, h) {
    if (typeof document === "undefined") return null;
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    return canvas.getContext("2d");
  }

  function texture(ctx) {
    if (!ctx) return null;
    const t = new THREE.CanvasTexture(ctx.canvas);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 8;
    return t;
  }

  function material(color, roughness = 0.8, metalness = 0, map = null) {
    const options = { color, roughness, metalness };
    if (map) options.map = map;
    return new THREE.MeshStandardMaterial(options);
  }

  // 가구용 나뭇결
  function woodTexture() {
    const c = canvasContext(1024, 512);
    if (!c) return null;

    c.fillStyle = "#e3c49c";
    c.fillRect(0, 0, 1024, 512);

    for (let i = 0; i < 1100; i++) {
      const y = random() * 512;
      const amplitude = 1 + random() * 5;
      const phase = random() * Math.PI * 2;
      const frequency = 0.003 + random() * 0.006;

      c.beginPath();
      c.moveTo(0, y);
      for (let x = 0; x <= 1040; x += 16) {
        c.lineTo(
          x,
          y + Math.sin(x * frequency + phase) * amplitude
            + Math.sin(x * 0.017 + phase) * 0.65
        );
      }

      c.strokeStyle = random() < 0.58
        ? `rgba(115,68,32,${0.025 + random() * 0.07})`
        : `rgba(255,245,218,${0.035 + random() * 0.095})`;
      c.lineWidth = 0.4 + random() * 1.5;
      c.stroke();
    }

    return texture(c);
  }

  function fabricTexture() {
    const c = canvasContext(256, 256);
    if (!c) return null;

    c.fillStyle = "#ebebeb";
    c.fillRect(0, 0, 256, 256);

    for (let i = 0; i < 256; i += 2) {
      c.fillStyle = `rgba(255,255,255,${random() * 0.25})`;
      c.fillRect(i, 0, 1, 256);
      c.fillStyle = `rgba(60,60,60,${random() * 0.08})`;
      c.fillRect(0, i, 256, 1);
    }

    for (let i = 0; i < 9000; i++) {
      c.fillStyle = random() < 0.5
        ? "rgba(255,255,255,0.15)"
        : "rgba(40,40,40,0.055)";
      c.fillRect(random() * 256, random() * 256, 1, 1);
    }

    return texture(c);
  }

  const grain = woodTexture();
  const weave = fabricTexture();

  const wallMat = material(0xf2eee5, 0.93);
  const slabMat = material(0xb9aca0, 0.95);
  const oak = material(0xfff6e7, 0.62, 0, grain);
  const honey = material(0xe5c4a2, 0.65, 0, grain);
  const walnut = material(0xa47c60, 0.65, 0, grain);
  const darkWood = material(0x76533d, 0.72, 0, grain);
  const cabinetry = material(0xe1dfd3, 0.66);
  const cabinetGreen = material(0x82958a, 0.68);
  const stone = material(0xede9dd, 0.42);
  const charcoal = material(0x393d3b, 0.45, 0.12);
  const bronze = material(0x9c7950, 0.32, 0.65);
  const steel = material(0xbfc5c4, 0.33, 0.48);
  const porcelain = material(0xf8f9f6, 0.22);
  const sofaFabric = material(0x568a84, 0.95, 0, weave);
  const sofaLight = material(0x6b9a93, 0.95, 0, weave);
  const linen = material(0xfff9ea, 0.97, 0, weave);
  const bedFrame = material(0xb6a18c, 0.93, 0, weave);
  const duvet = material(0x8da9b9, 0.96, 0, weave);
  const foldedDuvet = material(0xb1c7d0, 0.97, 0, weave);

  function addMesh(parent, geometry, mat, name = "") {
    const mesh = new THREE.Mesh(geometry, mat);
    mesh.name = name;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  }

  // 평면도의 XY 다각형을 지정한 높이 구간의 입체로 변환한다.
  function prism(parent, points, bottom, top, mat, name) {
    const shape = new THREE.Shape();
    shape.moveTo(m(points[0][0]), m(points[0][1]));

    for (let i = 1; i < points.length; i++) {
      shape.lineTo(m(points[i][0]), m(points[i][1]));
    }
    shape.closePath();

    const geometry = new THREE.ExtrudeGeometry(shape, {
      depth: m(top - bottom),
      bevelEnabled: false,
      steps: 1
    });

    geometry.rotateX(-Math.PI / 2);

    const mesh = addMesh(parent, geometry, mat, name);
    mesh.position.y = m(bottom);
    return mesh;
  }

  function rectangle(x0, y0, x1, y1) {
    return [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
  }

  // 바닥 무늬를 평면도 전체에 동일한 축척으로 그린다.
  const floorScale = 0.25;
  const fc = canvasContext(2650, 2450);

  function floorPath(points) {
    fc.beginPath();
    fc.moveTo(points[0][0], points[0][1]);
    for (let i = 1; i < points.length; i++) {
      fc.lineTo(points[i][0], points[i][1]);
    }
    fc.closePath();
  }

  function tiles(points, size, base, variations, grout) {
    fc.save();
    floorPath(points);
    fc.clip();

    fc.fillStyle = grout;
    fc.fillRect(0, 0, 10600, 9800);

    for (let y = 0; y < 9800; y += size) {
      for (let x = 0; x < 10600; x += size) {
        fc.fillStyle = random() < 0.55
          ? base
          : variations[Math.floor(random() * variations.length)];
        fc.fillRect(x + 2, y + 2, size - 4, size - 4);

        for (let j = 0; j < 18; j++) {
          fc.fillStyle = "rgba(88,76,61,0.035)";
          fc.fillRect(
            x + random() * size,
            y + random() * size,
            3 + random() * 5,
            3 + random() * 4
          );
        }
      }
    }
    fc.restore();
  }

  if (fc) {
    fc.setTransform(floorScale, 0, 0, -floorScale, 0, 2450);
    fc.fillStyle = "#aa8a68";
    fc.fillRect(0, 0, 10600, 9800);

    const planks = [
      "#d9bb94", "#dfc49f", "#dbc09b",
      "#d7b991", "#e1c6a3", "#d4b58f"
    ];

    const boardWidth = 175;

    for (let row = 0; row < 57; row++) {
      const y = row * boardWidth;
      let x = -random() * 1700;

      while (x < 10600) {
        const length = 1250 + random() * 850;

        fc.fillStyle = planks[Math.floor(random() * planks.length)];
        fc.fillRect(x + 1.2, y + 1.2, length - 2.4, boardWidth - 2.4);

        for (let j = 0; j < 26; j++) {
          const yy = y + 8 + random() * (boardWidth - 16);
          const start = x + random() * length * 0.3;
          const end = x + length * (0.65 + random() * 0.34);

          fc.beginPath();
          fc.moveTo(start, yy);
          fc.bezierCurveTo(
            start + length * 0.25, yy + random() * 12 - 6,
            start + length * 0.55, yy + random() * 12 - 6,
            end, yy
          );
          fc.lineWidth = 1 + random() * 3;
          fc.strokeStyle = random() < 0.5
            ? "rgba(109,69,36,0.055)"
            : "rgba(255,250,228,0.12)";
          fc.stroke();
        }

        x += length;
      }
    }

    // 현관과 욕실의 바닥 마감
    tiles(
      [[4100, 0], [7000, 0], [8200, 3400], [4100, 3400]],
      550,
      "#d6cfc2",
      ["#d1cabc", "#dbd5c8", "#d4cdbf"],
      "#b1a99c"
    );

    tiles(
      [[7000, 0], [10600, 0], [10600, 3400], [8200, 3400]],
      300,
      "#c3d4cd",
      ["#bdcec8", "#c9d9d1", "#c1d0ca"],
      "#a2b5ae"
    );
  }

  // 벽과 가구의 바닥 접촉부 음영
  function contact(points, opacity = 0.2, blur = 22) {
    if (!fc) return;

    fc.save();
    floorPath(points);
    fc.shadowColor = `rgba(55,39,24,${opacity})`;
    fc.shadowBlur = blur;
    fc.shadowOffsetX = 0;
    fc.shadowOffsetY = 0;
    fc.fillStyle = `rgba(64,47,30,${opacity * 0.45})`;
    fc.fill();
    fc.restore();
  }

  // 벽체
  let wallNumber = 0;

  function wallPiece(points, bottom = 0, top = H) {
    if (top <= bottom) return;
    if (bottom === 0) contact(points, 0.34, 22);

    return prism(
      architecture,
      points,
      bottom,
      top,
      wallMat,
      "wall_" + (++wallNumber)
    );
  }

  // openings 원소는 [시작, 끝, 창턱 높이]이다.
  // 창턱 높이가 0이면 바닥부터 열린 문이다.
  function wall(x0, y0, x1, y1, openings = []) {
    const horizontal = x1 - x0 > y1 - y0;
    const start = horizontal ? x0 : y0;
    const end = horizontal ? x1 : y1;

    function segment(a, b, bottom = 0, top = H) {
      if (b - a < 0.001) return;
      const points = horizontal
        ? rectangle(a, y0, b, y1)
        : rectangle(x0, a, x1, b);
      wallPiece(points, bottom, top);
    }

    let cursor = start;

    for (const [a, b, sill = 0] of openings) {
      segment(cursor, a);
      if (sill > 0) segment(a, b, 0, sill);
      segment(a, b, HEAD, H);
      cursor = b;
    }

    segment(cursor, end);
  }

  // 외벽 두께 180
  // 남쪽 외벽과 현관 출입구
  wall(0, 0, 10600, 180, [
    [4900, 5900, 0]
  ]);

  // 서쪽 외벽
  wall(0, 180, 180, 8820, [
    [1000, 2400, SILL],
    [7000, 8200, SILL]
  ]);

  // 서재 북쪽과 안쪽으로 꺾인 외벽
  wall(0, 8820, 3600, 9000);
  wall(3420, 7200, 3600, 8820);

  // 거실 북쪽 외벽
  wall(3420, 7020, 6280, 7200, [
    [4100, 5600, SILL]
  ]);

  // 침실 서쪽 및 북쪽 외벽
  wall(6100, 7200, 6280, 9620);
  wall(6100, 9620, 10600, 9800);

  // 동쪽 외벽
  wall(10420, 180, 10600, 9620, [
    [1300, 2000, SILL],
    [6000, 7800, SILL]
  ]);

  // 안벽 두께 100
  // 부엌·현관·욕실 위쪽의 긴 가로벽
  wall(180, 3350, 10420, 3450, [
    [5000, 6100, 0],
    [7150, 7950, 0],
    [9100, 9850, 0]
  ]);

  // 부엌과 현관 사이
  wall(4050, 180, 4150, 3350, [
    [1400, 2300, 0]
  ]);

  // 작업실·서재와 거실 사이
  wall(3460, 3450, 3560, 7020, [
    [4200, 5050, 0]
  ]);

  // 서재와 작업실 사이
  wall(180, 5950, 3460, 6050, [
    [1900, 2700, 0]
  ]);

  // 비스듬한 벽의 수직 두께가 정확히 100이 되도록 계산한다.
  // 중심선의 양 끝은 맞닿는 벽의 중심선 기준이다.
  function diagonalWall(xa, ya, xb, yb, low, high) {
    const slope = (xb - xa) / (yb - ya);
    const halfWidth = 50 * Math.sqrt(1 + slope * slope);
    const xAt = y => xa + (y - ya) * slope;

    wallPiece([
      [xAt(low) - halfWidth, low],
      [xAt(low) + halfWidth, low],
      [xAt(high) + halfWidth, high],
      [xAt(high) - halfWidth, high]
    ]);
  }

  // 거실과 침실 사이
  diagonalWall(7000, 3400, 6190, 7110, 3450, 7020);

  // 현관과 욕실 사이
  diagonalWall(7000, 90, 8200, 3400, 180, 3350);

  // 가구용 모서리가 둥근 상자
  // 원래의 외접 상자 치수를 유지한다.
  function boxGeometry(w, h, d, radius) {
    const W = m(w);
    const Y = m(h);
    const D = m(d);
    const r = Math.min(m(radius), W / 2, Y / 2, D / 2);

    if (r < 0.00001) {
      return new THREE.BoxGeometry(W, Y, D);
    }

    const segments = 9;
    const g = new THREE.BoxGeometry(
      W, Y, D, segments, segments, segments
    );

    const p = g.attributes.position;
    const n = g.attributes.normal;
    const uv = g.attributes.uv;
    const half = [W / 2, Y / 2, D / 2];

    for (let i = 0; i < p.count; i++) {
      const a = [p.getX(i), p.getY(i), p.getZ(i)];
      const face = [
        Math.abs(n.getX(i)),
        Math.abs(n.getY(i)),
        Math.abs(n.getZ(i))
      ];
      const core = [0, 0, 0];
      const v = [0, 0, 0];

      for (let k = 0; k < 3; k++) {
        const sign = a[k] < 0 ? -1 : 1;
        const t = Math.abs(a[k]) / half[k];
        const q = Math.max(
          0,
          Math.min(1, (t * segments - 1) / (segments - 1))
        );

        core[k] = sign * (half[k] - r);
        v[k] = sign * q;
      }

      const length = Math.hypot(v[0], v[1], v[2]) || 1;

      for (let k = 0; k < 3; k++) {
        v[k] /= length;
        a[k] = core[k] + v[k] * r;
      }

      p.setXYZ(i, a[0], a[1], a[2]);
      n.setXYZ(i, v[0], v[1], v[2]);

      const u = a[0] / W + 0.5;
      const t = a[1] / Y + 0.5;
      const s = a[2] / D + 0.5;

      if (face[1] > 0.5) {
        if (W >= D) uv.setXY(i, u, s);
        else uv.setXY(i, s, u);
      } else if (face[0] > 0.5) {
        if (D >= Y) uv.setXY(i, s, t);
        else uv.setXY(i, t, s);
      } else {
        if (W >= Y) uv.setXY(i, u, t);
        else uv.setXY(i, t, u);
      }
    }

    g.computeBoundingBox();
    g.computeBoundingSphere();
    return g;
  }

  // 가구 그룹의 원점은 평면도상 왼쪽 위 모서리이다.
  // 로컬 좌표는 오른쪽 +X, 위 +Y, 평면도 아래쪽 +Z이다.
  function item(name, x, y, w, d, shade = 0.28) {
    const group = new THREE.Group();
    group.name = name;
    group.position.set(m(x), 0, -m(y + d));
    furniture.add(group);

    const inset = Math.min(35, w * 0.06, d * 0.06);
    contact(
      rectangle(x + inset, y + inset, x + w - inset, y + d - inset),
      shade,
      24
    );

    return group;
  }

  function box(group, mat, x, y, z, w, h, d, r = 0) {
    const mesh = addMesh(group, boxGeometry(w, h, d, r), mat);
    mesh.position.set(m(x + w / 2), m(y + h / 2), m(z + d / 2));
    return mesh;
  }

  function fourLegs(group, mat, w, d, height, size, inset, radius = 4) {
    for (const x of [inset, w - inset - size]) {
      for (const z of [inset, d - inset - size]) {
        box(group, mat, x, 0, z, size, height, size, radius);
      }
    }
  }

  // 조리대 2600 × 600
  {
    const g = item("item_counter", 180, 180, 2600, 600);

    box(g, darkWood, 35, 0, 65, 2530, 100, 510, 5);
    box(g, honey, 8, 95, 27, 2584, 765, 573, 5);

    for (let i = 0; i < 4; i++) {
      const x = 12 + i * 646;

      if (i === 1 || i === 2) {
        for (let j = 0; j < 3; j++) {
          const y = 108 + j * 248;
          box(g, oak, x, y, 8, 638, 241, 23, 5);
          box(g, bronze, x + 222, y + 194, 0, 194, 12, 12, 4);
        }
      } else {
        box(g, oak, x, 108, 8, 638, 737, 23, 5);
        box(g, bronze, x + 222, 794, 0, 194, 12, 12, 4);
      }
    }

    box(g, stone, 0, 855, 0, 2600, 45, 600, 9);
  }

  // 식탁 1400 × 850
  {
    const g = item("item_table", 1300, 1700, 1400, 850, 0.1);

    fourLegs(g, walnut, 1400, 850, 710, 76, 81, 15);

    for (const z of [97, 719]) {
      box(g, walnut, 115, 608, z, 1170, 105, 34, 5);
    }
    for (const x of [97, 1269]) {
      box(g, walnut, x, 608, 115, 34, 105, 620, 5);
    }

    box(g, oak, 0, 706, 0, 1400, 48, 850, 23);
  }

  // 냉장고 750 × 800, 앞면은 동쪽
  {
    const g = item("item_fridge", 180, 2550, 750, 800);

    box(g, charcoal, 40, 0, 35, 645, 85, 730, 10);
    box(g, steel, 0, 70, 0, 678, 1770, 800, 24);
    box(g, charcoal, 663, 92, 10, 20, 1720, 780, 5);

    box(g, steel, 675, 77, 3, 60, 570, 794, 16);
    box(g, steel, 675, 660, 3, 60, 1179, 794, 16);

    box(g, charcoal, 731, 234, 56, 19, 330, 19, 7);
    box(g, charcoal, 731, 770, 56, 19, 535, 19, 7);
  }

  // 신발장 800 × 400
  {
    const g = item("item_shoes", 4150, 2950, 800, 400);

    box(g, walnut, 30, 0, 20, 740, 95, 340, 6);
    box(g, honey, 0, 88, 0, 800, 887, 374, 9);

    for (let i = 0; i < 2; i++) {
      const x = 7 + i * 396;
      box(g, cabinetry, x, 100, 369, 389, 855, 25, 6);

      for (let j = 0; j < 12; j++) {
        box(g, oak, x + 8 + j * 31, 120, 391, 15, 815, 9, 4);
      }
    }

    box(g, oak, 0, 968, 0, 800, 32, 400, 7);
  }

  // 욕조 1600 × 750
  // 바깥 면부터 림, 내부 경사면, 바닥까지 연속된 단면으로 만든다.
  {
    const g = item("item_bath", 8820, 180, 1600, 750);

    const profile = [
      [1510, 666, 116, 0],
      [1530, 686, 125, 35],
      [1580, 730, 138, 480],
      [1600, 750, 145, 535],
      [1600, 750, 145, 555],
      [1580, 730, 138, 570],
      [1410, 590, 160, 570],
      [1380, 560, 155, 551],
      [1360, 540, 150, 500],
      [1240, 440, 138, 210],
      [1160, 380, 120, 157],
      [1080, 340, 105, 145]
    ];

    const vertices = [];
    const indices = [];
    const colors = [];
    const steps = 12;
    const count = 4 * (steps + 1);

    for (let k = 0; k < profile.length; k++) {
      const [w, d, r, y] = profile[k];

      for (let corner = 0; corner < 4; corner++) {
        const cx = (corner === 0 || corner === 3 ? 1 : -1)
          * (w / 2 - r);
        const cz = (corner < 2 ? 1 : -1) * (d / 2 - r);

        for (let j = 0; j <= steps; j++) {
          const a = (corner + j / steps) * Math.PI / 2;

          vertices.push(
            m(800 + cx + Math.cos(a) * r),
            m(y),
            m(375 + cz + Math.sin(a) * r)
          );

          const brightness = k < 6 ? 1 : 1 - (k - 6) * 0.034;
          colors.push(brightness, brightness, brightness);
        }
      }
    }

    for (let k = 0; k < profile.length - 1; k++) {
      for (let i = 0; i < count; i++) {
        const a = k * count + i;
        const b = k * count + (i + 1) % count;
        indices.push(a, a + count, b + count, a, b + count, b);
      }
    }

    const center = vertices.length / 3;
    vertices.push(0.8, 0.145, 0.375);
    colors.push(0.84, 0.84, 0.84);

    const last = (profile.length - 1) * count;

    for (let i = 0; i < count; i++) {
      indices.push(last + i, center, last + (i + 1) % count);
    }

    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute(
      "position",
      new THREE.Float32BufferAttribute(vertices, 3)
    );
    geometry.setAttribute(
      "color",
      new THREE.Float32BufferAttribute(colors, 3)
    );
    geometry.setIndex(indices);
    geometry.computeVertexNormals();

    const bathMat = porcelain.clone();
    bathMat.vertexColors = true;
    bathMat.side = THREE.DoubleSide;
    addMesh(g, geometry, bathMat);

    const drain = addMesh(
      g,
      new THREE.CylinderGeometry(0.035, 0.035, 0.004, 32),
      steel
    );
    drain.position.set(1.15, 0.148, 0.375);
  }

  // 소파 1700 × 850
  {
    const g = item("item_sofa", 4400, 5300, 1700, 850);

    fourLegs(g, darkWood, 1700, 850, 125, 72, 82, 12);

    box(g, sofaFabric, 20, 105, 20, 1660, 220, 810, 48);
    box(g, sofaFabric, 0, 205, 0, 1700, 615, 182, 72);

    for (const x of [0, 1550]) {
      box(g, sofaFabric, x, 185, 38, 150, 449, 812, 63);
    }

    for (let i = 0; i < 2; i++) {
      const x = 150 + i * 702;

      box(g, sofaLight, x, 305, 192, 698, 177, 658, 64);
      box(g, sofaLight, x, 435, 98, 698, 435, 215, 88);
    }
  }

  // 작업대 1600 × 700
  {
    const g = item("item_bench", 180, 3450, 1600, 700, 0.18);

    for (const x of [32, 1498]) {
      for (const z of [37, 593]) {
        box(g, charcoal, x, 0, z, 70, 812, 70, 8);
      }
      box(g, charcoal, x, 118, 60, 70, 52, 580, 6);
    }

    box(g, charcoal, 64, 680, 588, 1472, 115, 63, 5);
    box(g, cabinetGreen, 103, 108, 45, 458, 699, 591, 6);

    for (let i = 0; i < 4; i++) {
      const y = 123 + i * 169;
      box(g, cabinetGreen, 112, y, 23, 440, 160, 28, 5);
      box(g, charcoal, 247, y + 106, 11, 170, 16, 15, 4);
    }

    box(g, honey, 0, 803, 0, 1600, 67, 700, 10);
  }

  // 책상 1500 × 650
  {
    const g = item("item_desk", 180, 8170, 1500, 650, 0.12);

    box(g, walnut, 42, 0, 42, 48, 710, 558, 6);
    box(g, walnut, 1410, 0, 42, 48, 710, 558, 6);
    box(g, honey, 84, 436, 42, 1332, 265, 32, 4);

    box(g, honey, 92, 484, 80, 430, 218, 524, 7);
    box(g, oak, 100, 495, 599, 414, 195, 25, 5);
    box(g, bronze, 235, 596, 620, 142, 13, 15, 5);

    box(g, oak, 0, 700, 0, 1500, 45, 650, 12);
  }

  // 책장 1500 × 400
  {
    const g = item("item_shelf", 1920, 8420, 1500, 400);

    box(g, walnut, 0, 0, 0, 1500, 2050, 22, 3);
    box(g, honey, 0, 0, 0, 34, 2050, 400, 5);
    box(g, honey, 1466, 0, 0, 34, 2050, 400, 5);

    box(g, honey, 34, 0, 15, 1432, 83, 370, 4);
    box(g, oak, 0, 2014, 0, 1500, 36, 400, 6);

    for (const y of [83, 405, 727, 1049, 1371, 1693]) {
      box(g, oak, 34, y, 22, 1432, 28, 378, 4);
    }

    box(g, honey, 736, 110, 22, 28, 1904, 371, 3);
  }

  // 침대 2000 × 1700, 머리판은 동쪽
  {
    const g = item("item_bed", 8420, 6800, 2000, 1700);

    box(g, darkWood, 65, 0, 65, 1870, 160, 1570, 23);
    box(g, bedFrame, 0, 130, 0, 2000, 235, 1700, 55);
    box(g, bedFrame, 1880, 140, 0, 120, 730, 1700, 48);

    box(g, linen, 20, 342, 24, 1870, 232, 1652, 75);
    box(g, duvet, 0, 470, 0, 1375, 169, 1700, 79);
    box(g, foldedDuvet, 1120, 568, 12, 295, 105, 1676, 48);

    for (const z of [108, 884]) {
      box(g, linen, 1405, 553, z, 438, 150, 708, 72);
    }
  }

  // 옷장 1800 × 600
  {
    const g = item("item_wardrobe", 6280, 9020, 1800, 600);

    box(g, walnut, 26, 0, 30, 1748, 85, 525, 5);
    box(g, honey, 0, 77, 0, 1800, 2163, 561, 8);

    for (let i = 0; i < 4; i++) {
      const x = 5 + i * 449;
      const handleX = x + (i % 2 === 0 ? 391 : 39);

      box(g, cabinetry, x, 91, 552, 443, 2129, 36, 7);
      box(g, bronze, handleX, 924, 583, 13, 302, 17, 6);
    }

    box(g, oak, 0, 2228, 0, 1800, 32, 600, 6);
  }

  // 바닥 윗면은 정확히 Y=0이다.
  // 북쪽 중앙의 오목하게 들어간 외곽선도 평면도에 맞춘다.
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

  const floorTexture = texture(fc);
  const floorMat = material(
    floorTexture ? 0xffffff : 0xd9bd98,
    0.77,
    0,
    floorTexture
  );

  const floor = prism(
    architecture,
    footprint,
    -100,
    0,
    [floorMat, slabMat],
    "floor"
  );

  const floorPositions = floor.geometry.attributes.position;
  const floorUV = floor.geometry.attributes.uv;

  for (let i = 0; i < floorPositions.count; i++) {
    floorUV.setXY(
      i,
      floorPositions.getX(i) / 10.6,
      -floorPositions.getZ(i) / 9.8
    );
  }

  floorUV.needsUpdate = true;
  floor.castShadow = false;

  // 조명
  const ambient = new THREE.HemisphereLight(
    0xfff9ef,
    0xe5d8c7,
    1.85
  );
  scene.add(ambient);

  const daylight = new THREE.DirectionalLight(0xfff2da, 1.65);
  daylight.position.set(2.8, 11, 3.5);
  daylight.target.position.set(5.3, 0, -4.9);
  scene.add(daylight, daylight.target);

  const fill = new THREE.DirectionalLight(0xe4efff, 0.72);
  fill.position.set(11, 7, -12);
  fill.target.position.set(5.3, 0, -4.9);
  scene.add(fill, fill.target);

  scene.updateMatrixWorld(true);
  return scene;
}
