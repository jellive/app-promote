export function createScene(THREE) {
  const scene = new THREE.Scene();

  // ───────── 치수 (m, 평면도 좌표: x 오른쪽, y 위쪽) ─────────
  const CEIL = 2.6;
  const HEAD = 2.1;
  const SILL = 0.9;
  const T_OUT = 0.24;
  const T_IN = 0.14;

  // ───────── 무늬 ─────────
  let seed = 7;
  const rnd = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };

  function canvasTexture(size, meters, draw) {
    const c = document.createElement("canvas");
    c.width = c.height = size;
    draw(c.getContext("2d"), size);
    const t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(1 / meters, 1 / meters); // 바닥 UV 는 m 단위
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 8;
    return t;
  }

  function woodTexture(h, s, l) {
    return canvasTexture(512, 1.2, (ctx, S) => {
      const n = 8;
      const ph = S / n;
      for (let i = 0; i < n; i++) {
        const cut = Math.floor(rnd() * S);
        for (let k = 0; k < 2; k++) {
          const L = l + (rnd() - 0.5) * 8;
          ctx.fillStyle = `hsl(${h}, ${s}%, ${L}%)`;
          if (k === 0) ctx.fillRect(0, i * ph, cut, ph);
          else ctx.fillRect(cut, i * ph, S - cut, ph);
        }
        for (let g = 0; g < 9; g++) {
          ctx.fillStyle = `hsla(${h}, ${s}%, ${l - 22}%, ${0.05 + rnd() * 0.08})`;
          ctx.fillRect(0, i * ph + rnd() * ph, S, 1);
        }
        ctx.fillStyle = `hsla(${h}, ${s}%, ${l - 32}%, 0.55)`;
        ctx.fillRect(0, i * ph, S, 1.5);
        ctx.fillRect(cut, i * ph, 1.5, ph);
      }
    });
  }

  function tileTexture(h, s, l) {
    return canvasTexture(256, 0.6, (ctx, S) => {
      ctx.fillStyle = `hsl(${h}, ${s}%, ${l - 14}%)`;
      ctx.fillRect(0, 0, S, S);
      const half = S / 2;
      for (let i = 0; i < 2; i++) {
        for (let j = 0; j < 2; j++) {
          ctx.fillStyle = `hsl(${h}, ${s}%, ${l + (rnd() - 0.5) * 4}%)`;
          ctx.fillRect(i * half + 1.5, j * half + 1.5, half - 3, half - 3);
        }
      }
    });
  }

  // ───────── 재질 ─────────
  const std = (color, roughness = 0.8, metalness = 0) =>
    new THREE.MeshStandardMaterial({ color, roughness, metalness });

  const M = {
    wall: std(0xf3eee6, 0.95),
    oak: std(0xc79a68, 0.65),
    oakDark: std(0x9a7048, 0.7),
    walnut: std(0x6e4c35, 0.6),
    white: std(0xf7f6f3, 0.5),
    cream: std(0xe9e2d6, 0.7),
    fabric: std(0x6f8590, 0.95),
    fabricLight: std(0x869ba5, 0.95),
    linen: std(0xf4f1ea, 0.95),
    blanket: std(0x8fa58f, 0.95),
    steel: std(0xb9bec2, 0.35, 0.6),
    dark: std(0x2d3033, 0.4),
    stone: std(0x5c6064, 0.4),
    sage: std(0x9db0a0, 0.7),
    ceramic: std(0xffffff, 0.2),
  };
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0xcfe6ee,
    roughness: 0.05,
    transparent: true,
    opacity: 0.18,
    depthWrite: false,
  });

  // ───────── 벽 ─────────
  const walls = new THREE.Group();
  walls.name = "walls";
  scene.add(walls);

  let glassCount = 0;

  // (ax, ay) → (bx, by) 가 두께 중심선. openings 의 a, b 는 시작점에서 잰 거리.
  function wall(name, ax, ay, bx, by, t, openings = []) {
    const dx = bx - ax;
    const dy = by - ay;
    const len = Math.hypot(dx, dy);
    const ux = dx / len;
    const uy = dy / len;
    const ang = Math.atan2(dy, dx);

    const piece = (s0, s1, h0, h1, thick, mat, nm) => {
      if (s1 - s0 < 1e-6 || h1 - h0 < 1e-6) return null;
      const m = new THREE.Mesh(
        new THREE.BoxGeometry(s1 - s0, h1 - h0, thick),
        mat
      );
      const s = (s0 + s1) / 2;
      m.position.set(ax + ux * s, (h0 + h1) / 2, -(ay + uy * s));
      m.rotation.y = ang;
      m.name = nm;
      m.castShadow = true;
      m.receiveShadow = true;
      walls.add(m);
      return m;
    };

    let cur = 0;
    const sorted = openings.slice().sort((p, q) => p.a - q.a);
    for (const o of sorted) {
      piece(cur, o.a, 0, CEIL, t, M.wall, `wall_${name}`);
      piece(o.a, o.b, HEAD, CEIL, t, M.wall, `wall_${name}_head`);
      if (o.type === "window") {
        piece(o.a, o.b, 0, SILL, t, M.wall, `wall_${name}_sill`);
        const g = piece(
          o.a, o.b, SILL, HEAD, 0.02, glassMat, `glass_${++glassCount}`
        );
        g.castShadow = false;
        g.receiveShadow = false;
      }
      cur = o.b;
    }
    piece(cur, len, 0, CEIL, t, M.wall, `wall_${name}`);
  }

  const door = (a, b) => ({ type: "door", a, b });
  const win = (a, b) => ({ type: "window", a, b });

  // 바깥벽 (모서리는 가로벽이 차지한다)
  wall("out_south", 0, 0.12, 8.6, 0.12, T_OUT, [door(5.2, 6.2)]);
  wall("out_north", 0, 7.48, 14.2, 7.48, T_OUT, [
    win(5.9, 8.2),
    win(11.4, 12.9),
  ]);
  wall("out_west", 0.12, 0.24, 0.12, 7.36, T_OUT, [
    win(1.5 - 0.24, 2.8 - 0.24),
    win(5.2 - 0.24, 6.6 - 0.24),
  ]);
  wall("out_step", 8.48, 0.24, 8.48, 2.04, T_OUT);
  wall("out_south2", 8.6, 1.92, 14.2, 1.92, T_OUT);
  wall("out_east", 14.08, 2.04, 14.08, 7.36, T_OUT, [
    win(2.7 - 2.04, 3.4 - 2.04),
  ]);

  // 안벽 (중심선은 맞닿은 벽의 가운데까지)
  wall("in_middle", 0.12, 4.2, 14.08, 4.2, T_IN, [
    door(1.3 - 0.12, 2.15 - 0.12), // 침실 - 작은방
    door(5.9 - 0.12, 7.0 - 0.12), // 거실 - 현관
    door(10.2 - 0.12, 11.1 - 0.12), // 부엌 - 창고
    door(12.5 - 0.12, 13.3 - 0.12), // 부엌 - 욕실
  ]);
  wall("in_bed_living", 4.7, 4.2, 4.7, 7.48, T_IN, [
    door(5.3 - 4.2, 6.2 - 4.2),
  ]);
  wall("in_living_kitchen", 9.7, 4.2, 8.9, 7.48, T_IN);
  wall("in_small_hall", 3.0, 0.12, 3.9, 4.2, T_IN);
  wall("in_hall_storage", 8.48, 1.92, 8.48, 4.2, T_IN, [
    door(2.7 - 1.92, 3.5 - 1.92),
  ]);
  wall("in_storage_bath", 11.6, 1.92, 11.6, 4.2, T_IN);

  // ───────── 바닥 (윗면 y = 0) ─────────
  const shapeOf = (pts) =>
    new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y)));

  function floor(name, pts, map, roughness) {
    const geo = new THREE.ExtrudeGeometry(shapeOf(pts), {
      depth: 0.1,
      bevelEnabled: false,
    });
    geo.rotateX(-Math.PI / 2);
    geo.translate(0, -0.1, 0);
    const m = new THREE.Mesh(
      geo,
      new THREE.MeshStandardMaterial({ map, roughness })
    );
    m.name = `floor_${name}`;
    m.receiveShadow = true;
    scene.add(m);
  }

  const wood = woodTexture(32, 42, 62);
  const woodWarm = woodTexture(28, 38, 55);
  const tileHall = tileTexture(35, 14, 74);
  const tileKitchen = tileTexture(40, 18, 82);
  const tileBath = tileTexture(195, 22, 78);
  const tileStore = tileTexture(30, 6, 68);

  floor("bedroom", [[0, 4.2], [4.7, 4.2], [4.7, 7.6], [0, 7.6]], woodWarm, 0.7);
  floor(
    "living",
    [[4.7, 4.2], [9.7, 4.2], [8.9, 7.48], [8.9, 7.6], [4.7, 7.6]],
    wood,
    0.65
  );
  floor(
    "kitchen",
    [[9.7, 4.2], [14.2, 4.2], [14.2, 7.6], [8.9, 7.6], [8.9, 7.48]],
    tileKitchen,
    0.5
  );
  floor(
    "small",
    [[0, 0], [3.0, 0], [3.0, 0.12], [3.9, 4.2], [0, 4.2]],
    woodWarm,
    0.7
  );
  floor(
    "hall",
    [
      [3.0, 0], [8.6, 0], [8.6, 1.8], [8.48, 1.8],
      [8.48, 4.2], [3.9, 4.2], [3.0, 0.12],
    ],
    tileHall,
    0.55
  );
  floor(
    "storage",
    [[8.48, 1.8], [11.6, 1.8], [11.6, 4.2], [8.48, 4.2]],
    tileStore,
    0.8
  );
  floor(
    "bath",
    [[11.6, 1.8], [14.2, 1.8], [14.2, 4.2], [11.6, 4.2]],
    tileBath,
    0.4
  );

  // ───────── 천장 (아랫면 y = 2.6, 아래에서만 보인다) ─────────
  const ceilGeo = new THREE.ShapeGeometry(
    shapeOf([
      [0, 0], [8.6, 0], [8.6, 1.8], [14.2, 1.8], [14.2, 7.6], [0, 7.6],
    ])
  );
  ceilGeo.rotateX(-Math.PI / 2);
  const ceiling = new THREE.Mesh(
    ceilGeo,
    new THREE.MeshStandardMaterial({
      color: 0xfaf8f4,
      roughness: 1,
      side: THREE.BackSide,
    })
  );
  ceiling.position.y = CEIL;
  ceiling.name = "ceiling";
  ceiling.castShadow = true;
  scene.add(ceiling);

  // ───────── 가구 ─────────
  // 지역 좌표: x 0..w (오른쪽), y 높이, z 0..d (z=0 이 그림 위쪽, z=d 가 아래쪽)
  function item(name, x0, x1, y0, y1, build) {
    const g = new THREE.Group();
    g.name = name;
    g.position.set(x0, 0, -y1);
    const part = (mat, ax, bx, ay, by, az, bz) => {
      const m = new THREE.Mesh(
        new THREE.BoxGeometry(bx - ax, by - ay, bz - az),
        mat
      );
      m.position.set((ax + bx) / 2, (ay + by) / 2, (az + bz) / 2);
      m.castShadow = true;
      m.receiveShadow = true;
      g.add(m);
      return m;
    };
    build(part, x1 - x0, y1 - y0);
    scene.add(g);
  }

  // 침대: 머리는 왼쪽 벽
  item("item_bed", 0.24, 2.24, 5.2, 6.8, (p, w, d) => {
    p(M.oak, 0, w, 0.08, 0.3, 0, d);
    p(M.oakDark, 0.1, w - 0.1, 0, 0.08, 0.1, d - 0.1);
    p(M.oak, 0, 0.06, 0.3, 0.86, 0, d);
    p(M.linen, 0.07, w - 0.03, 0.3, 0.5, 0.03, d - 0.03);
    p(M.blanket, 0.75, w - 0.015, 0.32, 0.54, 0.015, d - 0.015);
    p(M.white, 0.13, 0.55, 0.5, 0.61, 0.12, d / 2 - 0.06);
    p(M.white, 0.13, 0.55, 0.5, 0.61, d / 2 + 0.06, d - 0.12);
  });

  // 옷장: 앞면은 그림 아래쪽
  item("item_wardrobe", 2.4, 4.63, 6.76, 7.36, (p, w, d) => {
    const H = 2.15;
    p(M.oakDark, 0, w, 0, H, 0, d - 0.03);
    const n = 4;
    const dw = w / n;
    for (let i = 0; i < n; i++) {
      const a = i === 0 ? 0 : i * dw + 0.004;
      const b = i === n - 1 ? w : (i + 1) * dw - 0.004;
      p(M.cream, a, b, 0.08, H - 0.02, d - 0.03, d - 0.01);
      const hx = i % 2 === 0 ? (i + 1) * dw - 0.06 : i * dw + 0.04;
      p(M.dark, hx, hx + 0.02, 0.95, 1.25, d - 0.01, d);
    }
  });

  // 책상
  item("item_desk", 0.24, 1.64, 0.24, 0.89, (p, w, d) => {
    p(M.oak, 0, w, 0.7, 0.74, 0, d);
    p(M.white, 0.02, 0.06, 0, 0.7, 0.03, d - 0.03);
    p(M.white, w - 0.42, w - 0.02, 0.05, 0.7, 0.05, d - 0.03);
    p(M.dark, w - 0.4, w - 0.04, 0, 0.05, 0.08, d - 0.06);
    for (let i = 0; i < 3; i++) {
      const y = 0.07 + i * 0.21;
      p(M.cream, w - 0.41, w - 0.03, y, y + 0.2, 0.03, 0.05);
      p(M.dark, w - 0.28, w - 0.16, y + 0.14, y + 0.155, 0.015, 0.03);
    }
    p(M.white, 0.06, w - 0.42, 0.35, 0.7, d - 0.06, d - 0.04);
  });

  // 책장: 앞면은 그림 아래쪽
  item("item_shelf", 2.35, 3.55, 3.73, 4.13, (p, w, d) => {
    const H = 1.8;
    const t = 0.03;
    p(M.oak, 0, t, 0, H, 0, d);
    p(M.oak, w - t, w, 0, H, 0, d);
    p(M.oakDark, t, w - t, 0.02, H - 0.01, 0, 0.02);
    const rows = 5;
    const step = (H - t) / rows;
    for (let i = 0; i <= rows; i++) {
      p(M.oak, t, w - t, i * step, i * step + t, 0.02, d - 0.005);
    }
    const books = [0xa9584a, 0x4f6d7a, 0xd8b46a, 0x6d7f5c, 0xe6ddcc, 0x7a5a73]
      .map((c) => std(c, 0.85));
    for (let i = 0; i < rows; i++) {
      let x = t + 0.02;
      const end = w - t - 0.05 - rnd() * 0.35;
      while (x < end - 0.06) {
        const bw = 0.03 + rnd() * 0.03;
        const bh = 0.2 + rnd() * 0.08;
        const y = i * step + t;
        p(
          books[Math.floor(rnd() * books.length) % books.length],
          x, x + bw - 0.002, y, y + bh, 0.05, d - 0.09 - rnd() * 0.05
        );
        x += bw;
      }
    }
  });

  // 신발장: 앞면은 그림 위쪽
  item("item_shoes", 6.96, 8.36, 0.24, 0.64, (p, w, d) => {
    p(M.oak, 0, w, 0.96, 1.0, 0, d);
    p(M.cream, 0, w, 0.1, 0.96, 0.04, d);
    p(M.dark, 0.03, w - 0.03, 0, 0.1, 0.07, d - 0.01);
    const n = 3;
    const dw = w / n;
    for (let i = 0; i < n; i++) {
      p(M.white, i * dw + 0.005, (i + 1) * dw - 0.005, 0.11, 0.95, 0.02, 0.04);
      p(M.oakDark, (i + 0.5) * dw - 0.08, (i + 0.5) * dw + 0.08, 0.86, 0.88, 0.005, 0.02);
    }
  });

  // 선반
  item("item_rack", 8.55, 10.05, 2.04, 2.49, (p, w, d) => {
    const H = 1.8;
    const s = 0.04;
    for (const x of [0, w - s]) {
      for (const z of [0, d - s]) p(M.stone, x, x + s, 0, H, z, z + s);
    }
    for (const y of [0.15, 0.68, 1.21, 1.74]) {
      p(M.oak, 0.005, w - 0.005, y, y + 0.03, 0.005, d - 0.005);
    }
  });

  // 욕조
  item("item_bath", 11.67, 13.27, 2.04, 2.79, (p, w, d) => {
    const H = 0.56;
    const r = 0.08;
    p(M.ceramic, 0, w, 0, H, 0, r);
    p(M.ceramic, 0, w, 0, H, d - r, d);
    p(M.ceramic, 0, r, 0, H, r, d - r);
    p(M.ceramic, w - r, w, 0, H, r, d - r);
    p(M.ceramic, r, w - r, 0, 0.14, r, d - r);
    p(M.steel, w - r - 0.2, w - r - 0.14, 0.14, 0.146, d / 2 - 0.03, d / 2 + 0.03);
  });

  // 소파: TV장(그림 위쪽)을 바라본다
  item("item_sofa", 5.6, 7.8, 5.6, 6.5, (p, w, d) => {
    const arm = 0.2;
    p(M.walnut, 0.06, w - 0.06, 0, 0.08, 0.06, d - 0.06);
    p(M.fabric, arm, w - arm, 0.08, 0.28, 0.02, d - 0.22);
    p(M.fabric, 0, arm, 0.08, 0.6, 0, d - 0.22);
    p(M.fabric, w - arm, w, 0.08, 0.6, 0, d - 0.22);
    p(M.fabric, 0, w, 0.08, 0.8, d - 0.22, d);
    const mid = w / 2;
    p(M.fabricLight, arm + 0.01, mid - 0.006, 0.28, 0.44, 0.005, d - 0.23);
    p(M.fabricLight, mid + 0.006, w - arm - 0.01, 0.28, 0.44, 0.005, d - 0.23);
    p(M.fabricLight, arm + 0.02, mid - 0.01, 0.44, 0.76, d - 0.37, d - 0.22);
    p(M.fabricLight, mid + 0.01, w - arm - 0.02, 0.44, 0.76, d - 0.37, d - 0.22);
  });

  // TV장: 앞면은 그림 아래쪽
  item("item_tv", 4.77, 5.77, 6.91, 7.36, (p, w, d) => {
    p(M.walnut, 0, w, 0.46, 0.5, 0, d);
    p(M.walnut, 0, w, 0.08, 0.46, 0, d - 0.04);
    p(M.dark, 0.05, w - 0.05, 0, 0.08, 0.04, d - 0.08);
    p(M.oak, 0.01, w / 2 - 0.004, 0.09, 0.45, d - 0.04, d - 0.02);
    p(M.oak, w / 2 + 0.004, w - 0.01, 0.09, 0.45, d - 0.04, d - 0.02);
  });

  // 조리대: 앞면은 그림 아래쪽, 창턱보다 낮게
  item("item_counter", 10.9, 13.96, 6.74, 7.36, (p, w, d) => {
    p(M.dark, 0.02, w - 0.02, 0, 0.1, 0.01, d - 0.09);
    p(M.white, 0, w, 0.1, 0.83, 0, d - 0.05);
    p(M.stone, 0, w, 0.83, 0.87, 0, d);
    const n = 5;
    const dw = w / n;
    for (let i = 0; i < n; i++) {
      p(M.sage, i * dw + 0.005, (i + 1) * dw - 0.005, 0.11, 0.82, d - 0.05, d - 0.03);
      p(M.steel, (i + 0.5) * dw - 0.09, (i + 0.5) * dw + 0.09, 0.74, 0.755, d - 0.03, d - 0.012);
    }
    p(M.steel, 0.9, 1.55, 0.87, 0.876, 0.12, 0.5); // 개수대
    p(M.dark, 2.15, 2.75, 0.87, 0.878, 0.08, 0.54); // 화구
  });

  // 냉장고: 앞면은 그림 왼쪽
  item("item_fridge", 13.11, 13.96, 5.64, 6.44, (p, w, d) => {
    const H = 1.85;
    p(M.steel, 0.08, w, 0.03, H, 0, d);
    p(M.dark, 0.1, w - 0.02, 0, 0.03, 0.02, d - 0.02);
    p(M.steel, 0.03, 0.074, 0.05, 0.68, 0.004, d - 0.004);
    p(M.steel, 0.03, 0.074, 0.695, H - 0.005, 0.004, d - 0.004);
    p(M.dark, 0, 0.03, 0.4, 0.64, 0.06, 0.085);
    p(M.dark, 0, 0.03, 0.75, 1.25, 0.06, 0.085);
  });

  // 식탁
  item("item_table", 10.6, 12.0, 5.2, 6.1, (p, w, d) => {
    p(M.oak, 0, w, 0.7, 0.74, 0, d);
    p(M.oakDark, 0.09, w - 0.09, 0.62, 0.7, 0.09, d - 0.09);
    const s = 0.06;
    for (const x of [0.05, w - 0.05 - s]) {
      for (const z of [0.05, d - 0.05 - s]) {
        p(M.oakDark, x, x + s, 0, 0.7, z, z + s);
      }
    }
  });

  // ───────── 빛 ─────────
  scene.add(new THREE.HemisphereLight(0xffffff, 0xd9cdbd, 1.7));

  const sun = new THREE.DirectionalLight(0xfff0d8, 2.6);
  sun.position.set(-2.5, 10, -16);
  sun.target.position.set(7.1, 0, -3.8);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.camera.left = -10;
  sun.shadow.camera.right = 10;
  sun.shadow.camera.top = 10;
  sun.shadow.camera.bottom = -10;
  sun.shadow.camera.near = 1;
  sun.shadow.camera.far = 40;
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.02;
  scene.add(sun, sun.target);

  const lamps = [
    [2.7, 5.6, 4.5], // 침실
    [7.0, 5.4, 5], // 거실
    [11.8, 5.5, 5], // 부엌
    [1.8, 2.2, 4], // 작은방
    [6.0, 2.2, 5], // 현관
    [10.0, 3.2, 3], // 창고
    [12.9, 3.2, 3], // 욕실
  ];
  for (const [x, y, power] of lamps) {
    const l = new THREE.PointLight(0xffe6c4, power, 7, 2);
    l.position.set(x, 2.2, -y);
    scene.add(l);
  }

  return scene;
}
