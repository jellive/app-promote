export function createScene(THREE) {
  const scene = new THREE.Scene();
  const mm = 0.001;
  const H = 2500;
  const DOOR = 2100;
  const SILL = 900;
  const WINDOW = 2100;

  // 모든 모델링 치수는 평면도의 mm 단위를 사용한다.
  // (x, y, h) → (x / 1000, h / 1000, -y / 1000)

  let seed = 928371;
  function random() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  }

  function canvas(width, height) {
    const c = document.createElement("canvas");
    c.width = width;
    c.height = height;
    return c;
  }

  function texture(c, rx = 1, ry = 1) {
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.wrapS = THREE.RepeatWrapping;
    t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(rx, ry);
    t.anisotropy = 4;
    return t;
  }

  function material(color, map = null, roughness = 0.75, metalness = 0) {
    return new THREE.MeshStandardMaterial({
      color, map, roughness, metalness
    });
  }

  // 목재 무늬
  function grain(ctx, x, y, w, h, count) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(x, y, w, h);
    ctx.clip();

    for (let i = 0; i < count; i++) {
      const a = x + (random() * 1.15 - 0.25) * w;
      const b = y + random() * h;
      const length = w * (0.12 + random() * 0.95);
      const bend = (random() - 0.5) * Math.min(9, h * 0.17);

      ctx.beginPath();
      ctx.moveTo(a, b);
      ctx.bezierCurveTo(
        a + length * 0.28, b + bend,
        a + length * 0.67, b - bend * 0.65,
        a + length, b + bend * 0.3
      );

      ctx.lineWidth = 0.3 + random() * 1.1;
      ctx.strokeStyle = random() < 0.63
        ? `rgba(73,42,19,${0.018 + random() * 0.055})`
        : `rgba(255,253,235,${0.035 + random() * 0.12})`;
      ctx.stroke();
    }
    ctx.restore();
  }

  const woodCanvas = canvas(1024, 512);
  {
    const c = woodCanvas.getContext("2d");
    c.fillStyle = "#f5ebda";
    c.fillRect(0, 0, 1024, 512);
    grain(c, 0, 0, 1024, 512, 2600);
  }
  const woodMap = texture(woodCanvas, 0.9, 2.4);

  // 직물 무늬
  const fabricCanvas = canvas(128, 128);
  {
    const c = fabricCanvas.getContext("2d");
    const pixels = c.createImageData(128, 128);
    for (let y = 0; y < 128; y++) {
      for (let x = 0; x < 128; x++) {
        const i = (y * 128 + x) * 4;
        const v = Math.floor(
          230 + random() * 19 + ((x + y) % 2) * 5
        );
        pixels.data[i] = v;
        pixels.data[i + 1] = v;
        pixels.data[i + 2] = v;
        pixels.data[i + 3] = 255;
      }
    }
    c.putImageData(pixels, 0, 0);
  }
  const fabricMap = texture(fabricCanvas, 9, 9);

  const wallMat = material(0xf3f0e9, null, 0.91);
  const oak = material(0xcda77d, woodMap, 0.62);
  const lightOak = material(0xe3c39a, woodMap, 0.61);
  const walnut = material(0x91694c, woodMap, 0.64);
  const darkWood = material(0x654b39, woodMap, 0.68);
  const cream = material(0xeee8dc, null, 0.59);
  const white = material(0xf5f3ed, null, 0.58);
  const sage = material(0x85998d, null, 0.64);
  const deepSage = material(0x536e63, null, 0.7);
  const stone = material(0xeee9df, null, 0.46);
  const steel = material(0xbfc5c6, null, 0.38, 0.48);
  const graphite = material(0x393e40, null, 0.43, 0.32);
  const brass = material(0xb59970, null, 0.37, 0.5);
  const linen = material(0xf1ede3, fabricMap, 0.94);
  const mattress = material(0xe5e0d6, fabricMap, 0.93);
  const greenLinen = material(0x9eafa0, fabricMap, 0.93);
  const greenBand = material(0x728e7d, fabricMap, 0.95);
  const clayLinen = material(0xd7aa94, fabricMap, 0.94);
  const clayBand = material(0xb9826c, fabricMap, 0.93);
  const sofaFabric = material(0x637f83, fabricMap, 0.92);
  const sofaCushion = material(0x789598, fabricMap, 0.94);
  const sofaDark = material(0x4d686d, fabricMap, 0.91);

  // 바닥 전체에 연속되는 마루 무늬
  const floorCanvas = canvas(2048, 1536);
  const floorCtx = floorCanvas.getContext("2d");

  {
    const c = floorCtx;
    c.fillStyle = "#b59b7e";
    c.fillRect(0, 0, 2048, 1536);

    const plankHeight = 32;
    for (let row = 0; row < 48; row++) {
      const y = row * plankHeight;
      let x = -Math.floor(random() * 310);

      while (x < 2048) {
        const w = 210 + Math.floor(random() * 185);
        const v = Math.floor(213 + random() * 19);

        c.fillStyle = `rgb(${v},${v - 23},${v - 51})`;
        c.fillRect(x + 0.35, y + 0.35, w - 0.7, plankHeight - 0.7);

        grain(c, x, y, w, plankHeight, 49);

        c.strokeStyle = "rgba(255,248,224,0.22)";
        c.lineWidth = 0.65;
        c.beginPath();
        c.moveTo(x + 1, y + 1);
        c.lineTo(x + w - 1, y + 1);
        c.stroke();

        x += w;
      }
    }
  }

  // 바닥 무늬에 벽과 가구의 접촉부 음영을 더한다.
  function contact(points, strength = 1) {
    const c = floorCtx;
    c.save();
    c.setTransform(0.16, 0, 0, -0.16, 0, 1536);
    c.beginPath();
    points.forEach(([x, y], i) => {
      if (i === 0) c.moveTo(x, y);
      else c.lineTo(x, y);
    });
    c.closePath();
    c.lineJoin = "round";

    for (const [width, opacity] of [
      [280, 0.023],
      [155, 0.035],
      [78, 0.055],
      [34, 0.075],
      [13, 0.09]
    ]) {
      c.lineWidth = width;
      c.strokeStyle = `rgba(65,46,28,${opacity * strength})`;
      c.stroke();
    }
    c.restore();
  }

  function rectangle(x, y, w, d) {
    return [
      [x, y],
      [x + w, y],
      [x + w, y + d],
      [x, y + d]
    ];
  }

  // 모서리를 둥글게 처리하되 원래 상자 치수를 유지한다.
  const geometryCache = new Map();

  function boxGeometry(w, d, h, radius = 0, vertical = false) {
    radius = Math.max(0, Math.min(radius, w / 2, d / 2, h / 2));
    const key = [w, d, h, radius, vertical].join("_");
    if (geometryCache.has(key)) return geometryCache.get(key);

    const n = radius > 0 ? 9 : 1;
    const g = new THREE.BoxGeometry(2, 2, 2, n, n, n);
    const pos = g.attributes.position;
    const normal = g.attributes.normal;
    const uv = g.attributes.uv;

    const hx = w / 2;
    const hy = h / 2;
    const hz = d / 2;

    function edge(v) {
      return Math.sign(v) *
        Math.max(0, (Math.abs(v) * n - 1) / (n - 1));
    }

    for (let i = 0; i < pos.count; i++) {
      const a = pos.getX(i);
      const b = pos.getY(i);
      const c = pos.getZ(i);

      const faceX = Math.abs(normal.getX(i)) > 0.5;
      const faceY = Math.abs(normal.getY(i)) > 0.5;

      let x, y, z;

      if (radius > 0) {
        let nx = edge(a);
        let ny = edge(b);
        let nz = edge(c);
        const length = Math.hypot(nx, ny, nz) || 1;

        nx /= length;
        ny /= length;
        nz /= length;

        x = Math.sign(a) * (hx - radius) + nx * radius;
        y = Math.sign(b) * (hy - radius) + ny * radius;
        z = Math.sign(c) * (hz - radius) + nz * radius;

        normal.setXYZ(i, nx, ny, nz);
      } else {
        x = a * hx;
        y = b * hy;
        z = c * hz;
      }

      pos.setXYZ(i, x * mm, y * mm, z * mm);

      let u = faceX ? -z : x;
      let v = faceY ? -z : y;

      if (vertical && !faceY) {
        const temp = u;
        u = v;
        v = temp;
      }

      uv.setXY(i, u * mm, v * mm);
    }

    g.computeBoundingBox();
    g.computeBoundingSphere();
    geometryCache.set(key, g);
    return g;
  }

  // x, y는 평면상 왼쪽 아래 모서리, h는 바닥에서의 높이이다.
  function box(parent, mat, x, y, h, w, d, height, r = 0, vertical = false) {
    const mesh = new THREE.Mesh(
      boxGeometry(w, d, height, r, vertical),
      mat
    );
    mesh.position.set(
      (x + w / 2) * mm,
      (h + height / 2) * mm,
      -(y + d / 2) * mm
    );
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  }

  // 평면 다각형을 수직으로 돌출한다.
  function prism(parent, mat, points, bottom, height, name) {
    const shape = new THREE.Shape();
    shape.moveTo(points[0][0] * mm, points[0][1] * mm);

    for (let i = 1; i < points.length; i++) {
      shape.lineTo(points[i][0] * mm, points[i][1] * mm);
    }
    shape.closePath();

    const geometry = new THREE.ExtrudeGeometry(shape, {
      depth: height * mm,
      bevelEnabled: false,
      steps: 1,
      curveSegments: 1
    });

    geometry.rotateX(-Math.PI / 2);

    const mesh = new THREE.Mesh(geometry, mat);
    mesh.position.y = bottom * mm;
    mesh.name = name;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  }

  // ─────────────── 벽 ───────────────

  const walls = new THREE.Group();
  walls.name = "walls";
  scene.add(walls);

  let wallNumber = 0;

  function wall(x1, y1, x2, y2, bottom = 0, top = H) {
    if (x2 <= x1 || y2 <= y1 || top <= bottom) return;

    const mesh = box(
      walls, wallMat,
      x1, y1, bottom,
      x2 - x1, y2 - y1, top - bottom
    );
    mesh.name = "wall_" + (++wallNumber);

    if (bottom === 0) {
      contact(rectangle(x1, y1, x2 - x1, y2 - y1));
    }
  }

  // 개구부는 [시작, 끝, 창턱 또는 문 하단, 상단] 순서이다.
  function horizontalWall(x1, x2, y1, y2, openings = []) {
    let cursor = x1;

    for (const [a, b, low, high] of openings) {
      wall(cursor, y1, a, y2);
      if (low > 0) wall(a, y1, b, y2, 0, low);
      if (high < H) wall(a, y1, b, y2, high, H);
      cursor = b;
    }
    wall(cursor, y1, x2, y2);
  }

  function verticalWall(x1, x2, y1, y2, openings = []) {
    let cursor = y1;

    for (const [a, b, low, high] of openings) {
      wall(x1, cursor, x2, a);
      if (low > 0) wall(x1, a, x2, b, 0, low);
      if (high < H) wall(x1, a, x2, b, high, H);
      cursor = b;
    }
    wall(x1, cursor, x2, y2);
  }

  // 바깥벽 두께 220
  // 남쪽 외벽과 현관문
  horizontalWall(0, 12800, 0, 220, [
    [5500, 6500, 0, DOOR]
  ]);

  // 서쪽 외벽과 작은방·침실 창
  verticalWall(0, 220, 220, 7980, [
    [1300, 2600, SILL, WINDOW],
    [6500, 7600, SILL, WINDOW]
  ]);

  // 침실 북쪽과 옷장 옆의 꺾인 외벽
  horizontalWall(0, 3620, 7980, 8200);
  verticalWall(3400, 3620, 8200, 9380);

  // 거실 북쪽 외벽과 폭 2300 창
  horizontalWall(3400, 9700, 9380, 9600, [
    [6600, 8900, SILL, WINDOW]
  ]);

  // 거실 동쪽 외벽
  verticalWall(9480, 9700, 6100, 9380);

  // 서재 북쪽 외벽과 폭 1000 창
  horizontalWall(9480, 12800, 5880, 6100, [
    [11200, 12200, SILL, WINDOW]
  ]);

  // 동쪽 외벽과 부엌 창
  verticalWall(12580, 12800, 220, 5880, [
    [1200, 2500, SILL, WINDOW]
  ]);

  // 안벽 두께 130, 중심선 y = 3700
  horizontalWall(220, 12580, 3635, 3765, [
    [5700, 6800, 0, DOOR],
    [9150, 10050, 0, DOOR]
  ]);

  // 작은방과 현관 사이, 중심선 x = 3900
  verticalWall(3835, 3965, 220, 3635, [
    [1460, 2260, 0, DOOR]
  ]);

  // 작업실·침실과 거실 사이, 중심선 x = 4900
  verticalWall(4835, 4965, 3765, 9380, [
    [4300, 5100, 0, DOOR],
    [7300, 8200, 0, DOOR]
  ]);

  // 서재와 거실 사이, 중심선 x = 10600
  verticalWall(10535, 10665, 3765, 5880, [
    [4600, 5450, 0, DOOR]
  ]);

  // 침실과 작업실 사이의 사선벽
  // 중심선 (110, 5200) → (4900, 6400)
  // 벽에 수직인 방향의 두께를 130으로 유지한다.
  {
    const slope = (6400 - 5200) / (4900 - 110);
    const offset = 65 * Math.hypot(1, slope);
    const centerY = x => 5200 + (x - 110) * slope;
    const a = 220;
    const b = 4835;

    const points = [
      [a, centerY(a) - offset],
      [b, centerY(b) - offset],
      [b, centerY(b) + offset],
      [a, centerY(a) + offset]
    ];

    prism(walls, wallMat, points, 0, H, "wall_diagonal_bedroom");
    contact(points);
  }

  // 현관과 부엌 사이의 사선벽
  // 중심선 (7900, 110) → (8800, 3700)
  {
    const slope = (8800 - 7900) / (3700 - 110);
    const offset = 65 * Math.hypot(1, slope);
    const centerX = y => 7900 + (y - 110) * slope;
    const a = 220;
    const b = 3635;

    const points = [
      [centerX(a) - offset, a],
      [centerX(a) + offset, a],
      [centerX(b) + offset, b],
      [centerX(b) - offset, b]
    ];

    prism(walls, wallMat, points, 0, H, "wall_diagonal_kitchen");
    contact(points);
  }

  // ─────────────── 가구 ───────────────

  function item(name, x, y, w, d, shade = 0.5) {
    const group = new THREE.Group();
    group.name = name;
    group.position.set(x * mm, 0, -y * mm);
    scene.add(group);

    if (shade > 0) {
      contact(rectangle(x, y, w, d), shade);
    }

    return function part(mat, a, b, h, width, depth, height, r = 0, vertical = false) {
      return box(group, mat, a, b, h, width, depth, height, r, vertical);
    };
  }

  function feet(p, w, d, height, inset, size, mat = darkWood) {
    for (const x of [inset, w - inset - size]) {
      for (const y of [inset, d - inset - size]) {
        p(mat, x, y, 0, size, size, height, 5, true);
      }
    }
  }

  // 책상 1500 × 650
  {
    const p = item("item_desk", 2100, 220, 1500, 650, 0.16);

    p(lightOak, 0, 0, 710, 1500, 650, 40, 9);
    p(oak, 40, 30, 550, 1420, 40, 160, 4);

    for (const y of [42, 548]) {
      p(oak, 45, y, 0, 56, 56, 710, 7, true);
    }

    p(oak, 1050, 35, 0, 405, 570, 710, 7, true);
    p(darkWood, 1064, 603, 65, 377, 10, 621, 2);

    for (let i = 0; i < 3; i++) {
      const h = 70 + i * 207;
      p(lightOak, 1068, 611, h, 369, 24, 201, 5);
      p(brass, 1188, 635, h + 153, 129, 13, 10, 3);
    }
  }

  // 침대는 발치에서 머리 쪽으로 길이 축을 잡는다.
  function makeBed(name, x, y, width, length, sideways, quilt, band) {
    const p = item(
      name, x, y,
      sideways ? length : width,
      sideways ? width : length,
      0.65
    );

    function b(mat, a, s, h, w, d, t, r = 0, vertical = false) {
      if (sideways) {
        return p(mat, length - s - d, a, h, d, w, t, r, vertical);
      }
      return p(mat, a, s, h, w, d, t, r, vertical);
    }

    for (const a of [48, width - 108]) {
      for (const s of [45, length - 144]) {
        b(walnut, a, s, 0, 60, 60, 120, 8, true);
      }
    }

    b(oak, 0, 0, 105, width, length - 55, 195, 18);
    b(oak, 0, length - 65, 65, width, 65, 875, 18, true);
    b(mattress, 18, 15, 300, width - 36, length - 92, 195, 48);

    b(linen, 16, 14, 474, width - 32, length - 91, 48, 22);
    b(quilt, 4, 5, 487, width - 8, length - 510, 108, 48);

    b(band, 7, length - 775, 577, width - 14, 232, 36, 16);
    b(quilt, 7, length - 570, 583, width - 14, 68, 38, 18);

    const count = width > 1100 ? 2 : 1;
    const gap = 28;
    const pillowWidth = (width - 100 - gap * (count - 1)) / count;

    for (let i = 0; i < count; i++) {
      const a = 50 + i * (pillowWidth + gap);
      b(linen, a, length - 482, 515, pillowWidth, 380, 130, 62);
    }
  }

  // 작은 침대 2000 × 950
  makeBed(
    "item_daybed", 220, 2685,
    950, 2000, true, clayLinen, clayBand
  );

  // 침대 1500 × 1900
  makeBed(
    "item_bed", 1000, 6080,
    1500, 1900, false, greenLinen, greenBand
  );

  // 신발장 1000 × 400
  {
    const p = item("item_shoes", 3965, 220, 1000, 400, 0.66);

    p(walnut, 35, 25, 0, 930, 342, 76, 5);
    p(cream, 0, 0, 76, 1000, 367, 865, 7);
    p(oak, 0, 0, 941, 1000, 400, 35, 6);

    for (let i = 0; i < 2; i++) {
      const x = 6 + i * 497;
      p(white, x, 367, 83, 491, 21, 850, 4);

      for (let k = 0; k < 13; k++) {
        p(cream, x + 15 + k * 36, 388, 118, 23, 7, 775, 3);
      }

      p(brass, x + (i === 0 ? 450 : 28), 388, 729, 10, 12, 139, 4);
    }
  }

  // 조리대 2880 × 620
  {
    const p = item("item_counter", 9700, 220, 2880, 620, 0.74);

    p(deepSage, 34, 22, 0, 2812, 526, 105, 3);
    p(sage, 0, 0, 105, 2880, 568, 755, 5);
    p(stone, 0, 0, 860, 2880, 620, 40, 8);

    for (let i = 0; i < 6; i++) {
      const x = i * 480 + 5;

      if (i === 1 || i === 4) {
        for (let j = 0; j < 3; j++) {
          const h = 112 + j * 248;
          p(sage, x, 568, h, 470, 26, 241, 4);
          p(brass, x + 149, 594, h + 190, 172, 17, 12, 4);
        }
      } else {
        p(sage, x, 568, 112, 470, 26, 737, 4);
        p(brass, x + 149, 594, 793, 172, 17, 12, 4);
      }
    }
  }

  // 냉장고 800 × 850
  {
    const p = item("item_fridge", 11780, 2785, 800, 850, 0.72);

    p(graphite, 32, 70, 0, 736, 730, 65, 10);
    p(steel, 0, 62, 57, 800, 788, 1823, 26);
    p(graphite, 13, 38, 78, 774, 51, 1772, 14);

    p(steel, 3, 20, 65, 794, 70, 568, 20);
    p(steel, 3, 20, 649, 392, 70, 1225, 19);
    p(steel, 405, 20, 649, 392, 70, 1225, 19);

    p(graphite, 348, 0, 815, 16, 23, 655, 7);
    p(graphite, 436, 0, 815, 16, 23, 655, 7);
    p(graphite, 205, 0, 545, 390, 23, 16, 7);
  }

  // 식탁 1500 × 900
  {
    const p = item("item_table", 9500, 1500, 1500, 900, 0.12);

    p(lightOak, 0, 0, 716, 1500, 900, 44, 20);
    p(oak, 82, 82, 632, 1336, 38, 84, 5);
    p(oak, 82, 780, 632, 1336, 38, 84, 5);
    p(oak, 82, 120, 632, 38, 660, 84, 5);
    p(oak, 1380, 120, 632, 38, 660, 84, 5);

    for (const x of [73, 1355]) {
      for (const y of [73, 755]) {
        p(oak, x, y, 0, 72, 72, 716, 19, true);
      }
    }
  }

  // 소파 2400 × 950, 북쪽 TV장을 향한다.
  {
    const p = item("item_sofa", 5600, 5900, 2400, 950, 0.6);

    feet(p, 2400, 950, 110, 77, 63);

    p(sofaDark, 24, 23, 92, 2352, 903, 157, 45);
    p(sofaFabric, 0, 0, 160, 2400, 950, 186, 62);

    p(sofaFabric, 0, 0, 242, 2400, 205, 588, 73);
    p(sofaFabric, 0, 38, 235, 188, 912, 438, 70);
    p(sofaFabric, 2212, 38, 235, 188, 912, 438, 70);

    const cushionWidth = 662;

    for (let i = 0; i < 3; i++) {
      const x = 194 + i * 675;

      p(sofaCushion, x, 218, 326, cushionWidth, 720, 159, 68);
      p(sofaCushion, x, 114, 466, cushionWidth, 223, 432, 83);
    }
  }

  // TV장 1500 × 450
  {
    const p = item("item_tv", 4965, 8930, 1500, 450, 0.5);

    feet(p, 1500, 450, 115, 42, 43);

    p(walnut, 0, 0, 110, 1500, 450, 32, 5);
    p(walnut, 0, 0, 466, 1500, 450, 34, 6);
    p(walnut, 0, 0, 142, 26, 450, 324, 4, true);
    p(walnut, 1474, 0, 142, 26, 450, 324, 4, true);
    p(darkWood, 26, 425, 142, 1448, 25, 324, 2);
    p(walnut, 490, 20, 142, 24, 405, 324, 3);
    p(walnut, 986, 20, 142, 24, 405, 324, 3);
    p(oak, 514, 25, 292, 472, 400, 22, 3);

    for (const x of [30, 1014]) {
      p(walnut, x, 9, 147, 456, 27, 314, 4);

      for (let i = 0; i < 15; i++) {
        p(oak, x + 7 + i * 30, 0, 155, 21, 13, 298, 4, true);
      }
    }
  }

  // 책장 1500 × 400
  {
    const p = item("item_shelf", 11080, 3765, 1500, 400, 0.7);

    p(walnut, 30, 20, 0, 1440, 350, 80, 4);
    p(oak, 0, 0, 80, 1500, 400, 32, 5);
    p(oak, 0, 0, 2018, 1500, 400, 32, 5);
    p(oak, 0, 0, 112, 32, 400, 1906, 4, true);
    p(oak, 1468, 0, 112, 32, 400, 1906, 4, true);
    p(lightOak, 32, 0, 112, 1436, 23, 1906, 2, true);

    for (const x of [500, 976]) {
      p(oak, x, 23, 112, 24, 369, 1906, 3, true);
    }

    const bays = [
      [32, 468],
      [524, 452],
      [1000, 468]
    ];

    for (const [x, w] of bays) {
      for (const h of [493, 875, 1257, 1639]) {
        p(oak, x, 23, h, w, 374, 25, 3);
      }

      p(cream, x + 4, 367, 117, w - 8, 26, 369, 4);
      p(brass, x + w - 48, 393, 390, 10, 7, 64, 3);
    }
  }

  // 작업대 1700 × 700
  {
    const p = item("item_bench", 220, 3765, 1700, 700, 0.2);

    p(oak, 0, 0, 835, 1700, 700, 65, 9);

    for (const x of [45, 1595]) {
      for (const y of [42, 598]) {
        p(graphite, x, y, 0, 60, 60, 835, 5);
      }
      p(graphite, x, 65, 130, 60, 570, 52, 4);
    }

    p(graphite, 80, 50, 742, 1540, 45, 93, 5);
    p(graphite, 80, 605, 742, 1540, 45, 93, 5);
    p(graphite, 82, 50, 132, 1536, 45, 51, 4);

    p(walnut, 1150, 76, 385, 425, 535, 357, 6);

    for (let i = 0; i < 2; i++) {
      const h = 392 + i * 173;
      p(oak, 1156, 611, h, 413, 26, 166, 4);
      p(graphite, 1278, 637, h + 106, 169, 22, 14, 4);
    }
  }

  // 옷장 900 × 600
  {
    const p = item("item_wardrobe", 3620, 8780, 900, 600, 0.78);

    p(walnut, 26, 40, 0, 848, 530, 80, 4);
    p(lightOak, 0, 35, 80, 900, 565, 2130, 7, true);
    p(oak, 0, 0, 2210, 900, 600, 32, 5);

    p(cream, 5, 15, 85, 441, 29, 2118, 5);
    p(cream, 454, 15, 85, 441, 29, 2118, 5);

    p(brass, 408, 0, 925, 13, 19, 310, 5);
    p(brass, 479, 0, 925, 13, 19, 310, 5);
  }

  // ─────────────── 바닥 ───────────────

  const outline = [
    [0, 0],
    [12800, 0],
    [12800, 6100],
    [9700, 6100],
    [9700, 9600],
    [3400, 9600],
    [3400, 8200],
    [0, 8200]
  ];

  const floorMap = texture(floorCanvas);
  floorMap.wrapS = THREE.ClampToEdgeWrapping;
  floorMap.wrapT = THREE.ClampToEdgeWrapping;

  const floorMat = material(0xffffff, floorMap, 0.72);
  const floor = prism(scene, floorMat, outline, -100, 100, "floor");

  floor.castShadow = false;
  floor.receiveShadow = true;

  {
    const geometry = floor.geometry;
    const pos = geometry.attributes.position;
    const uv = geometry.attributes.uv;

    for (let i = 0; i < pos.count; i++) {
      uv.setXY(
        i,
        pos.getX(i) / 12.8,
        -pos.getZ(i) / 9.6
      );
    }
    uv.needsUpdate = true;
  }

  // ─────────────── 빛 ───────────────

  const ambient = new THREE.HemisphereLight(
    0xfffcf5,
    0xe4dace,
    1.9
  );
  scene.add(ambient);

  const sunlight = new THREE.DirectionalLight(0xfff1d9, 1.75);
  sunlight.position.set(2.8, 12, -8.4);
  sunlight.target.position.set(6.4, 0, -4.8);
  sunlight.castShadow = true;

  sunlight.shadow.mapSize.set(2048, 2048);
  sunlight.shadow.camera.left = -9;
  sunlight.shadow.camera.right = 9;
  sunlight.shadow.camera.top = 8;
  sunlight.shadow.camera.bottom = -8;
  sunlight.shadow.camera.near = 0.1;
  sunlight.shadow.camera.far = 30;
  sunlight.shadow.camera.updateProjectionMatrix();
  sunlight.shadow.bias = -0.00015;
  sunlight.shadow.normalBias = 0.012;
  sunlight.shadow.radius = 3;

  scene.add(sunlight);
  scene.add(sunlight.target);

  const fill = new THREE.DirectionalLight(0xe3edff, 0.65);
  fill.position.set(13, 8, 3);
  fill.target.position.set(6.4, 0, -4.8);
  scene.add(fill);
  scene.add(fill.target);

  scene.updateMatrixWorld(true);
  return scene;
}
