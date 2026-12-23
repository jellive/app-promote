// 모델이 만든 방을 걸어 보는 뷰어: viewer.html?run=<plan>/<model>/<n>
// 걷기·충돌·기본 빛은 모든 모델에 똑같이 여기서 맡는다. 이 문서는 응답 헤더로 격리되어 출처가 "null" 이다.
//
// 부모 창에 보냄: { type: "ready" } · { type: "error", reason }   (reason 에는 모델 코드의 글자가 섞일 수 있다)
// 부모 창에서 받음(ready 뒤): { type: "overlay", on } · { type: "view", mode: "walk" | "top" }
import * as THREE from "./vendor/three.module.js";
import { failAs, loadScene } from "./load-scene.mjs";
import { isSolid, parsePlan, truthFaces } from "./plan.mjs";
import { sliceScene } from "./slice.mjs";

const RUN = /^[a-z0-9-]+\/[a-z0-9-]+\/[0-9]+$/;
const EYE = 1.6; // m
const BODY = 0.25; // m. 걷기 채점과 같은 몸 반지름과 자르는 높이
const BODY_CUTS = [0.3, 1.2];
const STRIDE = 0.1; // m. 몸 반지름보다 짧게 나눠 걸어야 벽을 건너뛰지 않는다
const ROOF = 2.25; // m. 여기부터 위에만 있는 것은 위에서 볼 때 방을 가린다
const NEARBY = 20; // m. 도면에서 이보다 먼 선(하늘 구, 넓은 땅)은 집으로 치지 않는다
const SPEED = 1.8; // m/초
const TURN = 1.6; // 라디안/초
const DRAG = 0.005; // 라디안/px
const MOUSE = 0.0022; // 라디안/px
const MAX_PITCH = 1.4;

// 누르고 있는 키의 자리(event.code)로 본다. 한글 입력 상태에서도 같다.
const STEPS = {
  KeyW: [1, 0],
  ArrowUp: [1, 0],
  KeyS: [-1, 0],
  ArrowDown: [-1, 0],
  KeyD: [0, 1],
  KeyA: [0, -1],
};
const TURNS = { ArrowLeft: 1, ArrowRight: -1 };

const $ = (selector) => document.querySelector(selector);
const canvas = $("canvas");
const isEmbedded = parent !== window;

// parent 의 출처는 이 문서의 주소와 같다(frame-ancestors 'self')
const tell = (message) => {
  if (isEmbedded) parent.postMessage(message, location.origin);
};

open().then(
  () => {
    document.body.dataset.state = "ready";
    $("#status").hidden = true;
    // 끼워 넣은 쪽은 자기 단추로 메시지를 보낸다
    $("#tools").hidden = isEmbedded;
    tell({ type: "ready" });
  },
  ({ message }) => {
    document.body.dataset.state = "failed";
    $("#message").textContent = "방을 열지 못했다";
    $("#reason").textContent = message;
    canvas.hidden = true;
    tell({ type: "error", reason: message });
  },
);

async function open() {
  const run = new URLSearchParams(location.search).get("run") ?? "";
  if (!RUN.test(run)) throw new Error("주소의 run 값을 읽을 수 없다");
  const renderer = createRenderer();
  const plan = await loadPlan(run.split("/")[0]);
  const made = await loadScene(
    THREE,
    new URL(`./runs/${run}/scene.js`, import.meta.url).href,
  );
  try {
    show(renderer, plan, made);
  } catch (error) {
    failAs("장면을 보이다")(error);
  }
}

function show(renderer, plan, made) {
  const cuts = BODY_CUTS.map((h) => sliceScene(THREE, made, h));
  const solids = cuts.flatMap((cut) => Object.values(cut).flat());
  const { walls, glass } = cuts[1]; // 문도 창도 뚫려 있는 높이
  const world = made.isScene ? made : new THREE.Scene().add(made);
  const { fog } = world;
  const roofs = roofsOf(world);
  if (!hasLight(world)) addLight(world);

  // 채점기가 보는 모델의 선(위에서 볼 때만)과 그 위에 겹치는 정답 선. 모델 장면과 섞이지 않게 따로 그린다.
  const madeLines = [
    createLines(0x000000, walls),
    createLines(0x1f6bff, glass),
  ];
  const truth = createLines(0xff1f8f, truthLines(plan));
  const marks = new THREE.Scene().add(...madeLines, truth);
  marks.children.forEach((lines, i) => (lines.renderOrder = i));
  truth.visible = false;

  const [x, z] = [plan.start[0] / 1000, -plan.start[1] / 1000];
  const walker = createWalker(solids, x, z, openYaw(plan, x, z));
  const eye = new THREE.PerspectiveCamera(65, 1, 0.1, 500);
  eye.rotation.order = "YXZ";
  const sky = createSkyCamera(plan, [...walls, ...glass]);
  let isTop = false;

  function draw() {
    const { x, z, yaw, pitch } = walker;
    eye.position.set(x, EYE, z);
    eye.rotation.set(pitch, yaw, 0);
    document.body.dataset.pose = [x, z, yaw, pitch]
      .map((v) => v.toFixed(3))
      .join(" ");
    const camera = isTop ? sky : eye;
    renderer.autoClear = true;
    renderer.render(world, camera);
    renderer.autoClear = false; // 방 위에 겹친다
    renderer.render(marks, camera);
  }
  function fit() {
    const [width, height] = [Math.max(innerWidth, 1), Math.max(innerHeight, 1)];
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    renderer.setSize(width, height);
    eye.aspect = width / height;
    eye.fov = eye.aspect < 1 ? 80 : 65; // 세로 화면은 옆이 너무 좁아진다
    eye.updateProjectionMatrix();
    sky.fit(eye.aspect);
    drawLines();
  }
  // 위에서 볼 때는 집이 크든 작든 같은 픽셀 굵기로 보인다
  function drawLines() {
    const pixel = (sky.top - sky.bottom) / Math.max(innerHeight, 1);
    for (const lines of madeLines) {
      lines.visible = isTop;
      lines.setWidth(5 * pixel);
    }
    truth.setWidth(isTop ? 2 * pixel : 0.05);
  }
  fit();
  draw(); // 그리다 나는 오류도 "준비됨" 앞에서 걸린다

  const input = listen(walker, () => !isTop);
  let last = 0;
  const tick = (now) => {
    // 멈췄다 돌아와도 한 번에 멀리 가지 않는다
    const seconds = Math.min((now - last) / 1000, 0.1);
    last = now;
    input.apply(seconds);
    draw();
  };
  const resume = () => {
    input.release();
    renderer.setAnimationLoop(document.hidden ? null : tick);
  };
  addEventListener("resize", fit);
  document.addEventListener("visibilitychange", resume);
  resume();

  const setOverlay = (isOn) => {
    truth.visible = isOn;
    $("#overlay").setAttribute("aria-pressed", isOn);
  };
  const setView = (mode) => {
    isTop = mode === "top";
    input.release();
    drawLines();
    // visible 을 끄면 천장에 매단 빛까지 꺼진다
    for (const { mesh, mask } of roofs) mesh.layers.mask = isTop ? 0 : mask;
    world.fog = isTop ? null : fog;
    if (isTop) document.exitPointerLock?.();
    document.body.dataset.view = mode;
    $("#top").setAttribute("aria-pressed", isTop);
  };
  $("#overlay").onclick = () => setOverlay(!truth.visible);
  $("#top").onclick = () => setView(isTop ? "walk" : "top");
  addEventListener("message", ({ source, data }) => {
    if (source !== parent) return;
    if (data?.type === "overlay") setOverlay(data.on === true);
    if (data?.type === "view" && ["walk", "top"].includes(data.mode)) {
      setView(data.mode);
    }
  });
}

function createRenderer() {
  try {
    const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
    renderer.setClearColor(0xdfe7ee);
    return renderer;
  } catch {
    throw new Error("이 브라우저에서는 3D(WebGL)를 쓸 수 없다");
  }
}

async function loadPlan(id) {
  const { default: json } = await import(`./plans/${id}.mjs`).catch(() => {
    throw new Error(`도면 ${id} 를 읽을 수 없다`);
  });
  return parsePlan(json);
}

function hasLight(world) {
  let isLit = false;
  world.traverse((object) => (isLit ||= Boolean(object.isLight)));
  return isLit;
}

function addLight(world) {
  const sun = new THREE.DirectionalLight(0xffffff, 1.6);
  sun.position.set(-3, 8, 5); // 벽의 네 방향이 서로 다른 밝기로 보이는 자리
  world.add(new THREE.HemisphereLight(0xffffff, 0xb8b0a4, 2.2), sun);
}

function roofsOf(world) {
  const box = new THREE.Box3();
  const roofs = [];
  world.traverse((mesh) => {
    if (!mesh.isMesh || !mesh.visible) return;
    // 매달린 자식은 재지 않는다. 전등 줄은 방 안까지 내려온다.
    const shape = mesh.boundingBox === undefined ? mesh.geometry : mesh;
    shape.computeBoundingBox();
    box.copy(shape.boundingBox).applyMatrix4(mesh.matrixWorld);
    if (box.min.y >= ROOF) roofs.push({ mesh, mask: mesh.layers.mask });
  });
  return roofs;
}

// 정답 벽을 1.2m 에서 자른 겉면과 가구의 둘레
function truthLines(plan) {
  const lines = [];
  // 겉면은 2cm 안쪽 간격의 점들이다. 이웃한 점끼리 이으면 문·창 자리만 끊긴다.
  // 곧게 이어지는 동안은 선 하나를 늘린다. 점마다 선을 두면 수천 개라 GPU 없는 컴퓨터에서 느리다.
  for (const { x, z } of truthFaces(plan, BODY_CUTS[1])) {
    const [x1, z1, x2, z2] = lines.at(-1) ?? [];
    const isNext = Math.hypot(x - x2, z - z2) < 0.021;
    const bend = (x2 - x1) * (z - z1) - (z2 - z1) * (x - x1);
    if (!isNext) lines.push([x, z, x, z]);
    else if (Math.abs(bend) < 1e-6) lines.splice(-1, 1, [x1, z1, x, z]);
    else lines.push([x2, z2, x, z]);
  }
  for (const item of plan.furniture) {
    const [x1, z1] = [item.x / 1000, -item.y / 1000];
    const [x2, z2] = [x1 + item.w / 1000, z1 - item.d / 1000];
    lines.push([x1, z1, x2, z1], [x2, z1, x2, z2]);
    lines.push([x2, z2, x1, z2], [x1, z2, x1, z1]);
  }
  return lines;
}

// 선 [x1, z1, x2, z2] 마다 바닥에 띠를 하나 깐다. 앞에 있는 것에 가려지지 않는다.
function createLines(color, lines) {
  const strips = new THREE.InstancedMesh(
    new THREE.PlaneGeometry().rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ color, depthTest: false }),
    lines.length,
  );
  strips.frustumCulled = false;
  const strip = new THREE.Object3D();
  strips.setWidth = (width) => {
    lines.forEach(([x1, z1, x2, z2], i) => {
      strip.position.set((x1 + x2) / 2, 0.02, (z1 + z2) / 2);
      strip.rotation.y = Math.atan2(z1 - z2, x2 - x1);
      strip.scale.set(Math.hypot(x2 - x1, z2 - z1) + width, 1, width);
      strip.updateMatrix();
      strips.setMatrixAt(i, strip.matrix);
    });
    strips.instanceMatrix.needsUpdate = true;
  };
  return strips;
}

// 도면과 같은 방향으로 곧장 내려다보는 카메라. 모델이 도면 밖에 지은 집(lines)까지 화면에 담는다.
function createSkyCamera(plan, lines) {
  const plot = new THREE.Box2().setFromPoints(
    plan.outer.map(([x, y]) => new THREE.Vector2(x / 1000, -y / 1000)),
  );
  const view = plot.clone();
  for (const [x1, z1, x2, z2] of lines) {
    const ends = [new THREE.Vector2(x1, z1), new THREE.Vector2(x2, z2)];
    if (ends.every((end) => plot.distanceToPoint(end) <= NEARBY)) {
      ends.forEach((end) => view.expandByPoint(end));
    }
  }
  const [width, depth] = view.getSize(new THREE.Vector2());
  const [x, z] = view.getCenter(new THREE.Vector2());
  // 천장 바로 위까지는 자르고 본다. 벽과 한 덩어리인 천장이 방을 가리지 않는다.
  const near = 50 - plan.ceiling / 1000 - 0.01;
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, near, 100);
  camera.up.set(0, 0, -1);
  camera.position.set(x, 50, z);
  camera.lookAt(x, 0, z);
  camera.fit = (aspect) => {
    const half = Math.max(depth + 1.2, (width + 1.2) / aspect) / 2;
    camera.top = half;
    camera.bottom = -half;
    camera.right = half * aspect;
    camera.left = -half * aspect;
    camera.updateProjectionMatrix();
  };
  return camera;
}

// 시작할 때 보는 쪽: 정답 벽에 막힐 때까지 가장 멀리 트인 방향. 도면으로만 정해 모델마다 같다.
// 창 높이 아래에서 재므로 창은 막힌 것이고 문은 트인 것이며, 문으로 집 밖에 나가는 방향은 뺀다.
// 5° 간격으로 도면 위쪽(-Z)부터 왼쪽으로 돌며 재고, 길이가 같으면 먼저 잰 쪽이다.
function openYaw(plan, x, z) {
  let best = { yaw: 0, steps: 0 };
  for (let degree = 0; degree < 360; degree += 5) {
    const yaw = (degree * Math.PI) / 180;
    const at = (steps) => [
      x - Math.sin(yaw) * steps * 0.05,
      z - Math.cos(yaw) * steps * 0.05,
    ];
    let steps = 1;
    while (isInHouse(plan, ...at(steps)) && !isSolid(plan, ...at(steps), 0.3)) {
      steps++;
    }
    if (steps > best.steps && isInHouse(plan, ...at(steps))) {
      best = { yaw, steps };
    }
  }
  return best.yaw;
}

function isInHouse({ outer }, x, z) {
  const [px, py] = [x * 1000, -z * 1000];
  let isInside = false;
  outer.forEach(([ax, ay], i) => {
    const [bx, by] = outer[(i + 1) % outer.length];
    if (ay > py !== by > py && px < ax + ((bx - ax) * (py - ay)) / (by - ay)) {
      isInside = !isInside;
    }
  });
  return isInside;
}

// 서 있는 자리와 보는 방향. lines 는 몸이 닿으면 안 되는 선들 [x1, z1, x2, z2] 이다.
function createWalker(lines, x, z, yaw) {
  const nearest = (x, z) => {
    let best = { x, z, distance: Infinity };
    for (const [x1, z1, x2, z2] of lines) {
      const [dx, dz] = [x2 - x1, z2 - z1];
      const k = ((x - x1) * dx + (z - z1) * dz) / (dx * dx + dz * dz);
      const t = Math.min(1, Math.max(0, k));
      const [px, pz] = [x1 + dx * t, z1 + dz * t];
      const distance = Math.hypot(x - px, z - pz);
      if (distance < best.distance) best = { x: px, z: pz, distance };
    }
    return best;
  };
  const walker = { x, z, yaw, pitch: 0, look, walk };
  return walker;

  function look(left, up) {
    walker.yaw += left;
    walker.pitch = Math.min(
      MAX_PITCH,
      Math.max(-MAX_PITCH, walker.pitch + up),
    );
  }

  function walk(forward, right, distance) {
    const length = Math.hypot(forward, right);
    if (!length) return;
    const [sin, cos] = [Math.sin(walker.yaw), Math.cos(walker.yaw)];
    const [toX, toZ] = [
      (cos * right - sin * forward) / length,
      (-sin * right - cos * forward) / length,
    ];
    for (let left = distance; left > 0; left -= STRIDE) {
      step(toX, toZ, Math.min(left, STRIDE));
    }
  }

  function step(toX, toZ, distance) {
    let x = walker.x + toX * distance;
    let z = walker.z + toZ * distance;
    // 닿은 선에서 몸 반지름만큼 밀어내면 비스듬한 벽도 타고 미끄러진다. 구석에서는 선 둘을 번갈아 밀어낸다.
    for (let i = 0; i < 8; i++) {
      const wall = nearest(x, z);
      if (wall.distance >= BODY) break;
      const push = BODY / wall.distance;
      x = wall.x + (x - wall.x) * push;
      z = wall.z + (z - wall.z) * push;
    }
    // 모델이 시작점에 벽이나 가구를 놓았어도 더 파고들지만 않으면 움직인다
    const room = Math.min(BODY - 0.001, nearest(walker.x, walker.z).distance);
    // 가려던 쪽으로 나아가지 못하면 그 자리에 선다. 안 그러면 구석에서 떤다.
    const gain = (x - walker.x) * toX + (z - walker.z) * toZ;
    if (gain > 0 && nearest(x, z).distance >= room) {
      Object.assign(walker, { x, z });
    }
  }
}

function listen(walker, isWalking) {
  const held = new Map(); // 누른 손가락(pointerId)이나 키 → STEPS·TURNS 의 이름
  let drag = null;

  addEventListener("keydown", (event) => {
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    const isStep = event.code in STEPS || event.code in TURNS;
    if (isStep) held.set(event.code, event.code);
    // 끼워 넣은 페이지가 대신 스크롤되지 않게 한다. 단추 위의 스페이스는 단추를 누른다.
    const isPress = event.target instanceof HTMLButtonElement;
    if (isStep || (event.code === "Space" && !isPress)) event.preventDefault();
  });
  addEventListener("keyup", ({ code }) => held.delete(code));
  addEventListener("blur", release);

  canvas.addEventListener("pointerdown", (event) => {
    if (event.button !== 0) return;
    // iframe 은 눌러도 저절로 키보드를 받지 않는 브라우저가 있다
    window.focus();
    canvas.focus({ preventScroll: true });
    if (drag || document.pointerLockElement || !isWalking()) return;
    const { pointerId, clientX, clientY } = event;
    drag = { pointerId, x: clientX, y: clientY, length: 0 };
  });
  addEventListener("pointermove", (event) => {
    if (document.pointerLockElement) {
      walker.look(-event.movementX * MOUSE, -event.movementY * MOUSE);
    } else if (!(event.buttons & 1)) {
      // iframe 밖에서 놓으면 pointerup 이 오지 않는다
      drop(event.pointerId);
    } else if (drag?.pointerId === event.pointerId) {
      const [dx, dy] = [event.clientX - drag.x, event.clientY - drag.y];
      walker.look(dx * DRAG, dy * DRAG); // 잡아끈 자리가 손을 따라온다
      drag.x = event.clientX;
      drag.y = event.clientY;
      drag.length += Math.hypot(dx, dy);
    }
  });
  const lift = ({ type, pointerId, pointerType }) => {
    const isClick =
      type === "pointerup" && drag?.pointerId === pointerId && drag.length < 4;
    drop(pointerId);
    // 거절되면(허락 안 한 iframe, 지원 안 하는 브라우저) 끌어서 보면 된다
    if (isClick && pointerType === "mouse") {
      canvas.requestPointerLock?.()?.catch(() => {});
    }
  };
  addEventListener("pointerup", lift);
  addEventListener("pointercancel", lift);

  for (const button of document.querySelectorAll("#pad button")) {
    const { key } = button.dataset;
    button.addEventListener("pointerdown", (event) => {
      if (event.button === 0) held.set(event.pointerId, key);
    });
    // 키보드나 화면 읽기 프로그램으로 누르면 한 걸음
    button.addEventListener("click", ({ detail }) => {
      if (detail === 0) walker.walk(...STEPS[key], 0.4);
    });
  }

  function drop(pointerId) {
    held.delete(pointerId);
    if (drag?.pointerId === pointerId) drag = null;
  }

  function release() {
    held.clear();
    drag = null;
  }

  function apply(seconds) {
    if (!isWalking()) return;
    let [forward, right, turn] = [0, 0, 0];
    for (const key of new Set(held.values())) {
      forward += STEPS[key]?.[0] ?? 0;
      right += STEPS[key]?.[1] ?? 0;
      turn += TURNS[key] ?? 0;
    }
    walker.look(turn * TURN * seconds, 0);
    walker.walk(forward, right, SPEED * seconds);
  }

  return { apply, release };
}
