export function createScene(THREE) {
  const scene = new THREE.Scene();

  // 평면도 좌표와 치수는 mm 단위로 작성한다.
  const M = 0.001;
  const H = 2500;
  const DOOR = 2100;
  const SILL = 900;
  const WINDOW = 2100;
  const OUTER = 220;
  const INNER = 130;

  const architecture = new THREE.Group();
  architecture.name = "architecture";
  scene.add(architecture);

  function material(color, roughness = 0.8, metalness = 0) {
    return new THREE.MeshStandardMaterial({
      color,
      roughness,
      metalness
    });
  }

  const wallMat = material(0xeeeae1, 0.93);
  const wallTop = material(0xd8d3c9, 0.95);
  const oak = material(0xc99c70);
  const lightOak = material(0xddba91);
  const walnut = material(0x80583f);
  const darkWood = material(0x624638);
  const charcoal = material(0x424a4b, 0.55, 0.18);
  const brass = material(0xb39561, 0.38, 0.55);
  const cream = material(0xf2eee5);
  const linen = material(0xe8dfd0);
  const white = material(0xf8f5ed);
  const sage = material(0x87a092);
  const deepSage = material(0x607d71);
  const blue = material(0x758f9e);
  const paleBlue = material(0xa5bdc7);
  const clay = material(0xb9765c);
  const paleClay = material(0xd6a48c);
  const stone = material(0xd9d7ce, 0.48);
  const steel = material(0xbfc5c5, 0.32, 0.48);
  const graphite = material(0x5c6568, 0.42, 0.35);

  // 이음매와 나뭇결이 있는 마루
  function makeFloorTexture() {
    const size = 1024;
    const data = new Uint8Array(size * size * 4);
    let seed = 328751;

    function random() {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return seed / 4294967296;
    }

    const rows = 16;
    const rowHeight = size / rows;
    const plankLength = size / 2;
    const tau = Math.PI * 2;

    for (let row = 0; row < rows; row++) {
      const offset = Math.floor(random() * plankLength);
      const tones = [random() * 12 - 6, random() * 12 - 6];
      const phase = random() * tau;

      for (let j = 0; j < rowHeight; j++) {
        const y = row * rowHeight + j;
        const grainLine = random() * 3 - 1.5;

        for (let x = 0; x < size; x++) {
          const u = (x + offset) % size;
          const plank = Math.floor(u / plankLength);
          const edge = u % plankLength;
          const wave = tau * x / size;
          const grain =
            Math.sin(j * 0.79 + 1.5 * Math.sin(wave * 2 + phase)) * 1.4 +
            Math.sin(j * 0.29 + Math.sin(wave * 4 + phase)) * 1.8 +
            Math.sin(j * 1.71 + 0.7 * Math.cos(wave * 3)) * 0.8;

          let value =
            tones[plank] + grainLine + grain + (random() - 0.5) * 3;

          if (j === 0 || edge === 0) value -= 25;
          else if (j === 1 || edge === 1) value -= 6;

          const i = (y * size + x) * 4;
          data[i] = 211 + value;
          data[i + 1] = 181 + value;
          data[i + 2] = 145 + value;
          data[i + 3] = 255;
        }
      }
    }

    const texture = new THREE.DataTexture(
      data,
      size,
      size,
      THREE.RGBAFormat
    );
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.wrapS = THREE.RepeatWrapping;
    texture.wrapT = THREE.RepeatWrapping;
    texture.repeat.set(1 / 3.6, 1 / 2.88);
    texture.magFilter = THREE.LinearFilter;
    texture.minFilter = THREE.LinearMipmapLinearFilter;
    texture.generateMipmaps = true;
    texture.anisotropy = 4;
    texture.needsUpdate = true;
    return texture;
  }

  const floorMat = new THREE.MeshStandardMaterial({
    map: makeFloorTexture(),
    roughness: 0.79
  });

  function polygon(points, bottom, height, mat, name) {
    const shape = new THREE.Shape();
    points.forEach(([x, y], i) => {
      if (i === 0) shape.moveTo(x * M, y * M);
      else shape.lineTo(x * M, y * M);
    });
    shape.closePath();

    const geometry = new THREE.ExtrudeGeometry(shape, {
      depth: height * M,
      bevelEnabled: false,
      steps: 1,
      curveSegments: 1
    });

    geometry.rotateX(-Math.PI / 2);
    const mesh = new THREE.Mesh(geometry, mat);
    mesh.position.y = bottom * M;
    mesh.name = name;
    mesh.castShadow = name !== "floor";
    mesh.receiveShadow = true;
    architecture.add(mesh);
    return mesh;
  }

  // 건물 외곽선과 일치하는 바닥
  polygon(
    [
      [0, 0],
      [12800, 0],
      [12800, 6100],
      [9700, 6100],
      [9700, 9600],
      [3400, 9600],
      [3400, 8200],
      [0, 8200]
    ],
    -100,
    100,
    [floorMat, material(0xb9a58c)],
    "floor"
  );

  // 수평 및 수직 벽체
  let wallIndex = 0;
  const wallMaterials = [
    wallMat, wallMat,
    wallTop, wallMat,
    wallMat, wallMat
  ];

  function wallBox(x1, y1, x2, y2, bottom = 0, top = H) {
    if (x2 <= x1 || y2 <= y1 || top <= bottom) return;

    const geometry = new THREE.BoxGeometry(
      (x2 - x1) * M,
      (top - bottom) * M,
      (y2 - y1) * M
    );

    const mesh = new THREE.Mesh(geometry, wallMaterials);
    mesh.position.set(
      (x1 + x2) * M / 2,
      (bottom + top) * M / 2,
      -(y1 + y2) * M / 2
    );
    mesh.name = "wall_" + (++wallIndex);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    architecture.add(mesh);
  }

  // 개구부는 실제로 비워 두고 상인방과 창턱 아래만 생성한다.
  function wallRun(horizontal, fixed, thickness, start, end, openings = []) {
    function segment(a, b, bottom = 0, top = H) {
      if (horizontal) {
        wallBox(a, fixed, b, fixed + thickness, bottom, top);
      } else {
        wallBox(fixed, a, fixed + thickness, b, bottom, top);
      }
    }

    let cursor = start;

    for (const [a, b, type] of openings) {
      segment(cursor, a);

      if (type === "window") {
        segment(a, b, 0, SILL);
        segment(a, b, WINDOW, H);
      } else {
        segment(a, b, DOOR, H);
      }

      cursor = b;
    }

    segment(cursor, end);
  }

  const horizontal = (y, t, a, b, openings) =>
    wallRun(true, y, t, a, b, openings);

  const vertical = (x, t, a, b, openings) =>
    wallRun(false, x, t, a, b, openings);

  // 외벽 220 mm
  // 남쪽 외벽과 현관 출입구
  horizontal(0, OUTER, 0, 12800, [
    [5500, 6500, "door"]
  ]);

  // 서쪽 외벽과 작은방, 침실 창
  vertical(0, OUTER, 220, 7980, [
    [1300, 2600, "window"],
    [6500, 7600, "window"]
  ]);

  // 침실 북쪽의 꺾인 외벽
  horizontal(7980, OUTER, 0, 3620);
  vertical(3400, OUTER, 8200, 9380);

  // 북쪽 외벽과 거실 창
  horizontal(9380, OUTER, 3400, 9700, [
    [6600, 8900, "window"]
  ]);

  // 거실 동쪽 외벽
  vertical(9480, OUTER, 5880, 9380);

  // 서재 북쪽 외벽과 창
  horizontal(5880, OUTER, 9700, 12800, [
    [11200, 12200, "window"]
  ]);

  // 동쪽 외벽과 부엌 창
  vertical(12580, OUTER, 220, 5880, [
    [1200, 2500, "window"]
  ]);

  // 내벽 130 mm
  // 중심선 y = 3700
  horizontal(3700 - INNER / 2, INNER, 220, 12580, [
    [5700, 6800, "door"],
    [9150, 10050, "door"]
  ]);

  // 작은방과 현관 사이
  vertical(3900 - INNER / 2, INNER, 220, 3635, [
    [1460, 2260, "door"]
  ]);

  // 침실, 작업실과 거실 사이
  vertical(4900 - INNER / 2, INNER, 3765, 9380, [
    [4300, 5100, "door"],
    [7300, 8200, "door"]
  ]);

  // 서재와 거실 사이
  vertical(10600 - INNER / 2, INNER, 3765, 5880, [
    [4600, 5450, "door"]
  ]);

  // 대각선 벽은 중심선에 수직한 방향으로 정확히 130 mm이다.
  // 양 끝의 절단면은 맞닿는 벽의 실내 면과 일치시킨다.
  function diagonalBetweenVerticals(x1, y1, x2, y2, left, right) {
    const slope = (y2 - y1) / (x2 - x1);
    const offset = INNER * 0.5 * Math.sqrt(1 + slope * slope);
    const at = x => y1 + slope * (x - x1);

    polygon(
      [
        [left, at(left) - offset],
        [right, at(right) - offset],
        [right, at(right) + offset],
        [left, at(left) + offset]
      ],
      0, H,
      [wallTop, wallMat],
      "wall_" + (++wallIndex)
    );
  }

  function diagonalBetweenHorizontals(x1, y1, x2, y2, lower, upper) {
    const slope = (x2 - x1) / (y2 - y1);
    const offset = INNER * 0.5 * Math.sqrt(1 + slope * slope);
    const at = y => x1 + slope * (y - y1);

    polygon(
      [
        [at(lower) - offset, lower],
        [at(lower) + offset, lower],
        [at(upper) + offset, upper],
        [at(upper) - offset, upper]
      ],
      0, H,
      [wallTop, wallMat],
      "wall_" + (++wallIndex)
    );
  }

  // 침실과 작업실 사이
  diagonalBetweenVerticals(110, 5200, 4900, 6400, 220, 4835);

  // 현관과 부엌 사이
  diagonalBetweenHorizontals(7900, 110, 8800, 3700, 220, 3635);

  // 가구용 모서리가 둥근 직육면체
  const geometryCache = new Map();

  function furnitureGeometry(w, d, h, radius) {
    const r = Math.min(radius, w / 2, d / 2, h / 2);
    const key = [w, d, h, r].join("_");

    if (geometryCache.has(key)) return geometryCache.get(key);

    let geometry;

    if (r <= 0) {
      geometry = new THREE.BoxGeometry(w * M, h * M, d * M);
    } else {
      const n = 7;
      geometry = new THREE.BoxGeometry(1, 1, 1, n, n, n);

      const pos = geometry.attributes.position;
      const normal = geometry.attributes.normal;
      const v = new THREE.Vector3();
      const direction = new THREE.Vector3();

      const halfX = w / 2;
      const halfY = h / 2;
      const halfZ = d / 2;

      function curve(t) {
        return Math.sign(t) *
          Math.max(0, (Math.abs(t) * 2 * n - 1) / (n - 1));
      }

      for (let i = 0; i < pos.count; i++) {
        v.fromBufferAttribute(pos, i);

        direction.set(
          curve(v.x),
          curve(v.y),
          curve(v.z)
        ).normalize();

        pos.setXYZ(
          i,
          (Math.sign(v.x) * (halfX - r) + direction.x * r) * M,
          (Math.sign(v.y) * (halfY - r) + direction.y * r) * M,
          (Math.sign(v.z) * (halfZ - r) + direction.z * r) * M
        );

        normal.setXYZ(i, direction.x, direction.y, direction.z);
      }

      pos.needsUpdate = true;
      normal.needsUpdate = true;
      geometry.computeBoundingBox();
      geometry.computeBoundingSphere();
    }

    geometryCache.set(key, geometry);
    return geometry;
  }

  // 가구의 원점은 평면도에서 해당 가구의 왼쪽 아래 모서리이다.
  function item(name, x, y, w, d) {
    const group = new THREE.Group();
    group.name = name;
    group.position.set(x * M, 0, -y * M);
    scene.add(group);

    function part(mat, px, py, bottom, width, depth, height, radius = 0) {
      const mesh = new THREE.Mesh(
        furnitureGeometry(width, depth, height, radius),
        mat
      );

      mesh.position.set(
        (px + width / 2) * M,
        (bottom + height / 2) * M,
        -(py + depth / 2) * M
      );

      mesh.castShadow = true;
      mesh.receiveShadow = true;
      group.add(mesh);
      return mesh;
    }

    return { group, part, w, d };
  }

  function legs(f, mat, height, size, inset) {
    for (const x of [inset, f.w - inset - size]) {
      for (const y of [inset, f.d - inset - size]) {
        f.part(mat, x, y, 0, size, size, height, 4);
      }
    }
  }

  // 책상 1500 × 650
  {
    const f = item("item_desk", 2100, 220, 1500, 650);
    const p = f.part;

    p(oak, 0, 0, 715, 1500, 650, 45, 12);
    p(walnut, 35, 35, 0, 55, 580, 715, 5);
    p(walnut, 1410, 35, 0, 55, 580, 715, 5);
    p(walnut, 90, 35, 490, 1320, 35, 225);
    p(lightOak, 1030, 65, 80, 380, 540, 635, 5);
    p(darkWood, 1050, 80, 0, 340, 490, 80);

    for (let i = 0; i < 3; i++) {
      const z = 91 + i * 205;
      p(oak, 1035, 605, z, 370, 22, 196, 4);
      p(brass, 1165, 627, z + 139, 110, 12, 12, 4);
    }
  }

  // 작은 침대 2000 × 950
  {
    const f = item("item_daybed", 220, 2685, 2000, 950);
    const p = f.part;

    legs(f, walnut, 145, 65, 65);
    p(oak, 0, 0, 130, 2000, 950, 180, 22);
    p(oak, 0, 0, 300, 70, 950, 390, 18);
    p(cream, 65, 12, 310, 1925, 926, 190, 58);
    p(blue, 530, 7, 480, 1465, 936, 105, 48);
    p(paleBlue, 530, 12, 560, 235, 926, 50, 23);
    p(white, 115, 115, 495, 375, 720, 140, 66);
    p(deepSage, 1680, 10, 574, 290, 930, 32, 15);
  }

  // 신발장 1000 × 400
  {
    const f = item("item_shoes", 3965, 220, 1000, 400);
    const p = f.part;

    p(darkWood, 35, 25, 0, 930, 340, 85);
    p(oak, 0, 0, 85, 1000, 370, 865, 5);
    p(lightOak, 0, 0, 950, 1000, 400, 35, 7);

    for (let i = 0; i < 2; i++) {
      p(cream, 6 + i * 497, 370, 91, 491, 22, 851, 4);
      p(brass, 466 + i * 55, 392, 720, 13, 8, 130, 3);
    }
  }

  // 조리대 2880 × 620
  {
    const f = item("item_counter", 9700, 220, 2880, 620);
    const p = f.part;

    p(graphite, 45, 25, 0, 2790, 525, 100);
    p(deepSage, 0, 0, 100, 2880, 565, 760);
    p(stone, 0, 0, 860, 2880, 620, 45, 8);

    for (let i = 0; i < 6; i++) {
      const x = i * 480 + 4;

      if (i === 0 || i === 5) {
        for (let j = 0; j < 3; j++) {
          const z = 106 + 251 * j;
          p(sage, x, 565, z, 472, 24, 244, 4);
          p(brass, x + 151, 589, z + 192, 170, 18, 12, 4);
        }
      } else {
        p(sage, x, 565, 106, 472, 24, 748, 4);
        p(brass, x + 151, 589, 792, 170, 18, 12, 4);
      }
    }
  }

  // 냉장고 800 × 850
  {
    const f = item("item_fridge", 11780, 2785, 800, 850);
    const p = f.part;

    p(graphite, 40, 75, 0, 720, 730, 80, 8);
    p(steel, 0, 75, 75, 800, 775, 1795, 24);
    p(graphite, 12, 50, 90, 776, 30, 1755, 8);
    p(steel, 5, 25, 95, 790, 55, 550, 16);
    p(steel, 5, 25, 657, 790, 55, 1203, 16);
    p(graphite, 52, 0, 770, 25, 28, 680, 11);
    p(graphite, 52, 0, 230, 25, 28, 290, 11);
  }

  // 식탁 1500 × 900
  {
    const f = item("item_table", 9500, 1500, 1500, 900);
    const p = f.part;

    legs(f, walnut, 710, 75, 85);
    p(walnut, 110, 105, 605, 1280, 45, 105, 5);
    p(walnut, 110, 750, 605, 1280, 45, 105, 5);
    p(walnut, 105, 130, 605, 45, 640, 105, 5);
    p(walnut, 1350, 130, 605, 45, 640, 105, 5);
    p(lightOak, 0, 0, 705, 1500, 900, 55, 25);
  }

  // 소파 2400 × 950, TV장 방향을 바라본다.
  {
    const f = item("item_sofa", 5600, 5900, 2400, 950);
    const p = f.part;

    legs(f, darkWood, 135, 65, 95);
    p(deepSage, 0, 0, 115, 2400, 950, 235, 70);
    p(deepSage, 0, 0, 300, 2400, 205, 565, 75);

    for (const x of [0, 2200]) {
      p(sage, x, 0, 260, 200, 950, 405, 76);
    }

    for (let i = 0; i < 3; i++) {
      const x = 205 + i * 665;
      p(sage, x, 270, 340, 657, 675, 175, 68);
      p(sage, x, 125, 455, 657, 245, 450, 85);
    }
  }

  // TV장 1500 × 450
  {
    const f = item("item_tv", 4965, 8930, 1500, 450);
    const p = f.part;

    legs(f, darkWood, 120, 45, 60);
    p(walnut, 0, 15, 110, 1500, 435, 35, 5);
    p(walnut, 0, 0, 480, 1500, 450, 40, 8);
    p(walnut, 0, 25, 145, 30, 425, 335);
    p(walnut, 1470, 25, 145, 30, 425, 335);
    p(darkWood, 30, 430, 145, 1440, 20, 335);

    for (const x of [492, 980]) {
      p(walnut, x, 25, 145, 28, 405, 335);
    }

    p(oak, 5, 5, 150, 485, 28, 325, 5);
    p(oak, 1010, 5, 150, 485, 28, 325, 5);
    p(walnut, 520, 35, 298, 460, 395, 25);
  }

  // 책장 1500 × 400
  {
    const f = item("item_shelf", 11080, 3765, 1500, 400);
    const p = f.part;

    p(walnut, 0, 0, 0, 1500, 400, 85);
    p(oak, 0, 0, 85, 1500, 22, 1890);
    p(oak, 0, 0, 85, 35, 400, 1915);
    p(oak, 1465, 0, 85, 35, 400, 1915);
    p(oak, 732, 22, 85, 36, 378, 1880);

    for (let i = 0; i <= 5; i++) {
      p(lightOak, 35, 22, 85 + i * 376, 1430, 378, 35, 3);
    }
  }

  // 작업대 1700 × 700
  {
    const f = item("item_bench", 220, 3765, 1700, 700);
    const p = f.part;

    legs(f, charcoal, 820, 60, 50);
    p(charcoal, 60, 55, 715, 1580, 45, 105);
    p(charcoal, 60, 600, 715, 1580, 45, 105);
    p(charcoal, 55, 75, 170, 50, 550, 55);
    p(charcoal, 1595, 75, 170, 50, 550, 55);
    p(charcoal, 105, 70, 180, 1490, 50, 55);
    p(oak, 0, 0, 815, 1700, 700, 65, 10);
    p(walnut, 110, 120, 540, 445, 485, 175, 5);
    p(lightOak, 115, 605, 545, 435, 22, 165, 4);
    p(charcoal, 260, 627, 630, 145, 18, 14, 4);
  }

  // 침대 1500 × 1900
  {
    const f = item("item_bed", 1000, 6080, 1500, 1900);
    const p = f.part;

    legs(f, darkWood, 145, 75, 80);
    p(walnut, 0, 0, 125, 1500, 1900, 200, 24);
    p(walnut, 0, 1815, 300, 1500, 85, 630, 24);
    p(linen, 45, 1780, 410, 1410, 70, 465, 32);
    p(white, 12, 10, 325, 1476, 1770, 235, 68);
    p(paleClay, 5, 0, 540, 1490, 1315, 145, 66);
    p(clay, 8, 30, 672, 1484, 325, 45, 21);
    p(linen, 12, 1090, 675, 1476, 225, 58, 28);

    for (const x of [65, 770]) {
      p(white, x, 1350, 550, 665, 390, 155, 72);
    }
  }

  // 옷장 900 × 600
  {
    const f = item("item_wardrobe", 3620, 8780, 900, 600);
    const p = f.part;

    p(walnut, 35, 55, 0, 830, 510, 90);
    p(oak, 0, 40, 90, 900, 560, 2040, 6);
    p(lightOak, 0, 15, 2130, 900, 585, 35, 6);

    for (let i = 0; i < 2; i++) {
      p(cream, 5 + i * 448, 18, 100, 442, 25, 2020, 5);
    }

    p(brass, 408, 0, 875, 14, 19, 295, 5);
    p(brass, 478, 0, 875, 14, 19, 295, 5);
  }

  // 천장을 열어 두어 평면과 각 방 내부를 볼 수 있게 한다.
  const hemisphere = new THREE.HemisphereLight(
    0xfffaf1,
    0xd7c9ba,
    1.75
  );
  scene.add(hemisphere);

  const sunlight = new THREE.DirectionalLight(0xfff0d9, 2.05);
  sunlight.position.set(-4, 14, 6);
  sunlight.target.position.set(6.4, 0, -4.8);
  sunlight.castShadow = true;
  sunlight.shadow.mapSize.set(2048, 2048);
  sunlight.shadow.camera.left = -9;
  sunlight.shadow.camera.right = 9;
  sunlight.shadow.camera.top = 9;
  sunlight.shadow.camera.bottom = -9;
  sunlight.shadow.camera.near = 0.5;
  sunlight.shadow.camera.far = 40;
  sunlight.shadow.normalBias = 0.012;
  sunlight.shadow.bias = -0.00015;
  scene.add(sunlight, sunlight.target);

  const fill = new THREE.DirectionalLight(0xe1edff, 0.65);
  fill.position.set(10, 8, -12);
  fill.target.position.set(6.4, 0, -4.8);
  scene.add(fill, fill.target);

  return scene;
}
