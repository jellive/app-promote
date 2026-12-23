export function createScene(THREE) {
  const scene = new THREE.Scene();
  const mm = 0.001;
  const PI = Math.PI;

  // 도면 좌표와 가구 치수는 mm 단위로 계산한다.
  // 도면의 (x, y)는 장면의 (x, 높이, -y)에 대응한다.
  const H = 2400;
  const HEAD = 2100;
  const SILL = 900;

  const architecture = new THREE.Group();
  architecture.name = "architecture";
  scene.add(architecture);

  function material(color, roughness = 0.8, metalness = 0, map = null) {
    return new THREE.MeshStandardMaterial({
      color,
      roughness,
      metalness,
      map
    });
  }

  function mesh(parent, geometry, mat, x = 0, y = 0, z = 0) {
    const obj = new THREE.Mesh(geometry, mat);
    obj.position.set(x * mm, y * mm, z * mm);
    obj.castShadow = true;
    obj.receiveShadow = true;
    parent.add(obj);
    return obj;
  }

  // 모서리를 둥글게 하면서 원래 상자의 외곽 치수를 유지한다.
  function boxGeometry(w, h, d, radius = 0) {
    const r = Math.min(radius, w / 2, h / 2, d / 2);

    if (r <= 0) {
      return new THREE.BoxGeometry(w * mm, h * mm, d * mm);
    }

    const g = new THREE.BoxGeometry(2, 2, 2, 7, 7, 7);
    const p = g.attributes.position;
    const n = g.attributes.normal;
    const uv = g.attributes.uv;
    const v = new THREE.Vector3();

    for (let i = 0; i < p.count; i++) {
      const a = p.getX(i);
      const b = p.getY(i);
      const c = p.getZ(i);
      const sx = Math.sign(a);
      const sy = Math.sign(b);
      const sz = Math.sign(c);

      v.set(
        sx * Math.max(0, (Math.abs(a) * 7 - 1) / 6),
        sy * Math.max(0, (Math.abs(b) * 7 - 1) / 6),
        sz * Math.max(0, (Math.abs(c) * 7 - 1) / 6)
      ).normalize();

      const x = sx * (w / 2 - r) + v.x * r;
      const y = sy * (h / 2 - r) + v.y * r;
      const z = sz * (d / 2 - r) + v.z * r;

      if (Math.abs(n.getY(i)) > 0.5) {
        uv.setXY(i, x / w + 0.5, 0.5 - z / d);
      } else if (Math.abs(n.getX(i)) > 0.5) {
        uv.setXY(i, z / d + 0.5, y / h + 0.5);
      } else {
        uv.setXY(i, x / w + 0.5, y / h + 0.5);
      }

      p.setXYZ(i, x * mm, y * mm, z * mm);
      n.setXYZ(i, v.x, v.y, v.z);
    }

    g.computeBoundingBox();
    g.computeBoundingSphere();
    return g;
  }

  // 외부 이미지 없이 재현 가능한 나뭇결을 만든다.
  let seed = 17321;
  function random() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  }

  function canvasTexture(width, height, draw) {
    if (typeof document === "undefined") return null;

    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;

    draw(ctx, width, height);

    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = 4;
    return texture;
  }

  const woodTexture = canvasTexture(512, 512, (ctx, w, h) => {
    ctx.fillStyle = "#faf7f1";
    ctx.fillRect(0, 0, w, h);

    for (let i = 0; i < 850; i++) {
      const y = random() * h;
      const amplitude = 0.4 + random() * 2.5;
      const phase = random() * PI * 2;

      ctx.beginPath();
      for (let x = 0; x <= w; x += 8) {
        const yy = y + Math.sin(x / 70 + phase) * amplitude
          + Math.sin(x / 21 + phase) * 0.4;
        if (x === 0) ctx.moveTo(x, yy);
        else ctx.lineTo(x, yy);
      }

      ctx.strokeStyle = `rgba(115,84,48,${0.015 + random() * 0.065})`;
      ctx.lineWidth = 0.3 + random() * 1.6;
      ctx.stroke();
    }
  });

  const wallMat = material(0xf2efe8, 0.94);
  const floorSide = material(0xb8a994);
  const oak = material(0xd6b68b, 0.64, 0, woodTexture);
  const lightOak = material(0xe6cfac, 0.65, 0, woodTexture);
  const walnut = material(0x966946, 0.62, 0, woodTexture);
  const darkWood = material(0x654b38, 0.7, 0, woodTexture);
  const ivory = material(0xf3f1e9, 0.7);
  const enamel = material(0xf7f8f6, 0.32);
  const porcelain = material(0xf7f5ee, 0.23);
  const basinMat = material(0xe2e9e7, 0.35);
  const stone = material(0xe0dcd2, 0.5);
  const graphite = material(0x303638, 0.48, 0.18);
  const charcoal = material(0x454948, 0.7);
  const metal = material(0xb9bfbe, 0.34, 0.55);
  const steel = material(0xcbd0cd, 0.42, 0.38);
  const darkMetal = material(0x535a5c, 0.34, 0.38);
  const drum = material(0x26363c, 0.22, 0.25);
  const sofaFabric = material(0x52736e, 0.96);
  const sofaCushion = material(0x63867e, 0.98);
  const linen = material(0xeee9df, 0.98);
  const duvet = material(0xa5b9b5, 0.98);
  const blanket = material(0x738f8a, 0.98);
  const cabinet = material(0xd8ded5, 0.75);
  const cabinetLight = material(0xe4e8e0, 0.75);

  // 평면 다각형을 수직으로 압출한다.
  function prism(parent, points, bottom, top, mat) {
    const shape = new THREE.Shape();

    points.forEach(([x, y], i) => {
      if (i === 0) shape.moveTo(x * mm, y * mm);
      else shape.lineTo(x * mm, y * mm);
    });
    shape.closePath();

    const geometry = new THREE.ExtrudeGeometry(shape, {
      depth: (top - bottom) * mm,
      bevelEnabled: false,
      steps: 1
    });

    const obj = mesh(parent, geometry, mat, 0, bottom, 0);
    obj.rotation.x = -PI / 2;
    return obj;
  }

  // 바닥 무늬도 도면의 실제 좌표에 맞춘다.
  const floorTexture = canvasTexture(2280, 1760, (ctx, w, h) => {
    const scale = 0.2;
    ctx.fillStyle = "#bda58a";
    ctx.fillRect(0, 0, w, h);

    const plankColors = [
      "#dfc8aa", "#e2ccae", "#dcc4a5",
      "#e4ceb0", "#dfc6a6", "#e0c9ac"
    ];

    const plankHeight = 36;
    const plankLength = 240;

    for (let row = 0; row * plankHeight < h; row++) {
      const y = row * plankHeight;
      const offset = (row % 3) * 80;

      for (let x = -offset; x < w; x += plankLength) {
        ctx.fillStyle = plankColors[
          Math.floor(random() * plankColors.length)
        ];

        ctx.fillRect(
          x + 0.45, y + 0.45,
          plankLength - 0.9, plankHeight - 0.9
        );

        for (let k = 0; k < 12; k++) {
          const yy = y + 2 + random() * (plankHeight - 4);
          ctx.beginPath();
          ctx.moveTo(x + 1, yy);
          ctx.bezierCurveTo(
            x + 65, yy + random() * 3 - 1.5,
            x + 160, yy + random() * 3 - 1.5,
            x + plankLength - 1, yy
          );
          ctx.strokeStyle = `rgba(117,82,46,${0.025 + random() * 0.045})`;
          ctx.lineWidth = 0.55;
          ctx.stroke();
        }
      }
    }

    function tiles(x0, y0, x1, y1, size, colors, grout) {
      const left = x0 * scale;
      const top = h - y1 * scale;
      const width = (x1 - x0) * scale;
      const height = (y1 - y0) * scale;
      const side = size * scale;

      ctx.save();
      ctx.beginPath();
      ctx.rect(left, top, width, height);
      ctx.clip();
      ctx.fillStyle = grout;
      ctx.fillRect(left, top, width, height);

      for (let y = top; y < top + height; y += side) {
        for (let x = left; x < left + width; x += side) {
          ctx.fillStyle = colors[Math.floor(random() * colors.length)];
          ctx.fillRect(x + 0.55, y + 0.55, side - 1.1, side - 1.1);
        }
      }
      ctx.restore();
    }

    tiles(
      0, 0, 3300, 3000, 400,
      ["#c6d0cc", "#c9d3cf", "#c3ceca", "#cbd4d0"],
      "#a6b3ae"
    );

    tiles(
      7600, 0, 11400, 3000, 600,
      ["#dedbd2", "#e3e0d8", "#dfddd4", "#e1ded6"],
      "#bebbb3"
    );
  });

  const floorMat = material(
    floorTexture ? 0xffffff : 0xdfc7a7,
    0.83, 0, floorTexture
  );

  const floor = prism(
    architecture,
    [
      [0, 0],
      [11400, 0],
      [11400, 8800],
      [4200, 8800],
      [4200, 6500],
      [0, 6500]
    ],
    -100, 0,
    [floorMat, floorSide]
  );

  floor.name = "floor";
  floor.castShadow = false;

  {
    const position = floor.geometry.attributes.position;
    const uv = floor.geometry.attributes.uv;

    for (let i = 0; i < position.count; i++) {
      uv.setXY(
        i,
        position.getX(i) / 11.4,
        position.getY(i) / 8.8
      );
    }
    uv.needsUpdate = true;
  }

  // 벽의 각 구간은 두께가 있는 닫힌 입체이다.
  let wallNumber = 0;

  function wallBox(x0, y0, x1, y1, bottom = 0, top = H) {
    if (x1 <= x0 || y1 <= y0 || top <= bottom) return;

    const obj = mesh(
      architecture,
      boxGeometry(x1 - x0, top - bottom, y1 - y0),
      wallMat,
      (x0 + x1) / 2,
      (bottom + top) / 2,
      -(y0 + y1) / 2
    );

    obj.name = `wall_${++wallNumber}`;
    return obj;
  }

  // openings = [시작 좌표, 끝 좌표, 개구부 하단 높이]
  // 문은 하단 높이 0, 창은 900이다.
  function straightWall(horizontal, a, b, low, high, openings = []) {
    function section(start, end, bottom, top) {
      if (horizontal) {
        wallBox(start, low, end, high, bottom, top);
      } else {
        wallBox(low, start, high, end, bottom, top);
      }
    }

    let cursor = a;

    for (const [start, end, sill] of openings) {
      section(cursor, start, 0, H);

      if (sill > 0) section(start, end, 0, sill);
      section(start, end, HEAD, H);

      cursor = end;
    }

    section(cursor, b, 0, H);
  }

  function horizontalWall(x0, x1, y0, y1, openings) {
    straightWall(true, x0, x1, y0, y1, openings);
  }

  function verticalWall(y0, y1, x0, x1, openings) {
    straightWall(false, y0, y1, x0, x1, openings);
  }

  // 외벽 두께 200
  // 남쪽 외벽과 현관 출입구
  horizontalWall(0, 11400, 0, 200, [
    [5000, 6000, 0]
  ]);

  // 서쪽 외벽과 침실 창
  verticalWall(200, 6300, 0, 200, [
    [3900, 5300, SILL]
  ]);

  // 침실 북쪽 외벽
  horizontalWall(0, 4400, 6300, 6500, [
    [1500, 2600, SILL]
  ]);

  // 거실 서쪽의 꺾인 외벽
  verticalWall(6500, 8600, 4200, 4400);

  // 거실과 서재 북쪽 외벽
  horizontalWall(4200, 11400, 8600, 8800, [
    [5200, 7200, SILL]
  ]);

  // 동쪽 외벽과 부엌 및 서재 창
  verticalWall(200, 8600, 11200, 11400, [
    [900, 2000, SILL],
    [5200, 6500, SILL]
  ]);

  // 내벽 두께 120
  // 침실·거실·서재와 욕실·현관·부엌 사이의 가로벽
  horizontalWall(200, 11200, 2940, 3060, [
    [5400, 6500, 0],
    [9300, 10150, 0]
  ]);

  // 욕실과 현관 사이
  verticalWall(200, 2940, 3240, 3360, [
    [1200, 2000, 0]
  ]);

  // 현관과 부엌 사이
  verticalWall(200, 2940, 7540, 7660, [
    [1500, 2400, 0]
  ]);

  // 침실과 거실 사이
  verticalWall(3060, 6300, 4240, 4360, [
    [4100, 5000, 0]
  ]);

  // 거실과 서재 사이의 사선벽
  // 중심선은 (8000,3000)에서 (8900,8700)까지 이어진다.
  // 벽에 수직인 방향의 실제 두께가 120이 되도록 계산한다.
  {
    const slope = 900 / 5700;
    const halfWidth = 60 * Math.hypot(1, slope);

    const centerX = y => 8000 + (y - 3000) * slope;
    const y0 = 3060;
    const y1 = 8600;

    const diagonal = prism(
      architecture,
      [
        [centerX(y0) - halfWidth, y0],
        [centerX(y0) + halfWidth, y0],
        [centerX(y1) + halfWidth, y1],
        [centerX(y1) - halfWidth, y1]
      ],
      0, H, wallMat
    );

    diagonal.name = "wall_diagonal";
  }

  // 가구의 로컬 좌표는 왼쪽 뒤 하단에서 시작한다.
  // turn은 정면(+Z)을 기준으로 한 90도 회전 횟수이다.
  function furniture(name, x0, y0, x1, y1, turn, build) {
    const group = new THREE.Group();
    group.name = name;
    group.position.set(
      (x0 + x1) * mm / 2,
      0,
      -(y0 + y1) * mm / 2
    );
    group.rotation.y = turn * PI / 2;
    scene.add(group);

    const rotated = Math.abs(turn) % 2 === 1;
    const W = rotated ? y1 - y0 : x1 - x0;
    const D = rotated ? x1 - x0 : y1 - y0;

    function box(x, y, z, w, h, d, mat, radius = 0) {
      return mesh(
        group,
        boxGeometry(w, h, d, radius),
        mat,
        x + w / 2 - W / 2,
        y + h / 2,
        z + d / 2 - D / 2
      );
    }

    function cylinder(x, y, z, radius, length, mat, front = false) {
      const obj = mesh(
        group,
        new THREE.CylinderGeometry(
          radius * mm, radius * mm, length * mm, 48
        ),
        mat,
        x - W / 2,
        y,
        z - D / 2
      );

      if (front) obj.rotation.x = PI / 2;
      return obj;
    }

    // 상판 또는 욕조의 안쪽이 실제로 비어 있는 테두리
    function rim(x, y, z, w, h, d, inset, radius, mat) {
      const shape = new THREE.Shape();
      const hw = w * mm / 2;
      const hd = d * mm / 2;

      shape.moveTo(-hw, -hd);
      shape.lineTo(hw, -hd);
      shape.lineTo(hw, hd);
      shape.lineTo(-hw, hd);
      shape.closePath();

      const a = hw - inset * mm;
      const b = hd - inset * mm;
      const r = Math.min(radius * mm, a, b);

      const hole = new THREE.Path();
      hole.moveTo(-a + r, -b);
      hole.lineTo(-a, -b + r);
      hole.lineTo(-a, b - r);
      hole.quadraticCurveTo(-a, b, -a + r, b);
      hole.lineTo(a - r, b);
      hole.quadraticCurveTo(a, b, a, b - r);
      hole.lineTo(a, -b + r);
      hole.quadraticCurveTo(a, -b, a - r, -b);
      hole.lineTo(-a + r, -b);
      hole.closePath();
      shape.holes.push(hole);

      const geometry = new THREE.ExtrudeGeometry(shape, {
        depth: h * mm,
        bevelEnabled: false,
        curveSegments: 14
      });

      const obj = mesh(
        group, geometry, mat,
        x + w / 2 - W / 2,
        y,
        z + d / 2 - D / 2
      );
      obj.rotation.x = -PI / 2;
      return obj;
    }

    build({ group, W, D, box, cylinder, rim });
    return group;
  }

  // 욕조 1600 × 750
  furniture("item_bath", 200, 200, 1800, 950, 0,
    ({ W, D, box, cylinder, rim }) => {
      box(0, 0, 0, W, 145, D, porcelain, 12);
      rim(0, 145, 0, W, 405, D, 78, 115, porcelain);
      box(79, 145, 79, W - 158, 4, D - 158, basinMat, 2);
      cylinder(245, 152, D / 2, 32, 6, metal);
      cylinder(245, 155.5, D / 2, 20, 1, darkMetal);
    }
  );

  // 세탁기 700 × 700
  furniture("item_washer", 2540, 2240, 3240, 2940, 0,
    ({ W, D, box, cylinder }) => {
      box(18, 0, 20, W - 36, 55, D - 65, charcoal, 9);
      box(0, 45, 0, W, 825, D - 42, enamel, 16);
      box(0, 870, 0, W, 30, D - 32, ivory, 7);

      box(12, 725, D - 45, W - 24, 120, 25, ivory, 6);
      box(34, 755, D - 20, 210, 58, 7, steel, 3);
      box(449, 751, D - 20, 191, 68, 8, graphite, 4);

      cylinder(350, 785, D - 12, 39, 20, steel, true);
      cylinder(350, 385, D - 36, 251, 36, steel, true);
      cylinder(350, 385, D - 19, 224, 24, graphite, true);
      cylinder(350, 385, D - 8, 190, 15, drum, true);
      cylinder(350, 385, D - 1, 154, 2, darkMetal, true);
    }
  );

  // 신발장 1300 × 400
  furniture("item_shoes", 3360, 2540, 4660, 2940, 0,
    ({ W, D, box }) => {
      box(38, 0, 24, W - 76, 80, D - 65, darkWood);
      box(0, 80, 0, W, 810, D - 25, lightOak, 5);

      const panelWidth = (W - 24) / 3;
      for (let i = 0; i < 3; i++) {
        const x = 6 + i * (panelWidth + 6);
        box(x, 88, D - 25, panelWidth, 788, 25, ivory, 4);
        box(x + 20, 835, D - 26, panelWidth - 40, 12, 3, darkWood);
      }

      box(0, 890, 0, W, 34, D, oak, 6);
    }
  );

  // 조리대 2900 × 600, 정면은 북쪽
  furniture("item_counter", 8300, 200, 11200, 800, 2,
    ({ W, D, box, cylinder, rim }) => {
      box(30, 0, 20, W - 60, 100, D - 90, charcoal);
      box(0, 100, 0, W, 745, D - 28, cabinet);

      const moduleWidth = W / 5;

      for (let i = 0; i < 5; i++) {
        const x = i * moduleWidth + 3;

        if (i === 3) {
          for (let j = 0; j < 3; j++) {
            box(
              x, 106 + j * 245, D - 28,
              moduleWidth - 6, 238, 26,
              cabinetLight, 4
            );
            box(
              x + 35, 312 + j * 245, D - 3,
              moduleWidth - 76, 9, 3, darkMetal
            );
          }
        } else {
          box(x, 106, D - 28, moduleWidth - 6, 730, 26,
            cabinetLight, 4);
          box(x + 35, 801, D - 3, moduleWidth - 76, 9, 3, darkMetal);
        }
      }

      // 조리대에 일체화된 싱크볼
      const sx = 530;
      const sw = 680;

      box(0, 845, 0, sx, 45, D, stone, 3);
      box(sx + sw, 845, 0, W - sx - sw, 45, D, stone, 3);
      box(sx, 845, 0, sw, 45, 65, stone);
      box(sx, 845, D - 65, sw, 45, 65, stone);
      rim(sx, 845, 65, sw, 45, D - 130, 39, 55, steel);
      box(sx + 39, 845, 104, sw - 78, 3, D - 208, darkMetal, 1);
      cylinder(sx + sw / 2, 851, D / 2, 32, 6, steel);

      // 상판에 매립된 조리면
      box(1880, 890, 74, 610, 8, 460, graphite, 4);
      for (const x of [2035, 2335]) {
        for (const z of [191, 417]) {
          cylinder(x, 899, z, 91, 2, darkMetal);
          cylinder(x, 900.5, z, 86, 1, graphite);
        }
      }
    }
  );

  // 냉장고 800 × 750
  furniture("item_fridge", 10400, 2190, 11200, 2940, 0,
    ({ W, D, box }) => {
      box(28, 0, 25, W - 56, 65, D - 80, graphite);
      box(0, 55, 0, W, 1785, D - 54, steel, 18);
      box(5, 65, D - 57, W - 10, 565, 57, enamel, 14);
      box(5, 647, D - 57, W - 10, 1188, 57, enamel, 14);
      box(24, 630, D - 51, W - 48, 17, 44, darkMetal, 4);
      box(35, 710, D - 4, 12, 390, 4, metal, 2);
    }
  );

  // 식탁 1600 × 900
  furniture("item_table", 6000, 5000, 7600, 5900, 0,
    ({ W, D, box }) => {
      for (const x of [95, W - 165]) {
        for (const z of [83, D - 153]) {
          box(x, 0, z, 70, 710, 70, walnut, 9);
        }
      }

      box(100, 625, 98, W - 200, 85, 34, walnut, 5);
      box(100, 625, D - 132, W - 200, 85, 34, walnut, 5);
      box(105, 625, 110, 34, 85, D - 220, walnut, 5);
      box(W - 139, 625, 110, 34, 85, D - 220, walnut, 5);
      box(0, 710, 0, W, 48, D, oak, 19);
    }
  );

  // 소파 850 × 1800, 정면은 동쪽
  furniture("item_sofa", 4400, 6600, 5250, 8400, 1,
    ({ W, D, box }) => {
      for (const x of [85, W - 145]) {
        for (const z of [90, D - 150]) {
          box(x, 0, z, 60, 105, 60, darkWood, 8);
        }
      }

      box(0, 85, 0, W, 255, D, sofaFabric, 48);
      box(0, 260, 0, W, 575, 205, sofaFabric, 62);

      box(0, 285, 64, 170, 365, D - 64, sofaFabric, 54);
      box(W - 170, 285, 64, 170, 365, D - 64, sofaFabric, 54);

      const cushionWidth = (W - 360) / 2;

      for (let i = 0; i < 2; i++) {
        const x = 176 + i * (cushionWidth + 8);

        box(
          x, 320, 202,
          cushionWidth, 165, D - 212,
          sofaCushion, 52
        );

        box(
          x, 455, 144,
          cushionWidth, 405, 195,
          sofaCushion, 67
        );
      }
    }
  );

  // 침대 2000 × 1500, 머리판은 서쪽
  furniture("item_bed", 200, 4400, 2200, 5900, 1,
    ({ W, D, box }) => {
      box(50, 0, 70, W - 100, 135, D - 135, darkWood, 14);
      box(0, 120, 0, W, 190, D, oak, 24);
      box(0, 235, 0, W, 585, 88, oak, 27);
      box(40, 330, 65, W - 80, 440, 52, linen, 25);

      box(20, 296, 91, W - 40, 226, D - 111, linen, 54);
      box(14, 466, 515, W - 28, 145, D - 526, duvet, 56);

      const pillowWidth = (W - 165) / 2;
      for (let i = 0; i < 2; i++) {
        box(
          55 + i * (pillowWidth + 55),
          515, 145,
          pillowWidth, 145, 365,
          linen, 67
        );
      }

      box(13, 580, 1490, W - 26, 57, 390, blanket, 25);
    }
  );

  // 옷장 1800 × 600, 정면은 북쪽
  furniture("item_wardrobe", 1800, 3060, 3600, 3660, 2,
    ({ W, D, box }) => {
      box(30, 0, 20, W - 60, 75, D - 60, darkWood);
      box(0, 75, 0, W, 2070, D - 35, oak, 5);
      box(0, 2145, 0, W, 35, D, oak, 5);

      const panelWidth = W / 4;

      for (let i = 0; i < 4; i++) {
        const x = i * panelWidth;
        box(
          x + 3, 87, D - 36,
          panelWidth - 6, 2048, 30,
          i % 2 ? lightOak : ivory, 4
        );

        const handleX = i % 2 === 0
          ? x + panelWidth - 34
          : x + 24;

        box(handleX, 865, D - 7, 11, 360, 7, darkMetal, 3);
      }
    }
  );

  // 책상 750 × 1600, 정면은 서쪽
  furniture("item_desk", 10450, 5100, 11200, 6700, -1,
    ({ W, D, box }) => {
      box(0, 707, 0, W, 43, D, lightOak, 12);

      box(30, 0, 35, 38, 707, D - 70, oak, 5);
      box(48, 475, 40, W - 96, 215, 32, oak, 4);

      const dx = W - 450;
      box(dx, 0, 36, 416, 705, D - 76, oak, 5);

      for (let i = 0; i < 3; i++) {
        box(
          dx + 7, 45 + i * 215, D - 43,
          402, 208, 31, ivory, 5
        );
        box(
          dx + 155, 205 + i * 215, D - 14,
          105, 10, 14, darkMetal, 4
        );
      }
    }
  );

  // 책장 1500 × 400
  furniture("item_shelf", 9400, 8200, 10900, 8600, 0,
    ({ W, D, box }) => {
      const height = 2050;
      const board = 32;

      box(0, 0, 0, W, 85, D, walnut, 4);
      box(0, 85, 0, W, height - 85, 19, lightOak);
      box(0, 85, 0, board, height - 85, D, oak, 4);
      box(W - board, 85, 0, board, height - 85, D, oak, 4);

      box(
        W / 2 - 14, 85, 19,
        28, height - 85, D - 19,
        oak, 3
      );

      for (let i = 1; i <= 5; i++) {
        const level = 85 + i * 387 - 30;
        box(
          board, level, 19,
          W - 2 * board, 30, D - 19,
          oak, 3
        );
      }

      box(0, height - 32, 0, W, 32, D, oak, 5);
    }
  );

  // 천장을 생략하여 평면과 실내를 모두 볼 수 있게 한다.
  const ambient = new THREE.HemisphereLight(
    0xfffaf0, 0xd8d9d5, 1.75
  );
  scene.add(ambient);

  const sunlight = new THREE.DirectionalLight(0xfff1da, 2.05);
  sunlight.position.set(3.5, 10, 3);
  sunlight.target.position.set(5.7, 0, -4.4);
  sunlight.castShadow = true;
  sunlight.shadow.mapSize.set(2048, 2048);
  sunlight.shadow.camera.left = -8;
  sunlight.shadow.camera.right = 8;
  sunlight.shadow.camera.top = 8;
  sunlight.shadow.camera.bottom = -8;
  sunlight.shadow.camera.near = 0.1;
  sunlight.shadow.camera.far = 30;
  sunlight.shadow.normalBias = 0.012;
  sunlight.shadow.bias = -0.00015;
  sunlight.shadow.camera.updateProjectionMatrix();
  scene.add(sunlight, sunlight.target);

  const fill = new THREE.DirectionalLight(0xe5efff, 0.65);
  fill.position.set(12, 7, -11);
  fill.target.position.set(5.7, 0, -4.4);
  scene.add(fill, fill.target);

  scene.updateMatrixWorld(true);
  return scene;
}
