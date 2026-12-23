export function createScene(THREE) {
  const scene = new THREE.Scene();

  // ───────── 기준 치수 (m) ─────────
  const CEIL = 2.4, DOOR_HEAD = 2.1, SILL = 0.9, WIN_HEAD = 2.1;
  const T_OUT = 0.18, T_IN = 0.1;

  // 항상 같은 결과가 나오는 난수
  let seed = 20240607;
  const rnd = () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };

  // ───────── 재질 ─────────
  const mat = (color, roughness = 0.8, metalness = 0) =>
    new THREE.MeshStandardMaterial({ color, roughness, metalness });

  const M = {
    wall: mat(0xf1ece3, 0.95),
    ceiling: mat(0xfaf8f4, 1),
    oak: mat(0xc49a6c, 0.6),
    oakLight: mat(0xd9b88f, 0.6),
    walnut: mat(0x7a5238, 0.55),
    white: mat(0xf4f3ef, 0.5),
    ceramic: mat(0xfbfbfa, 0.2),
    water: mat(0xa9d3dc, 0.1),
    stone: mat(0x4b4d50, 0.35),
    black: mat(0x1d1e20, 0.3),
    steel: mat(0xb9bec3, 0.35, 0.5),
    sage: mat(0x8ba08a, 0.7),
    fabric: mat(0x6f8799, 0.95),
    cushion: mat(0x86a0b2, 0.95),
    linen: mat(0xf3eee4, 0.95),
    blanket: mat(0xc58a6a, 0.95),
  };
  M.ceiling.shadowSide = THREE.DoubleSide;

  const glassMat = new THREE.MeshStandardMaterial({
    color: 0xcfe6ee, roughness: 0.05, metalness: 0,
    transparent: true, opacity: 0.18, depthWrite: false,
  });

  // ───────── 바닥 무늬 ─────────
  function canvasTexture(sizeM, draw) {
    const c = document.createElement("canvas");
    c.width = c.height = 512;
    draw(c.getContext("2d"), 512);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(1 / sizeM, 1 / sizeM); // 바닥 UV 가 m 단위다
    t.anisotropy = 8;
    return t;
  }

  function woodFloor(h, s, l) {
    const map = canvasTexture(1.6, (g, S) => {
      const rows = 8, rh = S / rows;
      for (let r = 0; r < rows; r++) {
        const cut = ((r * 0.37) % 1) * S;
        for (let k = 0; k < 2; k++) {
          const tone = l + (rnd() - 0.5) * 8;
          g.fillStyle = `hsl(${h},${s}%,${tone}%)`;
          const x0 = k === 0 ? 0 : cut;
          const x1 = k === 0 ? cut : S;
          g.fillRect(x0, r * rh, x1 - x0, rh);
        }
        g.lineWidth = 1;
        for (let i = 0; i < 9; i++) {
          g.strokeStyle = `hsla(${h},${s}%,${l - 18}%,${0.08 + rnd() * 0.12})`;
          const y = r * rh + 3 + rnd() * (rh - 6);
          g.beginPath();
          g.moveTo(0, y);
          g.lineTo(S, y);
          g.stroke();
        }
        g.fillStyle = `hsla(${h},${s}%,${l - 32}%,0.6)`;
        g.fillRect(0, r * rh, S, 1.5);
        g.fillRect(cut, r * rh, 1.5, rh);
      }
    });
    return new THREE.MeshStandardMaterial({ map, roughness: 0.65 });
  }

  function tileFloor(h, s, l, n) {
    const map = canvasTexture(1.2, (g, S) => {
      const w = S / n;
      g.fillStyle = `hsl(${h},${s}%,${l - 14}%)`;
      g.fillRect(0, 0, S, S);
      for (let i = 0; i < n; i++) {
        for (let j = 0; j < n; j++) {
          g.fillStyle = `hsl(${h},${s}%,${l + (rnd() - 0.5) * 4}%)`;
          g.fillRect(i * w + 1.5, j * w + 1.5, w - 3, w - 3);
        }
      }
    });
    return new THREE.MeshStandardMaterial({ map, roughness: 0.4 });
  }

  const oakFloor = woodFloor(32, 42, 62);
  const darkFloor = woodFloor(26, 36, 48);
  const kitchenFloor = tileFloor(38, 18, 80, 3);
  const entryFloor = tileFloor(30, 6, 66, 2);
  const bathFloor = tileFloor(195, 18, 74, 6);

  // ───────── 바닥: 방마다 나누되 윗면은 모두 y = 0 ─────────
  function shapeOf(pts) {
    return new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y)));
  }

  function floor(name, material, pts) {
    const depth = 0.1;
    const geo = new THREE.ExtrudeGeometry(shapeOf(pts), { depth, bevelEnabled: false });
    geo.rotateX(-Math.PI / 2); // 그림의 (x, y) → 장면의 (x, 높이, -y)
    geo.translate(0, -depth, 0);
    const m = new THREE.Mesh(geo, material);
    m.name = "floor_" + name;
    m.receiveShadow = true;
    scene.add(m);
  }

  floor("kitchen", kitchenFloor, [[0, 0], [4.1, 0], [4.1, 3.4], [0, 3.4]]);
  floor("entry", entryFloor, [[4.1, 0], [7, 0], [7, 0.09], [8.2, 3.4], [4.1, 3.4]]);
  floor("bath", bathFloor, [[7, 0], [10.6, 0], [10.6, 3.4], [8.2, 3.4], [7, 0.09]]);
  floor("workroom", darkFloor, [[0, 3.4], [3.51, 3.4], [3.51, 6], [0, 6]]);
  floor("study", darkFloor, [[0, 6], [3.51, 6], [3.51, 7.11], [3.6, 7.2], [3.6, 9], [0, 9]]);
  floor("living", oakFloor, [
    [3.51, 3.4], [7, 3.4], [6.19, 7.11], [6.1, 7.2], [3.6, 7.2], [3.51, 7.11],
  ]);
  floor("bedroom", oakFloor, [
    [7, 3.4], [10.6, 3.4], [10.6, 9.8], [6.1, 9.8], [6.1, 7.2], [6.19, 7.11],
  ]);

  // ───────── 천장: 아랫면만 보이므로 위에서는 집 안이 내려다보인다 ─────────
  {
    const geo = new THREE.ShapeGeometry(shapeOf([
      [0, 0], [10.6, 0], [10.6, 9.8], [6.1, 9.8],
      [6.1, 7.2], [3.6, 7.2], [3.6, 9], [0, 9],
    ]));
    geo.rotateX(-Math.PI / 2);
    // 삼각형 방향을 뒤집어 아래를 보게 한다
    const idx = geo.index;
    for (let i = 0; i < idx.count; i += 3) {
      const a = idx.getX(i + 1), b = idx.getX(i + 2);
      idx.setX(i + 1, b);
      idx.setX(i + 2, a);
    }
    geo.computeVertexNormals();
    const c = new THREE.Mesh(geo, M.ceiling);
    c.name = "ceiling";
    c.position.y = CEIL;
    c.castShadow = true;
    scene.add(c);
  }

  // ───────── 벽 ─────────
  // 중심선 (ax, ay) → (bx, by), 두께 t.
  // 뚫린 곳은 [종류, 시작, 끝] 이고 시작·끝은 그림의 x(가로벽) 또는 y(세로벽) 좌표다.
  let glassNo = 0;
  function wall(name, ax, ay, bx, by, t, openings = []) {
    const dx = bx - ax, dy = by - ay;
    const len = Math.hypot(dx, dy);
    const ux = dx / len, uy = dy / len;
    const angle = Math.atan2(dy, dx);
    const base = Math.abs(dx) >= Math.abs(dy) ? ax : ay;

    const group = new THREE.Group();
    group.name = "wall_" + name;
    scene.add(group);

    const piece = (s0, s1, h0, h1, thick, material) => {
      if (s1 - s0 < 1e-6 || h1 - h0 < 1e-6) return null;
      const m = new THREE.Mesh(new THREE.BoxGeometry(s1 - s0, h1 - h0, thick), material);
      const s = (s0 + s1) / 2;
      m.position.set(ax + ux * s, (h0 + h1) / 2, -(ay + uy * s));
      m.rotation.y = angle;
      group.add(m);
      return m;
    };
    const solid = (s0, s1, h0, h1) => {
      const m = piece(s0, s1, h0, h1, t, M.wall);
      if (m) {
        m.name = "wall";
        m.castShadow = m.receiveShadow = true;
      }
    };

    let cur = 0;
    for (const [kind, from, to] of openings) {
      const s0 = from - base, s1 = to - base;
      solid(cur, s0, 0, CEIL);
      if (kind === "door") {
        solid(s0, s1, DOOR_HEAD, CEIL);
      } else {
        solid(s0, s1, 0, SILL);
        solid(s0, s1, WIN_HEAD, CEIL);
        const g = piece(s0, s1, SILL, WIN_HEAD, 0.016, glassMat);
        g.name = "glass_" + ++glassNo;
      }
      cur = s1;
    }
    solid(cur, len, 0, CEIL);
  }

  // 바깥벽 (두께 180)
  wall("south", 0, 0.09, 10.6, 0.09, T_OUT, [["door", 4.9, 5.9]]);
  wall("west", 0.09, 0.18, 0.09, 8.82, T_OUT, [["window", 1.0, 2.4], ["window", 7.0, 8.2]]);
  wall("east", 10.51, 0.18, 10.51, 9.62, T_OUT, [["window", 1.3, 2.0], ["window", 6.0, 7.8]]);
  wall("north_study", 0, 8.91, 3.6, 8.91, T_OUT);
  wall("study_east", 3.51, 7.02, 3.51, 8.82, T_OUT);
  wall("north_living", 3.6, 7.11, 6.1, 7.11, T_OUT, [["window", 4.1, 5.6]]);
  wall("bedroom_west", 6.19, 7.02, 6.19, 9.62, T_OUT);
  wall("north_bedroom", 6.1, 9.71, 10.6, 9.71, T_OUT);

  // 안벽 (두께 100)
  wall("middle", 0.09, 3.4, 10.51, 3.4, T_IN, [
    ["door", 5.0, 6.1], ["door", 7.15, 7.95], ["door", 9.1, 9.85],
  ]);
  wall("work_living", 3.51, 3.4, 3.51, 7.11, T_IN, [["door", 4.2, 5.05]]);
  wall("work_study", 0.09, 6.0, 3.51, 6.0, T_IN, [["door", 1.9, 2.7]]);
  wall("kitchen_entry", 4.1, 0.09, 4.1, 3.4, T_IN, [["door", 1.4, 2.3]]);
  wall("living_bedroom", 7.0, 3.4, 6.19, 7.11, T_IN);
  wall("entry_bath", 7.0, 0.09, 8.2, 3.4, T_IN);

  // ───────── 가구 ─────────
  // (x0, y0) 은 그림에서 상자의 왼쪽 아래 모서리.
  // box(재질, u0, u1, v0, v1, h0, h1): u = 그림의 오른쪽, v = 그림의 위쪽, h = 높이
  function item(name, x0, y0, build) {
    const g = new THREE.Group();
    g.name = name;
    g.position.set(x0, 0, -y0);
    const add = (geo, material, u, h, v) => {
      const m = new THREE.Mesh(geo, material);
      m.position.set(u, h, -v);
      m.castShadow = m.receiveShadow = true;
      g.add(m);
    };
    const box = (material, u0, u1, v0, v1, h0, h1) =>
      add(new THREE.BoxGeometry(u1 - u0, h1 - h0, v1 - v0), material,
        (u0 + u1) / 2, (h0 + h1) / 2, (v0 + v1) / 2);
    const rod = (material, u, v, r, h0, h1) =>
      add(new THREE.CylinderGeometry(r, r, h1 - h0, 20), material, u, (h0 + h1) / 2, v);
    build(box, rod);
    scene.add(g);
  }

  // 조리대 2600 × 600
  item("item_counter", 0.18, 0.18, (box, rod) => {
    box(M.black, 0, 2.6, 0, 0.52, 0, 0.1);
    box(M.sage, 0, 2.6, 0, 0.565, 0.1, 0.86);
    for (let i = 0; i < 4; i++) {
      const u = i * 0.65;
      box(M.sage, u + 0.008, u + 0.642, 0.565, 0.583, 0.115, 0.845);
      box(M.steel, u + 0.22, u + 0.43, 0.583, 0.595, 0.78, 0.795);
    }
    box(M.white, 0, 2.6, 0, 0.6, 0.86, 0.9);
    box(M.steel, 0.4, 1.0, 0.12, 0.5, 0.9, 0.906);
    box(M.stone, 0.43, 0.97, 0.15, 0.47, 0.906, 0.909);
    rod(M.steel, 0.7, 0.07, 0.014, 0.9, 1.16);
    box(M.steel, 0.688, 0.712, 0.07, 0.25, 1.14, 1.163);
    box(M.black, 1.65, 2.25, 0.09, 0.51, 0.9, 0.908);
    rod(M.stone, 1.8, 0.3, 0.09, 0.908, 0.911);
    rod(M.stone, 2.08, 0.3, 0.11, 0.908, 0.911);
  });

  // 식탁 1400 × 850
  item("item_table", 1.3, 1.7, (box) => {
    box(M.oak, 0, 1.4, 0, 0.85, 0.7, 0.74);
    box(M.oakLight, 0.08, 1.32, 0.08, 0.77, 0.62, 0.7);
    for (const u of [0.04, 1.29]) {
      for (const v of [0.04, 0.74]) box(M.oak, u, u + 0.07, v, v + 0.07, 0, 0.7);
    }
  });

  // 냉장고 750 × 800 (앞면은 오른쪽)
  item("item_fridge", 0.18, 2.55, (box) => {
    box(M.stone, 0, 0.67, 0, 0.8, 0, 1.8);
    box(M.steel, 0.67, 0.725, 0.004, 0.796, 0.05, 0.68);
    box(M.steel, 0.67, 0.725, 0.004, 0.796, 0.695, 1.795);
    box(M.black, 0.725, 0.75, 0.07, 0.095, 0.36, 0.62);
    box(M.black, 0.725, 0.75, 0.07, 0.095, 0.78, 1.25);
  });

  // 신발장 800 × 400 (앞면은 아래쪽)
  item("item_shoes", 4.15, 2.95, (box) => {
    box(M.black, 0.03, 0.77, 0.05, 0.4, 0, 0.07);
    box(M.white, 0, 0.8, 0.025, 0.4, 0.07, 0.96);
    box(M.oakLight, 0.006, 0.397, 0.01, 0.025, 0.08, 0.95);
    box(M.oakLight, 0.403, 0.794, 0.01, 0.025, 0.08, 0.95);
    box(M.walnut, 0.36, 0.372, 0.001, 0.01, 0.5, 0.65);
    box(M.walnut, 0.428, 0.44, 0.001, 0.01, 0.5, 0.65);
    box(M.oak, 0, 0.8, 0, 0.4, 0.96, 0.99);
  });

  // 욕조 1600 × 750
  item("item_bath", 8.82, 0.18, (box, rod) => {
    box(M.ceramic, 0, 1.6, 0, 0.08, 0, 0.56);
    box(M.ceramic, 0, 1.6, 0.67, 0.75, 0, 0.56);
    box(M.ceramic, 0, 0.1, 0.08, 0.67, 0, 0.56);
    box(M.ceramic, 1.46, 1.6, 0.08, 0.67, 0, 0.56);
    box(M.ceramic, 0.1, 1.46, 0.08, 0.67, 0, 0.14);
    box(M.water, 0.1, 1.46, 0.08, 0.67, 0.14, 0.4);
    rod(M.steel, 1.53, 0.375, 0.016, 0.56, 0.74);
    box(M.steel, 1.38, 1.53, 0.362, 0.388, 0.71, 0.735);
    rod(M.steel, 1.53, 0.27, 0.022, 0.56, 0.61);
    rod(M.steel, 1.53, 0.48, 0.022, 0.56, 0.61);
  });

  // 소파 1700 × 850 (등받이는 위쪽)
  item("item_sofa", 4.4, 5.3, (box) => {
    for (const u of [0.06, 1.58]) {
      for (const v of [0.06, 0.73]) box(M.walnut, u, u + 0.06, v, v + 0.06, 0, 0.1);
    }
    box(M.fabric, 0, 1.7, 0, 0.85, 0.1, 0.3);
    box(M.fabric, 0, 1.7, 0.67, 0.85, 0.3, 0.8);
    box(M.fabric, 0, 0.17, 0, 0.67, 0.3, 0.58);
    box(M.fabric, 1.53, 1.7, 0, 0.67, 0.3, 0.58);
    box(M.cushion, 0.178, 0.846, 0.012, 0.66, 0.3, 0.45);
    box(M.cushion, 0.854, 1.522, 0.012, 0.66, 0.3, 0.45);
    box(M.cushion, 0.19, 0.84, 0.53, 0.665, 0.45, 0.76);
    box(M.cushion, 0.86, 1.51, 0.53, 0.665, 0.45, 0.76);
  });

  // 작업대 1600 × 700
  item("item_bench", 0.18, 3.45, (box) => {
    box(M.oak, 0, 1.6, 0, 0.7, 0.81, 0.87);
    for (const u of [0.04, 1.47]) {
      for (const v of [0.04, 0.57]) box(M.stone, u, u + 0.09, v, v + 0.09, 0, 0.81);
    }
    box(M.oakLight, 0.05, 1.55, 0.06, 0.64, 0.2, 0.235);
    box(M.walnut, 0.16, 0.76, 0.1, 0.65, 0.64, 0.81);
    box(M.walnut, 0.84, 1.44, 0.1, 0.65, 0.64, 0.81);
    box(M.steel, 0.38, 0.54, 0.65, 0.67, 0.72, 0.735);
    box(M.steel, 1.06, 1.22, 0.65, 0.67, 0.72, 0.735);
  });

  // 책상 1500 × 650 (앉는 쪽은 아래쪽)
  item("item_desk", 0.18, 8.17, (box) => {
    box(M.oak, 0, 1.5, 0, 0.65, 0.71, 0.74);
    box(M.white, 0.02, 0.05, 0.03, 0.64, 0, 0.71);
    box(M.white, 1.08, 1.48, 0.05, 0.64, 0, 0.71);
    box(M.white, 0.05, 1.08, 0.6, 0.62, 0.3, 0.71);
    for (let i = 0; i < 3; i++) {
      const h = 0.04 + i * 0.222;
      box(M.oakLight, 1.088, 1.472, 0.032, 0.05, h, h + 0.21);
      box(M.steel, 1.21, 1.35, 0.02, 0.032, h + 0.15, h + 0.163);
    }
  });

  // 책장 1500 × 400 (앞면은 아래쪽)
  item("item_shelf", 1.92, 8.42, (box) => {
    const H = 1.9, S = 0.025;
    box(M.walnut, 0, S, 0, 0.4, 0, H);
    box(M.walnut, 1.5 - S, 1.5, 0, 0.4, 0, H);
    box(M.walnut, S, 1.5 - S, 0.38, 0.4, 0, H);
    box(M.walnut, 0.7375, 0.7625, 0.01, 0.38, 0.05, H - S);
    const bookMats = [0xa8493c, 0x35546b, 0xd9b35a, 0x5e7a5c, 0xe7dfd0, 0x6b4a63]
      .map((c) => mat(c, 0.85));
    const levels = [0.025, 0.4, 0.775, 1.15, 1.525];
    for (const h of [...levels, H - S]) {
      box(M.walnut, S, 1.5 - S, 0.005, 0.38, h === levels[0] ? 0 : h, h + S);
    }
    for (const h of levels) {
      for (const [a, b] of [[0.035, 0.73], [0.772, 1.465]]) {
        let u = a;
        const end = a + (b - a) * (0.5 + rnd() * 0.45);
        while (u < end) {
          const w = 0.025 + rnd() * 0.03;
          if (u + w > b) break;
          const front = 0.08 + rnd() * 0.05;
          const top = h + S + 0.2 + rnd() * 0.09;
          box(bookMats[Math.floor(rnd() * bookMats.length)],
            u, u + w - 0.002, front, 0.34, h + S, top);
          u += w;
        }
      }
    }
  });

  // 침대 2000 × 1700 (머리는 오른쪽 벽)
  item("item_bed", 8.42, 6.8, (box) => {
    for (const u of [0.08, 1.78]) {
      for (const v of [0.08, 1.54]) box(M.walnut, u, u + 0.08, v, v + 0.08, 0, 0.1);
    }
    box(M.oak, 0, 1.94, 0, 1.7, 0.1, 0.28);
    box(M.oak, 1.94, 2.0, 0, 1.7, 0, 0.88);
    box(M.linen, 0.04, 1.93, 0.04, 1.66, 0.28, 0.48);
    box(M.blanket, 0.025, 1.25, 0.02, 1.68, 0.29, 0.515);
    box(M.linen, 1.25, 1.4, 0.022, 1.678, 0.3, 0.52);
    box(M.white, 1.5, 1.9, 0.14, 0.79, 0.48, 0.6);
    box(M.white, 1.5, 1.9, 0.91, 1.56, 0.48, 0.6);
  });

  // 옷장 1800 × 600 (앞면은 아래쪽)
  item("item_wardrobe", 6.28, 9.02, (box) => {
    box(M.walnut, 0, 1.8, 0.035, 0.6, 0, 2.1);
    for (let i = 0; i < 3; i++) {
      const u = i * 0.6;
      box(M.oakLight, u + 0.005, u + 0.595, 0.015, 0.035, 0.06, 2.09);
      box(M.black, u + 0.53, u + 0.545, 0, 0.015, 0.9, 1.2);
    }
  });

  // ───────── 빛 (Light 만 쓴다) ─────────
  scene.add(new THREE.HemisphereLight(0xffffff, 0xd8cbb8, 1.6));

  const sun = new THREE.DirectionalLight(0xfff0d8, 2.4);
  sun.position.set(18, 9.5, -9.5);
  sun.target.position.set(5.3, 0, -4.9);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.camera.left = -9;
  sun.shadow.camera.right = 9;
  sun.shadow.camera.top = 9;
  sun.shadow.camera.bottom = -9;
  sun.shadow.camera.near = 1;
  sun.shadow.camera.far = 32;
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.02;
  scene.add(sun, sun.target);

  for (const [x, y, power] of [
    [2.9, 1.4, 2.0],  // 부엌
    [5.8, 1.7, 2.0],  // 현관
    [9.0, 1.9, 1.8],  // 욕실
    [2.1, 4.8, 1.8],  // 작업실
    [2.0, 7.3, 1.8],  // 서재
    [4.9, 4.6, 2.2],  // 거실
    [8.0, 6.3, 2.6],  // 침실
  ]) {
    const p = new THREE.PointLight(0xffe6c4, power, 6, 2);
    p.position.set(x, 1.5, -y);
    scene.add(p);
  }

  scene.updateMatrixWorld(true);
  return scene;
}
