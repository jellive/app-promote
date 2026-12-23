export function createScene(THREE) {
  const scene = new THREE.Scene();

  // 모든 평면 치수는 mm로 작성하고, 메시를 만들 때 m로 변환한다.
  // 도면의 1356 px = 14200 mm, 725.75 px = 7600 mm.
  const M = 0.001;
  const H = 2600;
  const DOOR = 2100;
  const SILL = 900;
  const WINDOW = 2100;
  const OUTER = 240;
  const INNER = 140;

  const walls = new THREE.Group();
  walls.name = "walls";
  scene.add(walls);

  const floors = new THREE.Group();
  floors.name = "floors";
  scene.add(floors);

  function material(color, roughness = 0.75, metalness = 0) {
    return new THREE.MeshStandardMaterial({
      color,
      roughness,
      metalness
    });
  }

  const plaster = material(0xf2eee6, 0.91);
  const exterior = material(0xe8e3da, 0.9);
  const oak = material(0xb98c62);
  const lightOak = material(0xd5b38b);
  const darkOak = material(0x876044);
  const walnut = material(0x674b39);
  const ivory = material(0xeee9df);
  const linen = material(0xf4f0e8, 0.97);
  const sage = material(0x91aaa1, 0.94);
  const sageDark = material(0x617e76, 0.95);
  const sofaFabric = material(0x6e8985, 0.95);
  const sofaCushion = material(0x88a39c, 0.96);
  const charcoal = material(0x383b3b, 0.5);
  const metal = material(0xa7aaa8, 0.32, 0.65);
  const brass = material(0xb0986b, 0.36, 0.55);
  const ceramic = material(0xf8f7f3, 0.24);
  const stone = material(0xe4dfd6, 0.48);
  const cabinet = material(0x9ca9a1);
  const steel = material(0xc9cece, 0.36, 0.42);
  const darkSteel = material(0x626c6d, 0.38, 0.48);

  // 둥근 모서리도 주어진 직육면체의 범위 안에 있도록 만든다.
  function roundedGeometry(w, h, d, radius) {
    const r = Math.min(radius, w / 2, h / 2, d / 2);
    const geometry = new THREE.BoxGeometry(2, 2, 2, 7, 7, 7);
    const position = geometry.attributes.position;
    const normal = geometry.attributes.normal;
    const coreX = w / 2 - r;
    const coreY = h / 2 - r;
    const coreZ = d / 2 - r;

    function component(v) {
      return Math.sign(v) * Math.max(0, (Math.abs(v) * 7 - 1) / 6);
    }

    for (let i = 0; i < position.count; i++) {
      const x = position.getX(i);
      const y = position.getY(i);
      const z = position.getZ(i);

      let nx = component(x);
      let ny = component(y);
      let nz = component(z);
      const length = Math.hypot(nx, ny, nz) || 1;

      nx /= length;
      ny /= length;
      nz /= length;

      position.setXYZ(
        i,
        Math.sign(x) * coreX + nx * r,
        Math.sign(y) * coreY + ny * r,
        Math.sign(z) * coreZ + nz * r
      );
      normal.setXYZ(i, nx, ny, nz);
    }

    position.needsUpdate = true;
    normal.needsUpdate = true;
    geometry.computeBoundingBox();
    geometry.computeBoundingSphere();
    return geometry;
  }

  // x, y는 도면상 왼쪽 아래 모서리, z는 바닥에서의 높이이다.
  // w, d, h는 각각 도면상 가로, 세로, 실제 높이이다.
  function box(parent, mat, x, y, z, w, d, h, radius = 0) {
    if (w <= 0 || d <= 0 || h <= 0) return null;

    const geometry = radius > 0
      ? roundedGeometry(w * M, h * M, d * M, radius * M)
      : new THREE.BoxGeometry(w * M, h * M, d * M);

    const mesh = new THREE.Mesh(geometry, mat);
    mesh.position.set(
      (x + w / 2) * M,
      (z + h / 2) * M,
      -(y + d / 2) * M
    );
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  }

  function prism(parent, mat, points, bottom, height) {
    const shape = new THREE.Shape();
    shape.moveTo(points[0][0] * M, points[0][1] * M);

    for (let i = 1; i < points.length; i++) {
      shape.lineTo(points[i][0] * M, points[i][1] * M);
    }

    shape.closePath();

    const geometry = new THREE.ExtrudeGeometry(shape, {
      depth: height * M,
      bevelEnabled: false,
      steps: 1
    });

    geometry.rotateX(-Math.PI / 2);
    const mesh = new THREE.Mesh(geometry, mat);
    mesh.position.y = bottom * M;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  }

  // 외부 파일 없이 생성하는 바닥 무늬.
  function floorTexture(wood, base, size) {
    const n = 512;
    const data = new Uint8Array(n * n * 4);
    let seed = wood ? 3719 : 8173;

    function random() {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return seed / 4294967296;
    }

    const rowTone = Array.from({ length: 16 }, () => random() * 14 - 7);
    const tileTone = Array.from({ length: 16 }, () => random() * 7 - 3.5);

    for (let y = 0; y < n; y++) {
      for (let x = 0; x < n; x++) {
        const i = (y * n + x) * 4;
        let value;

        if (wood) {
          const row = Math.floor(y / 32);
          const localY = y % 32;
          const localX = (x + (row * 97) % 256) % 256;
          const grain =
            Math.sin(y * 1.8 + Math.sin(x * 0.024 + row) * 1.3) * 2.2 +
            Math.sin(y * 0.65 + x * 0.012) * 1.7;

          value = rowTone[row] + grain + (random() - 0.5) * 5;
          if (localY === 0) value -= 23;
          if (localX === 0) value -= 15;
          if (localY === 1) value += 4;
        } else {
          const col = Math.floor(x / 128);
          const row = Math.floor(y / 128);
          value = tileTone[row * 4 + col] + (random() - 0.5) * 4;

          if (x % 128 < 2 || y % 128 < 2) value -= 22;
        }

        for (let c = 0; c < 3; c++) {
          data[i + c] = Math.max(0, Math.min(255, base[c] + value));
        }
        data[i + 3] = 255;
      }
    }

    const texture = new THREE.DataTexture(data, n, n, THREE.RGBAFormat);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
    texture.repeat.set(1 / size, 1 / size);
    texture.magFilter = THREE.LinearFilter;
    texture.minFilter = THREE.LinearMipmapLinearFilter;
    texture.generateMipmaps = true;
    texture.anisotropy = 4;
    texture.needsUpdate = true;
    return texture;
  }

  const woodFloor = new THREE.MeshStandardMaterial({
    map: floorTexture(true, [208, 177, 143], 2.88),
    roughness: 0.8
  });

  const tileFloor = new THREE.MeshStandardMaterial({
    map: floorTexture(false, [214, 209, 197], 2.4),
    roughness: 0.76
  });

  const bathFloor = new THREE.MeshStandardMaterial({
    map: floorTexture(false, [183, 195, 194], 1.6),
    roughness: 0.72
  });

  // 바닥 윗면은 높이 0이며 외벽 바깥 윤곽과 일치한다.
  function floor(points, mat) {
    const mesh = prism(floors, mat, points, -100, 100);
    mesh.castShadow = false;
    return mesh;
  }

  const smallWallX = y => 3000 + (y - 120) * 900 / 4080;
  const kitchenWallX = y => 8900 + (7480 - y) * 800 / 3280;

  floor([
    [0, 4200],
    [9700, 4200],
    [kitchenWallX(7600), 7600],
    [0, 7600]
  ], woodFloor);

  floor([
    [9700, 4200],
    [14200, 4200],
    [14200, 7600],
    [kitchenWallX(7600), 7600]
  ], tileFloor);

  floor([
    [0, 0],
    [smallWallX(0), 0],
    [3900, 4200],
    [0, 4200]
  ], woodFloor);

  floor([
    [smallWallX(0), 0],
    [8600, 0],
    [8600, 1800],
    [11600, 1800],
    [11600, 4200],
    [3900, 4200]
  ], tileFloor);

  floor([
    [11600, 1800],
    [14200, 1800],
    [14200, 4200],
    [11600, 4200]
  ], bathFloor);

  // 개구부 자료는 [시작 좌표, 끝 좌표, 개구부 하단, 개구부 상단].
  const door = (a, b) => [a, b, 0, DOOR];
  const windowOpening = (a, b) => [a, b, SILL, WINDOW];

  function wallRun(horizontal, fixed, start, end, thickness, openings, mat) {
    function segment(a, b, bottom, top) {
      if (b <= a || top <= bottom) return;

      if (horizontal) {
        box(walls, mat, a, fixed, bottom, b - a, thickness, top - bottom);
      } else {
        box(walls, mat, fixed, a, bottom, thickness, b - a, top - bottom);
      }
    }

    let cursor = start;

    for (const [a, b, low, high] of openings) {
      segment(cursor, a, 0, H);
      segment(a, b, 0, low);
      segment(a, b, high, H);
      cursor = b;
    }

    segment(cursor, end, 0, H);
  }

  function horizontalWall(y, x0, x1, thickness, openings = [], mat = plaster) {
    wallRun(true, y, x0, x1, thickness, openings, mat);
  }

  function verticalWall(x, y0, y1, thickness, openings = [], mat = plaster) {
    wallRun(false, x, y0, y1, thickness, openings, mat);
  }

  // 외벽. 전체 외곽 14200 × 7600, 우측 아래 단차 5600 × 1800.
  horizontalWall(7360, 0, 14200, OUTER, [
    windowOpening(5900, 8200),
    windowOpening(11400, 12900)
  ], exterior);

  verticalWall(0, 240, 7360, OUTER, [
    windowOpening(1500, 2800),
    windowOpening(5200, 6600)
  ], exterior);

  horizontalWall(0, 0, 8600, OUTER, [
    door(5200, 6200)
  ], exterior);

  verticalWall(8360, 240, 1800, OUTER, [], exterior);

  horizontalWall(1800, 8360, 14200, OUTER, [], exterior);

  verticalWall(13960, 2040, 7360, OUTER, [
    windowOpening(2700, 3400)
  ], exterior);

  // 가로 내벽 중심선 y = 4200.
  horizontalWall(4130, 240, 13960, INNER, [
    door(1300, 2150),
    door(5900, 7000),
    door(10200, 11100),
    door(12500, 13300)
  ]);

  // 침실과 거실 사이.
  verticalWall(4630, 4270, 7360, INNER, [
    door(5300, 6200)
  ]);

  // 현관과 창고 사이.
  verticalWall(8410, 2040, 4130, INNER, [
    door(2700, 3500)
  ]);

  // 창고와 욕실 사이.
  verticalWall(11530, 2040, 4130, INNER);

  // 사선 벽은 중심선에 수직인 두께가 정확히 140 mm이다.
  // 끝면은 맞닿는 수평 벽의 표면에 맞추어 자른다.
  function diagonalWall(xAtY, y0, y1) {
    const x0 = xAtY(y0);
    const x1 = xAtY(y1);
    const slope = (x1 - x0) / (y1 - y0);
    const half = INNER * 0.5 * Math.sqrt(1 + slope * slope);

    prism(walls, plaster, [
      [x0 - half, y0],
      [x0 + half, y0],
      [x1 + half, y1],
      [x1 - half, y1]
    ], 0, H);
  }

  // 작은방 사선 중심선 (3000,120) → (3900,4200).
  diagonalWall(smallWallX, 240, 4130);

  // 부엌 사선 중심선 (8900,7480) → (9700,4200).
  diagonalWall(kitchenWallX, 4270, 7360);

  // 가구 그룹의 원점은 각각 도면상 가구의 왼쪽 아래 모서리이다.
  function furniture(name, x, y, w, d, build) {
    const group = new THREE.Group();
    group.name = name;
    group.position.set(x * M, 0, -y * M);
    scene.add(group);

    const part = (mat, px, py, pz, pw, pd, ph, r = 0) =>
      box(group, mat, px, py, pz, pw, pd, ph, r);

    build(part, w, d, group);
    return group;
  }

  // 침대 2000 × 1600.
  furniture("item_bed", 240, 5200, 2000, 1600, (p, w, d) => {
    p(walnut, 65, 60, 0, w - 130, d - 120, 155, 20);
    p(darkOak, 0, 0, 140, w, d, 160, 32);
    p(sageDark, 0, 0, 260, 115, d, 730, 35);
    p(linen, 105, 18, 290, w - 120, d - 36, 225, 65);

    p(linen, 145, 95, 505, 405, 645, 135, 65);
    p(linen, 145, 860, 505, 405, 645, 135, 65);

    p(sage, 540, 12, 490, 1450, d - 24, 105, 45);
    p(ivory, 535, 15, 584, 230, d - 30, 36, 16);
    p(sageDark, 1610, 20, 587, 285, d - 40, 28, 12);
  });

  // 옷장 2230 × 600.
  furniture("item_wardrobe", 2400, 6760, 2230, 600, (p, w, d) => {
    p(darkOak, 40, 50, 0, w - 80, d - 70, 95);
    p(oak, 0, 25, 90, w, d - 25, 2160, 5);

    const panelW = (w - 20) / 4;
    for (let i = 0; i < 4; i++) {
      const x = 10 + i * panelW;
      p(lightOak, x + 2, 12, 105, panelW - 4, 25, 2125, 4);
      const hx = i % 2 === 0 ? x + panelW - 45 : x + 32;
      p(brass, hx, 0, 930, 13, 17, 360, 5);
    }

    p(lightOak, 0, 12, 2240, w, d - 12, 30, 5);
  });

  // 책상 1400 × 650.
  furniture("item_desk", 240, 240, 1400, 650, (p, w, d) => {
    p(lightOak, 0, 0, 715, w, d, 45, 10);
    p(oak, 24, 30, 0, 45, d - 60, 720, 5);
    p(oak, 60, 30, 495, w - 120, 30, 215, 4);

    p(oak, 940, 25, 45, 435, 590, 675, 6);
    p(darkOak, 955, 40, 0, 405, 550, 55, 4);

    for (let i = 0; i < 3; i++) {
      p(lightOak, 950, 610, 65 + i * 215, 415, 25, 205, 5);
      p(brass, 1095, 630, 210 + i * 215, 125, 15, 13, 5);
    }
  });

  // 본체와 선반 판으로 구성된 개방형 수납장.
  function openShelf(p, w, d, height, count, faceNorth) {
    const t = 25;
    p(darkOak, 0, faceNorth ? 0 : d - 18, 0, w, 18, height);
    p(oak, 0, 0, 0, t, d, height, 3);
    p(oak, w - t, 0, 0, t, d, height, 3);

    for (let i = 0; i <= count; i++) {
      const z = i * (height - t) / count;
      p(lightOak, t, 0, z, w - 2 * t, d, t, 3);
    }
  }

  // 책장 1200 × 400.
  furniture("item_shelf", 2350, 3730, 1200, 400, (p, w, d) => {
    openShelf(p, w, d, 1820, 5, false);
    p(oak, w / 2 - 10, 0, 25, 20, d - 18, 1770, 2);
  });

  // 신발장 1400 × 400.
  furniture("item_shoes", 6960, 240, 1400, 400, (p, w, d) => {
    p(darkOak, 45, 30, 0, w - 90, d - 60, 75);
    p(oak, 0, 0, 70, w, d - 28, 900, 6);

    for (let i = 0; i < 3; i++) {
      const width = (w - 20) / 3;
      const x = 10 + i * width;
      p(ivory, x + 3, d - 35, 85, width - 6, 25, 860, 5);
      p(brass, x + width / 2 - 65, d - 15, 870, 130, 15, 12, 4);
    }

    p(lightOak, 0, 0, 960, w, d, 35, 7);
  });

  // 창고 선반 1500 × 450.
  furniture("item_rack", 8550, 2040, 1500, 450, (p, w, d) => {
    openShelf(p, w, d, 1650, 4, true);
  });

  // 욕조 1600 × 750. 외벽과 테두리, 오목한 내부를 연속된 면으로 만든다.
  furniture("item_bath", 11670, 2040, 1600, 750, (p, w, d, group) => {
    const vertices = [];
    const indices = [];
    const cornerSteps = 10;
    const ringLength = 4 * (cornerSteps + 1);

    function addRing(insetX, insetY, radius, height) {
      const x0 = insetX;
      const x1 = w - insetX;
      const y0 = insetY;
      const y1 = d - insetY;

      const centers = [
        [x1 - radius, y1 - radius],
        [x0 + radius, y1 - radius],
        [x0 + radius, y0 + radius],
        [x1 - radius, y0 + radius]
      ];

      for (let k = 0; k < 4; k++) {
        for (let j = 0; j <= cornerSteps; j++) {
          const a = (k + j / cornerSteps) * Math.PI / 2;
          vertices.push(
            (centers[k][0] + Math.cos(a) * radius) * M,
            height * M,
            -(centers[k][1] + Math.sin(a) * radius) * M
          );
        }
      }
    }

    const profiles = [
      [12, 12, 45, 0],
      [0, 0, 55, 30],
      [0, 0, 55, 510],
      [3, 3, 55, 536],
      [15, 15, 60, 550],
      [85, 65, 125, 550],
      [99, 79, 132, 540],
      [108, 88, 137, 515],
      [145, 112, 150, 190],
      [166, 136, 147, 140],
      [205, 165, 135, 115]
    ];

    for (const profile of profiles) addRing(...profile);

    for (let k = 0; k < profiles.length - 1; k++) {
      for (let i = 0; i < ringLength; i++) {
        const j = (i + 1) % ringLength;
        const a = k * ringLength + i;
        const b = k * ringLength + j;
        const c = a + ringLength;
        const e = b + ringLength;
        indices.push(a, b, e, a, e, c);
      }
    }

    const center = vertices.length / 3;
    vertices.push(w * M / 2, 0.115, -d * M / 2);
    const last = (profiles.length - 1) * ringLength;

    for (let i = 0; i < ringLength; i++) {
      indices.push(center, last + i, last + (i + 1) % ringLength);
    }

    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute(
      "position",
      new THREE.Float32BufferAttribute(vertices, 3)
    );
    geometry.setIndex(indices);
    geometry.computeVertexNormals();

    const tub = new THREE.Mesh(geometry, ceramic);
    tub.castShadow = true;
    tub.receiveShadow = true;
    group.add(tub);

    const drain = new THREE.Mesh(
      new THREE.CylinderGeometry(0.034, 0.034, 0.004, 32),
      metal
    );
    drain.position.set(0.32, 0.118, -0.375);
    group.add(drain);
  });

  // 소파 2200 × 900. 등받이는 도면상 아래쪽에 둔다.
  furniture("item_sofa", 5600, 5600, 2200, 900, (p, w, d) => {
    for (const x of [75, w - 135]) {
      for (const y of [80, d - 140]) {
        p(walnut, x, y, 0, 60, 60, 145, 10);
      }
    }

    p(sofaFabric, 12, 12, 110, w - 24, d - 24, 255, 65);
    p(sofaFabric, 0, 0, 280, w, 205, 560, 72);
    p(sofaFabric, 0, 65, 260, 180, d - 65, 385, 65);
    p(sofaFabric, w - 180, 65, 260, 180, d - 65, 385, 65);

    const cushionW = (w - 380) / 3;
    for (let i = 0; i < 3; i++) {
      const x = 190 + i * cushionW;
      p(sofaCushion, x + 5, 215, 335, cushionW - 10, 675, 165, 65);
      p(sofaCushion, x + 6, 120, 465, cushionW - 12, 220, 395, 75);
    }
  });

  // TV장 1000 × 450.
  furniture("item_tv", 4770, 6910, 1000, 450, (p, w, d) => {
    for (const x of [45, w - 85]) {
      for (const y of [45, d - 85]) {
        p(charcoal, x, y, 0, 40, 40, 115, 5);
      }
    }

    p(walnut, 0, 0, 100, w, d, 30, 5);
    p(walnut, 0, 0, 125, 25, d, 275, 3);
    p(walnut, w - 25, 0, 125, 25, d, 275, 3);
    p(walnut, 0, d - 20, 125, w, 20, 275);
    p(walnut, 485, 0, 125, 25, d, 275);
    p(oak, 25, 8, 250, 460, d - 28, 20, 3);
    p(oak, 515, 0, 135, 450, 25, 255, 5);
    p(lightOak, 0, 0, 395, w, d, 35, 6);
  });

  // 조리대 3060 × 620.
  furniture("item_counter", 10900, 6740, 3060, 620, (p, w, d) => {
    p(darkSteel, 40, 65, 0, w - 80, d - 95, 110);
    p(cabinet, 8, 32, 100, w - 16, d - 32, 765, 4);

    const unit = (w - 20) / 5;

    for (let i = 0; i < 5; i++) {
      const x = 10 + i * unit;
      if (i === 0 || i === 4) {
        for (let j = 0; j < 3; j++) {
          const z = 115 + j * 245;
          p(cabinet, x + 3, 12, z, unit - 6, 27, 236, 4);
          p(brass, x + unit / 2 - 85, 0, z + 185, 170, 16, 13, 5);
        }
      } else {
        p(cabinet, x + 3, 12, 115, unit - 6, 27, 725, 4);
        p(brass, x + unit / 2 - 85, 0, 785, 170, 16, 13, 5);
      }
    }

    // 상판에 매립된 싱크 부분.
    const sx = 1130;
    const sy = 100;
    const sw = 720;
    const sd = 410;

    p(stone, 0, 0, 860, sx, d, 40, 4);
    p(stone, sx + sw, 0, 860, w - sx - sw, d, 40, 4);
    p(stone, sx, 0, 860, sw, sy, 40, 3);
    p(stone, sx, sy + sd, 860, sw, d - sy - sd, 40, 3);

    p(steel, sx, sy, 865, sw, sd, 8, 3);
    p(metal, sx, sy, 870, sw, 15, 29, 3);
    p(metal, sx, sy + sd - 15, 870, sw, 15, 29, 3);
    p(metal, sx, sy, 870, 15, sd, 29, 3);
    p(metal, sx + sw - 15, sy, 870, 15, sd, 29, 3);
  });

  // 냉장고 850 × 800. 문은 도면상 왼쪽을 향한다.
  furniture("item_fridge", 13110, 5640, 850, 800, (p, w, d) => {
    p(charcoal, 65, 40, 0, w - 95, d - 80, 75, 10);
    p(steel, 48, 0, 65, w - 48, d, 1805, 35);

    p(darkSteel, 36, 15, 85, 24, d - 30, 1765, 7);
    p(steel, 15, 5, 75, 65, d - 10, 550, 23);
    p(steel, 15, 5, 640, 65, d - 10, 1225, 23);

    p(darkSteel, 0, 80, 245, 23, 23, 285, 9);
    p(darkSteel, 0, 80, 755, 23, 23, 580, 9);
  });

  // 식탁 1400 × 900.
  furniture("item_table", 10600, 5200, 1400, 900, (p, w, d) => {
    for (const x of [70, w - 140]) {
      for (const y of [70, d - 140]) {
        p(darkOak, x, y, 0, 70, 70, 715, 14);
      }
    }

    p(oak, 95, 90, 615, w - 190, 30, 105, 4);
    p(oak, 95, d - 120, 615, w - 190, 30, 105, 4);
    p(oak, 90, 100, 615, 30, d - 200, 105, 4);
    p(oak, w - 120, 100, 615, 30, d - 200, 105, 4);
    p(lightOak, 0, 0, 710, w, d, 55, 24);
  });

  // 천장은 생략하여 위에서 평면 전체를 볼 수 있게 한다.
  const ambient = new THREE.HemisphereLight(0xfffaf1, 0xd8d4cb, 1.85);
  scene.add(ambient);

  const sun = new THREE.DirectionalLight(0xfff1d9, 1.95);
  sun.position.set(1.5, 11, 2.5);
  sun.target.position.set(7.1, 0, -3.8);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.camera.left = -10;
  sun.shadow.camera.right = 10;
  sun.shadow.camera.top = 9;
  sun.shadow.camera.bottom = -9;
  sun.shadow.camera.near = 0.1;
  sun.shadow.camera.far = 32;
  sun.shadow.bias = -0.00015;
  sun.shadow.normalBias = 0.012;
  scene.add(sun, sun.target);

  const fill = new THREE.DirectionalLight(0xe4efff, 0.5);
  fill.position.set(4, 6, -5);
  scene.add(fill);

  return scene;
}
