export function createScene(THREE) {
  const scene = new THREE.Scene();
  const mm = 0.001;
  const H = 2400;

  // 모든 시공 치수는 평면도 기준 mm 단위로 지정한다.
  const material = (color, roughness = 0.82, metalness = 0) =>
    new THREE.MeshStandardMaterial({ color, roughness, metalness });

  const plaster = material(0xf3efe7);
  const oak = material(0xc79b70);
  const walnut = material(0x815a40);
  const darkWood = material(0x513e32);
  const cabinet = material(0xe7dfcf);
  const ivory = material(0xf8f5ee);
  const linen = material(0xe8e2d7);
  const sage = material(0x91aa9e);
  const deepSage = material(0x57786d);
  const sofaFabric = material(0x426b70);
  const sofaCushion = material(0x547e80);
  const metal = material(0x51483e, 0.38, 0.45);

  function mesh(parent, geometry, mat) {
    const obj = new THREE.Mesh(geometry, mat);
    obj.castShadow = true;
    obj.receiveShadow = true;
    parent.add(obj);
    return obj;
  }

  // 모서리를 둥글게 하되 지정한 외곽 치수를 유지한다.
  function roundedBox(w, h, d, radius) {
    if (radius <= 0) return new THREE.BoxGeometry(w, h, d);

    const r = Math.min(radius, w / 2, h / 2, d / 2);
    const geo = new THREE.BoxGeometry(2, 2, 2, 7, 7, 7);
    const pos = geo.attributes.position;
    const normal = geo.attributes.normal;
    const v = new THREE.Vector3();
    const n = new THREE.Vector3();
    const c = new THREE.Vector3();

    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i);
      c.copy(v).clampScalar(-0.15, 0.15);
      n.copy(v).sub(c).normalize();

      pos.setXYZ(
        i,
        Math.sign(v.x) * (w / 2 - r) + n.x * r,
        Math.sign(v.y) * (h / 2 - r) + n.y * r,
        Math.sign(v.z) * (d / 2 - r) + n.z * r
      );
      normal.setXYZ(i, n.x, n.y, n.z);
    }

    pos.needsUpdate = true;
    normal.needsUpdate = true;
    geo.computeBoundingBox();
    geo.computeBoundingSphere();
    return geo;
  }

  // x, y는 평면도의 왼쪽 아래 좌표, z는 바닥에서의 높이.
  function box(parent, mat, x, y, z, w, d, h, radius = 0) {
    const geo = roundedBox(w * mm, h * mm, d * mm, radius * mm);
    const obj = mesh(parent, geo, mat);
    obj.position.set(
      (x + w / 2) * mm,
      (z + h / 2) * mm,
      -(y + d / 2) * mm
    );
    return obj;
  }

  // 평면상의 다각형을 수직으로 돌출한다.
  function prism(parent, mat, points, bottom, top) {
    const shape = new THREE.Shape();

    points.forEach(([x, y], i) => {
      if (i === 0) shape.moveTo(x * mm, y * mm);
      else shape.lineTo(x * mm, y * mm);
    });
    shape.closePath();

    const geo = new THREE.ExtrudeGeometry(shape, {
      depth: (top - bottom) * mm,
      bevelEnabled: false,
      steps: 1
    });

    geo.rotateX(-Math.PI / 2);
    const obj = mesh(parent, geo, mat);
    obj.position.y = bottom * mm;
    return obj;
  }

  // 참나무 마루 무늬
  function makeFloorMaterial() {
    const size = 512;
    const pixels = new Uint8Array(size * size * 4);
    let seed = 72351;

    function random() {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return seed / 4294967296;
    }

    const tones = Array.from({ length: 24 }, () => random() * 14 - 7);

    for (let y = 0; y < size; y++) {
      const row = Math.floor(y / 64);
      const localY = y % 64;
      const offset = [0, 89, 174, 42, 135, 218, 68, 160][row];
      const line = (random() - 0.5) * 3;

      for (let x = 0; x < size; x++) {
        const u = (x + offset) % size;
        const plank = Math.floor(u / 256);
        const localX = u % 256;
        const phase = (x / size) * Math.PI * 2;

        const grain =
          2.3 * Math.sin(
            y * 0.78 + 0.85 * Math.sin(phase * 2 + row)
          ) +
          1.5 * Math.sin(
            y * 2.65 + 0.5 * Math.sin(phase * 4 + row)
          );

        const seam = localY === 0 ? -22 : localX === 0 ? -17 : 0;
        const variation =
          tones[row * 2 + plank] +
          grain + line + seam + (random() - 0.5) * 3;

        const i = (y * size + x) * 4;
        pixels[i] = 210 + variation;
        pixels[i + 1] = 181 + variation;
        pixels[i + 2] = 147 + variation;
        pixels[i + 3] = 255;
      }
    }

    const texture = new THREE.DataTexture(pixels, size, size);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.wrapS = THREE.RepeatWrapping;
    texture.wrapT = THREE.RepeatWrapping;
    texture.repeat.set(1 / 2.4, 1 / 1.44);
    texture.magFilter = THREE.LinearFilter;
    texture.minFilter = THREE.LinearMipmapLinearFilter;
    texture.generateMipmaps = true;
    texture.needsUpdate = true;

    return new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: texture,
      roughness: 0.76
    });
  }

  // 바닥 윗면의 높이는 정확히 0m.
  const floor = prism(
    scene,
    makeFloorMaterial(),
    [
      [0, 0],
      [9000, 0],
      [9000, 4800],
      [5200, 4800],
      [5200, 7400],
      [0, 7400]
    ],
    -100,
    0
  );
  floor.name = "floor";
  floor.castShadow = false;

  // 벽체
  const walls = new THREE.Group();
  walls.name = "walls";
  scene.add(walls);

  function wall(x0, y0, x1, y1, bottom = 0, top = H) {
    return box(
      walls, plaster,
      x0, y0, bottom,
      x1 - x0, y1 - y0, top - bottom
    );
  }

  function doorHeader(x0, y0, x1, y1) {
    wall(x0, y0, x1, y1, 2100, H);
  }

  function windowWall(x0, y0, x1, y1) {
    wall(x0, y0, x1, y1, 0, 900);
    wall(x0, y0, x1, y1, 2100, H);
  }

  // 남측 외벽과 현관문 (폭 1000)
  wall(0, 0, 4300, 200);
  doorHeader(4300, 0, 5300, 200);
  wall(5300, 0, 9000, 200);

  // 서측 외벽과 침실 창 (폭 1500)
  wall(0, 200, 200, 4800);
  windowWall(0, 4800, 200, 6300);
  wall(0, 6300, 200, 7200);

  // 북측 외벽과 식탁 쪽 창 (폭 1600)
  wall(0, 7200, 3000, 7400);
  windowWall(3000, 7200, 4600, 7400);
  wall(4600, 7200, 5200, 7400);

  // 꺾인 외벽과 동측 외벽
  wall(5000, 4800, 5200, 7200);
  wall(5000, 4600, 9000, 4800);
  wall(8800, 200, 9000, 4600);

  // 현관과 두 방 사이의 내벽 (중심선 y=2300, 두께 120)
  wall(200, 2240, 1500, 2360);
  doorHeader(1500, 2240, 2400, 2360);
  wall(2400, 2240, 5600, 2360);
  doorHeader(5600, 2240, 6600, 2360);
  wall(6600, 2240, 8800, 2360);

  // 침실과 거실 사이의 비스듬한 내벽
  // 중심선은 (3800,2300)에서 (2300,7300)까지 이어진다.
  // 중심선의 법선 방향으로 양쪽 60mm씩 두께를 준다.
  const slope = (2300 - 3800) / (7300 - 2300);
  const centerX = y => 3800 + slope * (y - 2300);
  const halfWidthX = 60 * Math.sqrt(1 + slope * slope);
  const southY = 2360;
  const northY = 7200;

  const diagonalWall = prism(
    walls,
    plaster,
    [
      [centerX(southY) - halfWidthX, southY],
      [centerX(southY) + halfWidthX, southY],
      [centerX(northY) + halfWidthX, northY],
      [centerX(northY) - halfWidthX, northY]
    ],
    0,
    H
  );
  diagonalWall.name = "wall_diagonal";

  // 가구마다 평면도상의 왼쪽 아래 모서리를 로컬 원점으로 쓴다.
  function furniture(name, x, y) {
    const group = new THREE.Group();
    group.name = name;
    group.position.set(x * mm, 0, -y * mm);
    scene.add(group);

    return (mat, px, py, bottom, w, d, h, r = 0) =>
      box(group, mat, px, py, bottom, w, d, h, r);
  }

  // 침대 — (200,5200), 2000 × 1500
  {
    const bed = furniture("item_bed", 200, 5200);

    // 받침과 목재 프레임
    bed(darkWood, 65, 65, 0, 1870, 1370, 115, 12);
    bed(oak, 0, 0, 105, 2000, 1500, 205, 24);
    bed(walnut, 0, 0, 300, 86, 1500, 540, 20);

    // 패브릭 헤드보드와 매트리스
    bed(linen, 72, 35, 350, 50, 1430, 455, 20);
    bed(ivory, 105, 20, 300, 1875, 1460, 220, 55);

    // 침구
    bed(sage, 615, 6, 435, 1375, 1488, 155, 52);
    bed(ivory, 560, 15, 505, 250, 1470, 98, 32);
    bed(deepSage, 1510, 8, 545, 325, 1484, 72, 24);

    bed(ivory, 150, 85, 505, 420, 615, 145, 68);
    bed(ivory, 150, 800, 505, 420, 615, 145, 68);
  }

  // 옷장 — (200,2360), 1200 × 600
  {
    const wardrobe = furniture("item_wardrobe", 200, 2360);

    wardrobe(darkWood, 40, 25, 0, 1120, 510, 90, 4);
    wardrobe(oak, 0, 0, 85, 1200, 550, 1990, 8);
    wardrobe(cabinet, 10, 550, 98, 586, 32, 1962, 5);
    wardrobe(cabinet, 604, 550, 98, 586, 32, 1962, 5);

    wardrobe(metal, 552, 582, 910, 15, 18, 235, 5);
    wardrobe(metal, 633, 582, 910, 15, 18, 235, 5);
  }

  // 식탁 — (3300,5600), 1200 × 800
  {
    const table = furniture("item_table", 3300, 5600);

    for (const x of [65, 1075]) {
      for (const y of [65, 675]) {
        table(walnut, x, y, 0, 60, 60, 708, 9);
      }
    }

    table(walnut, 95, 85, 615, 1010, 35, 93, 5);
    table(walnut, 95, 680, 615, 1010, 35, 93, 5);
    table(walnut, 85, 95, 615, 35, 610, 93, 5);
    table(walnut, 1080, 95, 615, 35, 610, 93, 5);

    table(oak, 0, 0, 705, 1200, 800, 45, 16);
  }

  // 소파 — (7900,2700), 900 × 1700
  {
    const sofa = furniture("item_sofa", 7900, 2700);

    for (const x of [85, 750]) {
      for (const y of [85, 1550]) {
        sofa(darkWood, x, y, 0, 65, 65, 125, 10);
      }
    }

    sofa(sofaFabric, 12, 12, 105, 876, 1676, 235, 55);

    // 동측 벽을 등지는 등받이
    sofa(sofaFabric, 720, 0, 225, 180, 1700, 635, 65);

    // 양쪽 팔걸이
    sofa(sofaFabric, 0, 0, 185, 805, 155, 455, 65);
    sofa(sofaFabric, 0, 1545, 185, 805, 155, 455, 65);

    // 좌방석과 등쿠션
    for (const y of [156, 854]) {
      sofa(sofaCushion, 14, y, 308, 685, 690, 165, 58);
      sofa(sofaCushion, 590, y, 430, 180, 690, 420, 72);
    }
  }

  // 신발장 — (2200,200), 1400 × 450
  {
    const shoes = furniture("item_shoes", 2200, 200);

    shoes(darkWood, 35, 20, 0, 1330, 375, 85, 6);
    shoes(cabinet, 0, 0, 80, 1400, 410, 735, 7);

    for (let i = 0; i < 3; i++) {
      const x = 8 + i * 464;
      shoes(ivory, x, 410, 95, 456, 24, 705, 5);
      shoes(metal, x + 170, 434, 720, 116, 16, 14, 4);
    }

    shoes(oak, 0, 0, 810, 1400, 450, 38, 9);
  }

  // 자연광과 실내 반사광
  const ambient = new THREE.HemisphereLight(0xfffaf1, 0xd9c9b7, 1.85);
  scene.add(ambient);

  const sunlight = new THREE.DirectionalLight(0xfff0d9, 1.65);
  sunlight.position.set(-6, 12, -8);
  sunlight.target.position.set(4.5, 0, -3.7);
  sunlight.castShadow = true;
  sunlight.shadow.mapSize.set(2048, 2048);
  sunlight.shadow.camera.left = -8;
  sunlight.shadow.camera.right = 8;
  sunlight.shadow.camera.top = 8;
  sunlight.shadow.camera.bottom = -8;
  sunlight.shadow.camera.near = 0.1;
  sunlight.shadow.camera.far = 35;
  sunlight.shadow.normalBias = 0.008;
  sunlight.shadow.bias = -0.00015;
  sunlight.shadow.camera.updateProjectionMatrix();
  scene.add(sunlight, sunlight.target);

  const fill = new THREE.DirectionalLight(0xe0edff, 0.65);
  fill.position.set(7, 8, 5);
  scene.add(fill);

  return scene;
}
