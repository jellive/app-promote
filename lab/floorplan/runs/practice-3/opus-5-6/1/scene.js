export function createScene(THREE) {
  const scene = new THREE.Scene();
  const M = 0.001;

  // ───────── 치수 (mm) ─────────
  const CEIL = 2500, DOOR_HEAD = 2100, SILL = 900, WIN_HEAD = 2100;
  const OUT = 220, INN = 130;

  // 집 바깥면 윤곽
  const OUTLINE = [
    [0, 0], [12800, 0], [12800, 6100], [9700, 6100],
    [9700, 9600], [3400, 9600], [3400, 8200], [0, 8200],
  ];

  // ───────── 재질 ─────────
  const mat = (color, roughness = 0.8, metalness = 0) =>
    new THREE.MeshStandardMaterial({ color, roughness, metalness });

  const wallMat = mat(0xf3eee5, 0.95);
  const oak = mat(0xc79a68, 0.6);
  const oakDark = mat(0x8a6242, 0.65);
  const white = mat(0xf0efeb, 0.55);
  const cream = mat(0xe4dccd, 0.6);
  const stone = mat(0x55585b, 0.35);
  const steel = mat(0xb9bec3, 0.35, 0.5);
  const darkMetal = mat(0x35383b, 0.45, 0.4);
  const linen = mat(0xf5f2ec, 0.95);
  const sage = mat(0x8fa58f, 0.95);
  const navy = mat(0x4d6380, 0.95);
  const sofaBase = mat(0x66757f, 0.95);
  const sofaSeat = mat(0x7f8f99, 0.95);
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0xcfe6ef, roughness: 0.08, metalness: 0,
    transparent: true, opacity: 0.18, depthWrite: false,
  });

  // ───────── 상자 도우미: 그림 좌표(mm) → 장면(m) ─────────
  function planBox(parent, x0, y0, x1, y1, h0, h1, material, name) {
    const mesh = new THREE.Mesh(
      new THREE.BoxGeometry((x1 - x0) * M, (h1 - h0) * M, (y1 - y0) * M),
      material
    );
    mesh.position.set((x0 + x1) / 2 * M, (h0 + h1) / 2 * M, -(y0 + y1) / 2 * M);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    if (name) mesh.name = name;
    parent.add(mesh);
    return mesh;
  }

  // ───────── 벽 ─────────
  const walls = new THREE.Group();
  walls.name = "walls";
  scene.add(walls);
  const glasses = new THREE.Group();
  glasses.name = "glass_group";
  scene.add(glasses);
  let glassNo = 0;

  // 가로·세로 벽. openings: [시작, 끝, "door" | "window"] (벽 방향 좌표)
  function wall(name, x0, y0, x1, y1, openings = []) {
    const alongX = (x1 - x0) >= (y1 - y0);
    const start = alongX ? x0 : y0;
    const end = alongX ? x1 : y1;
    const piece = (a, b, h0, h1) => {
      if (b - a <= 0) return;
      if (alongX) planBox(walls, a, y0, b, y1, h0, h1, wallMat, name);
      else planBox(walls, x0, a, x1, b, h0, h1, wallMat, name);
    };
    let cur = start;
    for (const [a, b, type] of openings) {
      piece(cur, a, 0, CEIL);
      if (type === "door") {
        piece(a, b, DOOR_HEAD, CEIL);
      } else {
        piece(a, b, 0, SILL);
        piece(a, b, WIN_HEAD, CEIL);
        const gname = "glass_" + (++glassNo);
        const t = 8;
        let g;
        if (alongX) {
          const c = (y0 + y1) / 2;
          g = planBox(glasses, a, c - t, b, c + t, SILL, WIN_HEAD, glassMat, gname);
        } else {
          const c = (x0 + x1) / 2;
          g = planBox(glasses, c - t, a, c + t, b, SILL, WIN_HEAD, glassMat, gname);
        }
        g.castShadow = false;
        g.receiveShadow = false;
      }
      cur = b;
    }
    piece(cur, end, 0, CEIL);
  }

  // 비스듬한 벽: 중심선 양 끝점으로 만든다
  function slantedWall(name, ax, ay, bx, by, thickness) {
    const dx = bx - ax, dy = by - ay;
    const mesh = new THREE.Mesh(
      new THREE.BoxGeometry(Math.hypot(dx, dy) * M, CEIL * M, thickness * M),
      wallMat
    );
    mesh.position.set((ax + bx) / 2 * M, CEIL / 2 * M, -(ay + by) / 2 * M);
    mesh.rotation.y = Math.atan2(dy, dx);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.name = name;
    walls.add(mesh);
  }

  // 바깥벽 (두께 220)
  wall("wall_out_south", 0, 0, 12800, OUT, [[5500, 6500, "door"]]);
  wall("wall_out_east", 12800 - OUT, OUT, 12800, 6100 - OUT, [[1200, 2500, "window"]]);
  wall("wall_out_study_north", 9700 - OUT, 6100 - OUT, 12800, 6100, [[11200, 12200, "window"]]);
  wall("wall_out_living_east", 9700 - OUT, 6100, 9700, 9600 - OUT);
  wall("wall_out_north", 3400, 9600 - OUT, 9700, 9600, [[6600, 8900, "window"]]);
  wall("wall_out_step", 3400, 8200 - OUT, 3400 + OUT, 9600 - OUT);
  wall("wall_out_bedroom_north", 0, 8200 - OUT, 3400, 8200);
  wall("wall_out_west", 0, OUT, OUT, 8200 - OUT, [
    [1300, 2600, "window"],
    [6500, 7600, "window"],
  ]);

  // 안벽 (두께 130, 중심선 기준)
  const H = INN / 2;
  wall("wall_in_middle", 110, 3700 - H, 12690, 3700 + H, [
    [5700, 6800, "door"],
    [9150, 10050, "door"],
  ]);
  wall("wall_in_smallroom", 3900 - H, 110, 3900 + H, 3700, [[1460, 2260, "door"]]);
  wall("wall_in_living_west", 4900 - H, 3700, 4900 + H, 9490, [
    [4300, 5100, "door"],
    [7300, 8200, "door"],
  ]);
  wall("wall_in_study", 10600 - H, 3700, 10600 + H, 5990, [[4600, 5450, "door"]]);
  slantedWall("wall_in_slant_bedroom", 110, 5200, 4900, 6400, INN);
  slantedWall("wall_in_slant_kitchen", 7900, 110, 8800, 3700, INN);

  // ───────── 바닥 ─────────
  let seed = 7;
  const rnd = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };

  function makeFloorTexture() {
    const S = 0.16; // px / mm
    const canvas = document.createElement("canvas");
    canvas.width = 2048;
    canvas.height = 1536;
    const ctx = canvas.getContext("2d");
    const px = (x) => x * S;
    const py = (y) => (9600 - y) * S;

    // 나무 마루
    ctx.fillStyle = "#c39a6b";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    const plankH = 24;
    for (let r = 0; r * plankH < canvas.height; r++) {
      let x = -rnd() * 220;
      while (x < canvas.width) {
        const w = 170 + rnd() * 110;
        const l = 56 + rnd() * 9;
        ctx.fillStyle = `hsl(${30 + rnd() * 4}, 40%, ${l}%)`;
        ctx.fillRect(x, r * plankH, w, plankH);
        ctx.strokeStyle = "rgba(110,72,38,0.13)";
        ctx.lineWidth = 1;
        for (let k = 0; k < 3; k++) {
          const gy = r * plankH + 4 + rnd() * (plankH - 8);
          ctx.beginPath();
          ctx.moveTo(x + 4, gy);
          ctx.lineTo(x + w - 4, gy + (rnd() - 0.5) * 3);
          ctx.stroke();
        }
        ctx.fillStyle = "rgba(80,50,25,0.35)";
        ctx.fillRect(x, r * plankH, 1.5, plankH);
        x += w;
      }
      ctx.fillStyle = "rgba(80,50,25,0.3)";
      ctx.fillRect(0, r * plankH, canvas.width, 1.2);
    }

    // 타일 바닥 (현관, 부엌)
    function tiles(poly, size, hue, sat, light) {
      ctx.save();
      ctx.beginPath();
      poly.forEach(([x, y], i) =>
        i ? ctx.lineTo(px(x), py(y)) : ctx.moveTo(px(x), py(y)));
      ctx.closePath();
      ctx.clip();
      ctx.fillStyle = "#a9a59d";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      const s = size * S;
      for (let y = py(3700); y < canvas.height; y += s) {
        for (let x = px(3900); x < canvas.width; x += s) {
          ctx.fillStyle = `hsl(${hue}, ${sat}%, ${light + rnd() * 4}%)`;
          ctx.fillRect(x + 1, y + 1, s - 2, s - 2);
        }
      }
      ctx.restore();
    }
    tiles([[3900, 0], [3900, 3700], [8800, 3700], [7900, 110], [7900, 0]], 600, 38, 10, 74);
    tiles([[7900, 0], [7900, 110], [8800, 3700], [12800, 3700], [12800, 0]], 400, 200, 8, 80);

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 8;
    // ExtrudeGeometry 의 윗면 UV 는 m 단위 좌표이므로 집 크기로 나눈다
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(1 / 12.8, 1 / 9.6);
    return tex;
  }

  const outlineShape = new THREE.Shape(
    OUTLINE.map(([x, y]) => new THREE.Vector2(x * M, y * M))
  );

  const floorGeo = new THREE.ExtrudeGeometry(outlineShape, {
    depth: 0.1, bevelEnabled: false,
  });
  floorGeo.rotateX(-Math.PI / 2);
  floorGeo.translate(0, -0.1, 0);
  const floor = new THREE.Mesh(floorGeo, [
    new THREE.MeshStandardMaterial({ map: makeFloorTexture(), roughness: 0.65 }),
    mat(0xb5afa5, 0.9),
  ]);
  floor.name = "floor";
  floor.receiveShadow = true;
  scene.add(floor);

  // ───────── 천장: 아래에서만 보이는 면, 높이 2500 ─────────
  const ceilGeo = new THREE.ShapeGeometry(outlineShape);
  ceilGeo.rotateX(-Math.PI / 2);
  const ceiling = new THREE.Mesh(ceilGeo, new THREE.MeshStandardMaterial({
    color: 0xfaf8f4, roughness: 1,
    side: THREE.BackSide, shadowSide: THREE.DoubleSide,
  }));
  ceiling.position.y = CEIL * M;
  ceiling.name = "ceiling";
  ceiling.castShadow = true;
  scene.add(ceiling);

  // ───────── 가구 ─────────
  // front: 앞면이 향하는 쪽. N = 그림 위, S = 그림 아래, W = 그림 왼쪽
  // box(u0, d0, u1, d1, h0, h1): u = 폭 방향, d = 앞면에서 뒤로 들어간 깊이
  function item(name, x0, y0, x1, y1, front, build) {
    const group = new THREE.Group();
    group.name = name;
    scene.add(group);
    const side = front === "W";
    const W = side ? y1 - y0 : x1 - x0;
    const D = side ? x1 - x0 : y1 - y0;
    const box = (u0, d0, u1, d1, h0, h1, m) => {
      if (front === "S") return planBox(group, x0 + u0, y0 + d0, x0 + u1, y0 + d1, h0, h1, m);
      if (front === "N") return planBox(group, x0 + u0, y1 - d1, x0 + u1, y1 - d0, h0, h1, m);
      return planBox(group, x0 + d0, y0 + u0, x0 + d1, y0 + u1, h0, h1, m);
    };
    build(box, W, D);
    return group;
  }

  // 문 달린 수납장. 손잡이까지 상자 안에 들어간다
  function cabinet(box, W, D, height, doors, bodyMat, doorMat, topMat, topT = 30) {
    box(0, 0, W, D, 0, 60, bodyMat);
    box(0, 30, W, D, 60, height - topT, bodyMat);
    box(0, 0, W, D, height - topT, height, topMat);
    const w = W / doors;
    for (let i = 0; i < doors; i++) {
      box(i * w + 5, 14, (i + 1) * w - 5, 30, 68, height - topT - 8, doorMat);
      const hx = i % 2 === 0 ? (i + 1) * w - 45 : i * w + 33;
      const hc = height > 1200 ? 1050 : height - topT - 130;
      const hl = height > 1200 ? 160 : 60;
      box(hx, 3, hx + 12, 14, hc - hl, hc + hl, darkMetal);
    }
  }

  // 책상
  item("item_desk", 2100, 220, 3600, 870, "N", (box, W, D) => {
    box(0, 0, W, D, 705, 740, oak);
    box(0, 0, 35, D, 0, 705, white);
    box(W - 35, 0, W, D, 0, 705, white);
    box(35, D - 25, W - 35, D - 5, 300, 705, white);
    box(W - 440, 40, W - 35, D - 25, 90, 705, white);
    for (let i = 0; i < 3; i++) {
      const h = 100 + i * 200;
      box(W - 434, 24, W - 41, 40, h, h + 192, cream);
      box(W - 300, 12, W - 175, 24, h + 140, h + 152, darkMetal);
    }
  });

  // 작은 침대 (머리 = 그림 왼쪽)
  item("item_daybed", 220, 2685, 2220, 3635, "S", (box, W, D) => {
    box(0, 0, W, D, 0, 260, oak);
    box(0, 0, 45, D, 260, 800, oak);
    box(50, 20, W - 20, D - 20, 260, 440, linen);
    box(750, 10, W - 10, D - 10, 300, 465, sage);
    box(100, 170, 480, D - 170, 440, 540, white);
  });

  // 신발장
  item("item_shoes", 3965, 220, 4965, 620, "N", (box, W, D) => {
    cabinet(box, W, D, 1000, 3, cream, white, oak);
  });

  // 조리대
  item("item_counter", 9700, 220, 12580, 840, "N", (box, W, D) => {
    cabinet(box, W, D, 880, 5, cream, white, stone, 40);
    // 개수대
    box(500, 120, 1120, 500, 880, 886, steel);
    box(540, 155, 1080, 465, 886, 889, darkMetal);
    box(798, 515, 822, 540, 880, 1130, steel);
    box(798, 350, 822, 515, 1106, 1130, steel);
    // 화구
    box(1800, 90, 2420, 530, 880, 888, darkMetal);
    for (const [u, d] of [[1880, 210], [2160, 210]]) {
      box(u, d, u + 180, d + 180, 888, 892, steel);
    }
  });

  // 냉장고
  item("item_fridge", 11780, 2785, 12580, 3635, "W", (box, W, D) => {
    box(0, 0, W, D, 0, 40, darkMetal);
    box(0, 50, W, D, 40, 1770, steel);
    box(0, 0, W, D, 1770, 1800, steel);
    box(4, 20, W - 4, 50, 48, 640, white);
    box(4, 20, W - 4, 50, 650, 1762, white);
    box(50, 3, 70, 20, 380, 610, darkMetal);
    box(50, 3, 70, 20, 690, 1120, darkMetal);
  });

  // 식탁
  item("item_table", 9500, 1500, 11000, 2400, "S", (box, W, D) => {
    box(0, 0, W, D, 705, 740, oak);
    box(60, 60, W - 60, D - 60, 630, 705, oakDark);
    const t = 70, g = 30;
    for (const u of [g, W - g - t]) {
      for (const d of [g, D - g - t]) {
        box(u, d, u + t, d + t, 0, 705, oakDark);
      }
    }
  });

  // 소파 (TV장 쪽을 본다)
  item("item_sofa", 5600, 5900, 8000, 6850, "N", (box, W, D) => {
    box(0, 0, W, D, 0, 260, sofaBase);
    box(0, 0, 190, D, 260, 610, sofaBase);
    box(W - 190, 0, W, D, 260, 610, sofaBase);
    box(190, D - 220, W - 190, D, 260, 820, sofaBase);
    const w = (W - 380) / 3;
    for (let i = 0; i < 3; i++) {
      const a = 190 + i * w + 6, b = 190 + (i + 1) * w - 6;
      box(a, 12, b, D - 226, 260, 430, sofaSeat);
      box(a, D - 370, b, D - 226, 430, 780, sofaSeat);
    }
  });

  // TV장
  item("item_tv", 4965, 8930, 6465, 9380, "S", (box, W, D) => {
    cabinet(box, W, D, 480, 3, oakDark, oak, oakDark);
  });

  // 책장
  item("item_shelf", 11080, 3765, 12580, 4165, "N", (box, W, D) => {
    const height = 1900, t = 30, rows = 5;
    box(0, D - 20, W, D, 0, height, oakDark);
    box(0, 0, t, D - 20, 0, height, oak);
    box(W - t, 0, W, D - 20, 0, height, oak);
    box(W / 2 - t / 2, 6, W / 2 + t / 2, D - 20, t, height - t, oak);
    const step = (height - t) / rows;
    for (let i = 0; i <= rows; i++) {
      box(t, 0, W - t, D - 20, i * step, i * step + t, oak);
    }
    const covers = [0x8c4a3f, 0x4d6380, 0xd8c9a8, 0x6f8468, 0x3f4549, 0xc48a4a]
      .map((c) => mat(c, 0.85));
    for (let r = 0; r < rows; r++) {
      for (const [a, b] of [[t, W / 2 - t / 2], [W / 2 + t / 2, W - t]]) {
        let u = a + 8;
        const stop = a + (b - a) * (0.55 + rnd() * 0.35);
        while (u < stop) {
          const bw = 28 + rnd() * 30;
          const bh = 200 + rnd() * 90;
          const h0 = r * step + t;
          box(u, 70 + rnd() * 30, u + bw, D - 60, h0, h0 + bh,
            covers[Math.floor(rnd() * covers.length)]);
          u += bw + 2;
        }
      }
    }
  });

  // 작업대
  item("item_bench", 220, 3765, 1920, 4465, "N", (box, W, D) => {
    box(0, 0, W, D, 840, 900, oak);
    const t = 80;
    for (const u of [0, W - t]) {
      for (const d of [0, D - t]) {
        box(u, d, u + t, d + t, 0, 840, darkMetal);
      }
    }
    box(20, 20, W - 20, D - 20, 220, 250, oakDark);
    box(t, D - 40, W - t, D - 20, 250, 840, oakDark);
    box(t, 30, W - t, 60, 740, 840, darkMetal);
  });

  // 침대 (머리 = 그림 위쪽 벽)
  item("item_bed", 1000, 6080, 2500, 7980, "S", (box, W, D) => {
    box(0, 0, W, D, 0, 280, oakDark);
    box(0, D - 60, W, D, 280, 1000, oakDark);
    box(20, 20, W - 20, D - 65, 280, 490, linen);
    box(10, 10, W - 10, D - 650, 320, 520, navy);
    box(10, D - 650, W - 10, D - 520, 320, 530, linen);
    box(90, D - 460, W / 2 - 40, D - 100, 490, 600, white);
    box(W / 2 + 40, D - 460, W - 90, D - 100, 490, 600, white);
  });

  // 옷장
  item("item_wardrobe", 3620, 8780, 4520, 9380, "S", (box, W, D) => {
    cabinet(box, W, D, 2100, 2, oak, cream, oak);
  });

  // ───────── 빛 ─────────
  scene.add(new THREE.HemisphereLight(0xffffff, 0xd9cfc0, 1.7));

  const sun = new THREE.DirectionalLight(0xfff0d8, 2.0);
  sun.position.set(-3.6, 9, -11.8);
  sun.target.position.set(6.4, 0, -4.8);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.camera.left = -10;
  sun.shadow.camera.right = 10;
  sun.shadow.camera.top = 10;
  sun.shadow.camera.bottom = -10;
  sun.shadow.camera.near = 0.5;
  sun.shadow.camera.far = 35;
  sun.shadow.bias = -0.0005;
  sun.shadow.normalBias = 0.03;
  scene.add(sun, sun.target);

  // 방마다 은은한 빛 (보이는 기구는 없다)
  for (const [x, y, power] of [
    [2000, 1900, 1.1],  // 작은방
    [6300, 2000, 1.2],  // 현관
    [10300, 1300, 1.1], // 부엌
    [3300, 7200, 1.1],  // 침실
    [3000, 4900, 1.0],  // 작업실
    [7300, 7600, 1.3],  // 거실
    [7600, 4900, 1.1],  // 거실 아래쪽
    [11600, 5000, 0.9], // 서재
  ]) {
    const lamp = new THREE.PointLight(0xffe6c4, power, 6, 2);
    lamp.position.set(x * M, 1.55, -y * M);
    scene.add(lamp);
  }

  return scene;
}
