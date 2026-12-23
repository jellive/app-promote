import { readFileSync } from "node:fs";
import {
  test,
  expect,
  devices,
  type Frame,
  type Locator,
  type Page,
} from "@playwright/test";
import { isSolid, parsePlan, truthFaces } from "../lab/floorplan/plan.mjs";

const FOLDER = "/lab-static/floorplan/";
const viewer = (run: string) => `${FOLDER}viewer.html?run=${run}`;
const TRUTH = "practice/truth/1";
const CSP =
  "sandbox allow-scripts allow-pointer-lock; default-src 'none'; script-src 'self'; style-src 'unsafe-inline'; img-src 'self' data: blob:; connect-src 'none'; frame-ancestors 'self'";

const isDesktop = () => test.info().project.name.startsWith("Desktop");

const state = (page: Page | Frame, name: string) =>
  expect(page.locator("body")).toHaveAttribute("data-state", name);

async function openViewer(page: Page, run = TRUTH) {
  await page.goto(viewer(run));
  await state(page, "ready");
}

type Pose = { x: number; z: number; yaw: number; pitch: number };
const toPose = (text: string): Pose => {
  const [x, z, yaw, pitch] = text.split(" ").map(Number);
  return { x, z, yaw, pitch };
};
const poseOf = async (page: Page | Frame) =>
  toPose((await page.locator("body").getAttribute("data-pose")) ?? "");

// 열 번 그리는 동안 자리와 방향이 그대로일 때까지 기다린다
const settled = (page: Page | Frame) =>
  page.evaluate(async () => {
    let before = "";
    for (let same = 0; same < 10; ) {
      await new Promise(requestAnimationFrame);
      const now = document.body.dataset.pose!;
      same = now === before ? same + 1 : 0;
      before = now;
    }
  });

// 화면에 보이는 색. at 은 [가로, 세로] 비율 자리들이고 색은 [r, g, b] 다.
async function colorsAt(page: Page, at: [number, number][]) {
  const png = await page.screenshot();
  return page.evaluate(
    async ([data, spots]) => {
      const image = new Image();
      image.src = `data:image/png;base64,${data}`;
      await image.decode();
      const canvas = document.createElement("canvas");
      [canvas.width, canvas.height] = [image.width, image.height];
      const context = canvas.getContext("2d")!;
      context.drawImage(image, 0, 0);
      return spots.map(([x, y]) => [
        ...context
          .getImageData(x * image.width, y * image.height, 1, 1)
          .data.slice(0, 3),
      ]);
    },
    [png.toString("base64"), at] as const,
  );
}

// 3D 화면에서 검은 선(모델의 벽)이 차지하는 네모. 화면 비율로 재고, 없으면 null 이다.
async function blackBox(page: Page) {
  const showControls = (isShown: boolean) =>
    page.evaluate((opacity) => {
      for (const name of ["bar", "pad"]) {
        document.getElementById(name)!.style.opacity = opacity;
      }
    }, String(Number(isShown)));
  await showControls(false); // 글자와 테두리도 검다
  const png = await page.screenshot();
  await showControls(true);
  return page.evaluate(async (data) => {
    const image = new Image();
    image.src = `data:image/png;base64,${data}`;
    await image.decode();
    const canvas = document.createElement("canvas");
    const { width, height } = Object.assign(canvas, {
      width: image.width,
      height: image.height,
    });
    const context = canvas.getContext("2d")!;
    context.drawImage(image, 0, 0);
    const { data: colors } = context.getImageData(0, 0, width, height);
    const box = { left: 1, right: 0, top: 1, bottom: 0 };
    for (let i = 0; i < width * height; i++) {
      const k = i * 4;
      if (colors[k] > 40 || colors[k + 1] > 40 || colors[k + 2] > 40) continue;
      const [x, y] = [(i % width) / width, Math.floor(i / width) / height];
      box.left = Math.min(box.left, x);
      box.right = Math.max(box.right, x);
      box.top = Math.min(box.top, y);
      box.bottom = Math.max(box.bottom, y);
    }
    return box.right ? box : null;
  }, png.toString("base64"));
}

// 위에서 볼 때 w × d (m) 도면의 장면 좌표가 보이는 자리. 모델이 도면 밖에 지은 것이 없을 때 맞다.
function onTop(
  page: Page,
  x: number,
  z: number,
  [w, d] = [9, 7.4], // 연습 도면
): [number, number] {
  const { width, height } = page.viewportSize()!;
  const down = Math.max(d + 1.2, ((w + 1.2) * height) / width);
  const across = (down * width) / height;
  return [0.5 + (x - w / 2) / across, 0.5 + (z + d / 2) / down];
}

const isPink = ([r, g, b]: number[]) => r > 200 && g < 120 && b > 90;

async function lookFromTop(page: Page) {
  await page.getByRole("button", { name: "위에서 보기" }).click();
  await expect(page.locator("body")).toHaveAttribute("data-view", "top");
}

// 회차 하나를 시험이 쓴 scene.js 로 바꿔치기한다
async function serveScene(page: Page, code: string) {
  await page.route("**/runs/practice/test/1/scene.js", (route) =>
    route.fulfill({
      contentType: "text/javascript",
      headers: { "Access-Control-Allow-Origin": "*" },
      body: code,
    }),
  );
  return "practice/test/1";
}

// 연습 도면을 바꿔치기한다
async function servePlan(page: Page, plan: object) {
  await page.unroute("**/plans/practice.mjs");
  await page.route("**/plans/practice.mjs", (route) =>
    route.fulfill({
      contentType: "text/javascript",
      headers: { "Access-Control-Allow-Origin": "*" },
      body: `export default ${JSON.stringify(plan)}`,
    }),
  );
}

// 3 × 6m 방. 위쪽 벽은 거의 다 창이고 아래쪽 벽 가운데에 현관문이 있다.
const SMALL_ROOM = {
  id: "test",
  ceiling: 2400,
  outerThickness: 200,
  innerThickness: 120,
  outer: [
    [0, 0],
    [3000, 0],
    [3000, 6000],
    [0, 6000],
  ],
  inner: [],
  openings: [
    { id: "d1", kind: "door", wall: "o0", from: 1000, width: 1000 },
    { id: "win1", kind: "window", wall: "o2", from: 250, width: 2500 },
  ],
  furniture: [],
  rooms: [],
  dims: [],
};

// 정답 장면을 만들고 나서 change 를 한 번 더 돌린 장면
const TRUTH_CODE = readFileSync(
  `public${FOLDER}runs/${TRUTH}/scene.js`,
  "utf8",
).replace("export function createScene", "function build");
const truthBut = (change: string) => `${TRUTH_CODE}
export function createScene(THREE) {
  const scene = build(THREE);
  ${change}
  return scene;
}`;

test("직접 열어도 격리되고 정답 방이 보인다", async ({ page }) => {
  const response = await page.goto(viewer(TRUTH));
  expect(response?.headers()).toMatchObject({
    "content-security-policy": CSP,
    "access-control-allow-origin": "*",
    "x-content-type-options": "nosniff",
  });
  await state(page, "ready");
  expect(await page.evaluate(() => window.origin)).toBe("null");
  // 같은 서버의 읽을 수 있는 파일이라, 막는 것은 격리 헤더뿐이다
  const outcome = await page.evaluate((url) => {
    const answer = fetch(url).then(
      (r) => `읽음 ${r.status}`,
      () => "막힘",
    );
    return answer;
  }, `${FOLDER}viewer.mjs`);
  expect(outcome).toBe("막힘");

  // 정답 장면에는 빛이 없다. 기본 빛이 없으면 물체가 모두 검다.
  const spots = [0.35, 0.5, 0.65].flatMap((y) =>
    [0.2, 0.35, 0.5, 0.65, 0.8].map((x): [number, number] => [x, y]),
  );
  const colors = await colorsAt(page, spots);
  expect(new Set(colors.map(String)).size).toBeGreaterThan(3);
  for (const color of colors) expect(Math.max(...color)).toBeGreaterThan(60);
});

test("격리 헤더는 정적 파일에만 붙는다", async ({ request }) => {
  const cspOf = async (path: string) =>
    (await request.get(path)).headers()["content-security-policy"];
  expect(await cspOf(`${FOLDER}runs/${TRUTH}/scene.js`)).toBe(CSP);
  expect(await cspOf("/")).toBeUndefined();
  expect(await cspOf("/lab/floorplan")).toBe("frame-src 'self'");
});

test("열 수 없으면 빈 화면 대신 이유를 보인다", async ({ page }) => {
  const reasonOf = async (run: string) => {
    await page.goto(viewer(run));
    await state(page, "failed");
    await expect(page.getByRole("status")).toContainText("방을 열지 못했다");
    return page.locator("#reason").innerText();
  };
  for (const run of ["", "practice/truth", "../truth/1", "Practice/truth/1"]) {
    expect(await reasonOf(run)).toContain("run 값");
  }
  expect(await reasonOf("nowhere/truth/1")).toContain("도면 nowhere");
  expect(await reasonOf("practice/truth/999")).toContain("scene.js 를 읽다");
  const broken = await serveScene(
    page,
    `export function createScene() { throw new Error("no roof"); }`,
  );
  expect(await reasonOf(broken)).toContain("no roof");
});

test("만들 때는 멀쩡해도 그리다 실패하면 이유를 보인다", async ({ page }) => {
  const run = await serveScene(
    page,
    `export function createScene(THREE) {
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshBasicMaterial());
      mesh.frustumCulled = false;
      mesh.onBeforeRender = () => { throw null; };
      return mesh;
    }`,
  );
  await page.goto(viewer(run));
  await state(page, "failed");
  await expect(page.locator("#reason")).toHaveText("장면을 보이다 실패했다: null");
});

test("WebGL 이 없으면 그렇게 알린다", async ({ page }) => {
  await page.addInitScript(() => {
    HTMLCanvasElement.prototype.getContext = () => null;
  });
  await page.goto(viewer(TRUTH));
  await state(page, "failed");
  await expect(page.locator("#reason")).toContainText("WebGL");
});

test("시작점에서 가장 멀리 트인 쪽을 보고 시작한다", async ({ page }) => {
  await openViewer(page);
  const { x, z, yaw, pitch } = await poseOf(page);
  expect([x, z, pitch]).toEqual([4.8, -1.45, 0]);
  // 안벽 w1 의 문 d3 너머로 거실 끝까지 4.9m 가 트여 있다
  expect(yaw).toBeCloseTo((310 * Math.PI) / 180, 3);
});

test("시작할 때 창이나 현관문으로 바깥을 보지 않는다", async ({
  page,
}) => {
  const run = await serveScene(
    page,
    "export const createScene = (THREE) => new THREE.Scene();",
  );
  const degreeFrom = async (start: [number, number]) => {
    await servePlan(page, { ...SMALL_ROOM, start });
    await openViewer(page, run);
    return Math.round(((await poseOf(page)).yaw * 180) / Math.PI);
  };
  // 좌우가 같은 방이라 350° 와 길이가 같고, 먼저 잰 10° 를 고른다
  expect(await degreeFrom([1500, 800])).toBe(10);
  // 170~190° 사이는 현관문으로 나간다
  expect(await degreeFrom([1500, 5200])).toBe(170);
});

test("눈높이는 1.6m 다", async ({ page }) => {
  // 시작점을 두른 띠 셋: 1.55m 아래는 빨강, 1.55~1.65m 는 초록, 그 위는 파랑
  const run = await serveScene(
    page,
    `export function createScene(THREE) {
      const scene = new THREE.Scene();
      for (const [color, from, to] of [[0xff0000, 0, 1.55], [0x00ff00, 1.55, 1.65], [0x0000ff, 1.65, 4]]) {
        const band = new THREE.Mesh(
          new THREE.CylinderGeometry(2, 2, to - from, 64, 1, true),
          new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide }),
        );
        band.position.set(4.8, (from + to) / 2, -1.45);
        scene.add(band);
      }
      return scene;
    }`,
  );
  await openViewer(page, run);
  await expect
    .poll(async () => (await colorsAt(page, [[0.5, 0.5]]))[0])
    .toEqual([0, 255, 0]);
});

test("모델이 단 빛이 있으면 빛을 더하지 않는다", async ({ page }) => {
  const run = await serveScene(
    page,
    truthBut("scene.add(new THREE.AmbientLight(0xffffff, 0));"),
  );
  await openViewer(page, run);
  const [middle] = await colorsAt(page, [[0.5, 0.65]]);
  expect(middle).toEqual([0, 0, 0]);
});

test("그리는 해상도는 화면 배율 2 까지만 따라간다", async ({ page }) => {
  await openViewer(page);
  const [scale, ratio] = await page.evaluate(() => {
    const canvas = document.querySelector("canvas")!;
    return [canvas.width / innerWidth, devicePixelRatio];
  });
  expect(scale).toBeCloseTo(Math.min(ratio, 2), 1);
});

test("탭이 숨으면 그리기를 멈추고 돌아오면 다시 그린다", async ({ page }) => {
  await page.addInitScript(() => {
    const counter = window as unknown as { draws: number };
    counter.draws = 0;
    const { drawElements, drawArrays } = WebGL2RenderingContext.prototype;
    Object.assign(WebGL2RenderingContext.prototype, {
      drawElements(...args: Parameters<typeof drawElements>) {
        counter.draws++;
        return drawElements.apply(this as WebGL2RenderingContext, args);
      },
      drawArrays(...args: Parameters<typeof drawArrays>) {
        counter.draws++;
        return drawArrays.apply(this as WebGL2RenderingContext, args);
      },
    });
  });
  await openViewer(page);
  // 화면이 열 번 바뀌는 동안 그린 횟수
  const drawsWhile = (hidden: boolean) =>
    page.evaluate(async (hidden) => {
      const counter = window as unknown as { draws: number };
      Object.defineProperty(document, "hidden", {
        value: hidden,
        configurable: true,
      });
      document.dispatchEvent(new Event("visibilitychange"));
      const from = counter.draws;
      for (let i = 0; i < 10; i++) await new Promise(requestAnimationFrame);
      return counter.draws - from;
    }, hidden);
  expect(await drawsWhile(false)).toBeGreaterThan(0);
  expect(await drawsWhile(true)).toBe(0);
  expect(await drawsWhile(false)).toBeGreaterThan(0);
});

// 천장판은 두께 0.1m 다. 따로 된 것은 벽 윗면(2.4m)까지, 한 덩어리는 벽 위에 얹혀 있다.
const CEILINGS = {
  "따로 된 천장": "scene.add(ceiling);",
  // 빛을 천장에 매달아 두면 천장을 감춰도 빛은 남아야 한다
  "전등이 달린 천장": `
    const cord = box(0x222222, 0.02, 0.6, 0.02, 0, -0.3, 0);
    ceiling.add(cord, new THREE.AmbientLight(0xffffff, 10));
    scene.add(ceiling);`,
  "벽과 한 덩어리인 천장": `
    ceiling.position.y = 2.45;
    const wall = box(0xff0000, 0.1, 2.4, 7.4, 0.05, 1.2, -3.7);
    const corners = [ceiling, wall].flatMap((part) => {
      part.updateMatrixWorld();
      const { position } = part.geometry.toNonIndexed().applyMatrix4(part.matrixWorld).attributes;
      return [...position.array];
    });
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.Float32BufferAttribute(corners, 3));
    scene.add(new THREE.Mesh(geometry, ceiling.material));`,
};
for (const [name, build] of Object.entries(CEILINGS)) {
  test(`위에서 보면 ${name}에 가리지 않고 도면 방향으로 보인다`, async ({
    page,
  }) => {
    // 바닥의 왼쪽 위(도면 기준) 반은 초록, 나머지는 파랑. 그 위를 빨간 천장이 덮는다.
    const run = await serveScene(
      page,
      `export function createScene(THREE) {
        const scene = new THREE.Scene();
        const box = (color, w, h, d, x, y, z) => {
          const material = new THREE.MeshLambertMaterial({ color });
          const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
          mesh.position.set(x, y, z);
          return mesh;
        };
        scene.add(box(0x0000ff, 9, 0.1, 7.4, 4.5, -0.05, -3.7));
        scene.add(box(0x00ff00, 4.5, 0.1, 3.7, 2.25, 0, -5.55));
        const ceiling = box(0xff0000, 9, 0.1, 7.4, 4.5, 2.35, -3.7);
        ${build}
        if (!ceiling.children.length) scene.add(new THREE.AmbientLight(0xffffff, 10));
        return scene;
      }`,
    );
    await openViewer(page, run);
    await lookFromTop(page);
    await expect
      .poll(() =>
        colorsAt(page, [
          [0.45, 0.45],
          [0.55, 0.45],
          [0.45, 0.55],
        ]),
      )
      .toEqual([
        [0, 255, 0],
        [0, 0, 255],
        [0, 0, 255],
      ]);
  });
}

test("안개는 걸을 때만 보인다", async ({ page }) => {
  const run = await serveScene(
    page,
    `export function createScene(THREE) {
      const scene = new THREE.Scene();
      const material = new THREE.MeshBasicMaterial({ color: 0x00ff00 });
      const floor = new THREE.Mesh(new THREE.BoxGeometry(40, 0.1, 40), material);
      scene.add(floor);
      scene.fog = new THREE.Fog(0xff00ff, 0.1, 0.2);
      return scene;
    }`,
  );
  await openViewer(page, run);
  const floor = async () => (await colorsAt(page, [[0.5, 0.75]]))[0];
  await expect.poll(floor).toEqual([255, 0, 255]);
  await lookFromTop(page);
  await expect.poll(floor).toEqual([0, 255, 0]);
  await page.getByRole("button", { name: "위에서 보기" }).click();
  await expect.poll(floor).toEqual([255, 0, 255]);
});

test("위에서 보면 모델의 벽은 검은 선, 유리는 파란 선이고 문은 빈틈이다", async ({
  page,
}) => {
  await openViewer(page);
  expect(await blackBox(page)).toBeNull(); // 걸을 때는 안 보인다
  await lookFromTop(page);
  const seen = async () =>
    (
      await colorsAt(page, [
        onTop(page, 2.5, 0), // 바깥벽 o0 의 바깥면
        onTop(page, 7.5, -2.3 - 0.06), // 안벽 w1 의 위쪽 면
        onTop(page, 3.8, -7.3), // 창 win1 의 유리
        onTop(page, 4.8, 0), // 문 d1
        onTop(page, 6, -2.3 - 0.06), // 문 d3
      ])
    ).map(([r, , b]) => (b < 40 ? "검정" : r < 80 && b > 180 ? "파랑" : "빈틈"));
  await expect
    .poll(seen)
    .toEqual(["검정", "검정", "파랑", "빈틈", "빈틈"]);
  await page.getByRole("button", { name: "위에서 보기" }).click();
  await expect(page.locator("body")).toHaveAttribute("data-view", "walk");
  await expect.poll(() => blackBox(page)).toBeNull();
});

test("위에서 보면 다른 자리에 지은 집도 화면에 다 들어온다", async ({ page }) => {
  test.setTimeout(60_000); // 뷰어를 다섯 번 연다
  // 검은 선이 화면 끝에 닿지 않고, 잘리지 않아 집의 가로세로 비가 그대로다
  const houseOf = async (change: string) => {
    await page.unroute("**/runs/practice/test/1/scene.js");
    await openViewer(page, await serveScene(page, truthBut(change)));
    await lookFromTop(page);
    await expect.poll(() => blackBox(page)).not.toBeNull();
    const box = (await blackBox(page))!;
    const { width, height } = page.viewportSize()!;
    return {
      margin: Math.min(box.left, 1 - box.right, box.top, 1 - box.bottom),
      wide: (box.right - box.left) * width,
      ratio:
        ((box.right - box.left) * width) / ((box.bottom - box.top) * height),
    };
  };
  const usual = await houseOf("");
  for (const change of [
    "scene.scale.z = -1;",
    "scene.scale.x = -1;",
    "scene.position.set(-4.5, 0, 3.7);",
  ]) {
    const { margin, ratio } = await houseOf(change);
    expect(margin, change).toBeGreaterThan(0.01);
    expect(Math.abs(ratio - 9 / 7.4), change).toBeLessThan(0.05);
  }
  // 하늘 구도 1.2m 에서 잘리지만 화면을 정하지는 않는다
  const { wide } = await houseOf(`
    const sky = new THREE.MeshBasicMaterial({ color: 0x87ceeb, side: THREE.BackSide });
    scene.add(new THREE.Mesh(new THREE.SphereGeometry(60, 32, 16), sky));`);
  expect(wide).toBeCloseTo(usual.wide, 0);
});

test("정답 선은 켰을 때만 정답 벽 자리에 보인다", async ({ page }) => {
  // 통째로 옮긴 장면을 따라가면 안 된다
  const run = await serveScene(
    page,
    `export function createScene(THREE) {
      const scene = new THREE.Scene();
      scene.position.set(1, 0, 1);
      return scene;
    }`,
  );
  await openViewer(page, run);
  await lookFromTop(page);
  const overlay = page.getByRole("button", { name: "정답 선" });
  const pinks = async () =>
    (
      await colorsAt(page, [
        onTop(page, 2.5, 0), // 바깥벽 o0 의 바깥면
        onTop(page, 1.2, -6.7), // 침대의 위쪽 변
        onTop(page, 4.8, 0), // 문 d1
        onTop(page, 3.8, -7.4), // 창 win1
      ])
    ).map(isPink);
  await expect(overlay).toHaveAttribute("aria-pressed", "false");
  expect(await pinks()).toEqual([false, false, false, false]);
  await overlay.click();
  await expect(overlay).toHaveAttribute("aria-pressed", "true");
  await expect.poll(pinks).toEqual([true, true, false, false]);
});

test("정답 선은 방 안에서 끝나는 벽도 둘레를 따라 돈다", async ({ page }) => {
  const free = { id: "w1", a: [1500, 2000], b: [1500, 4000] };
  await servePlan(page, { ...SMALL_ROOM, inner: [free], start: [800, 800] });
  const run = await serveScene(
    page,
    "export const createScene = (THREE) => new THREE.Scene();",
  );
  await openViewer(page, run);
  await lookFromTop(page);
  await page.getByRole("button", { name: "정답 선" }).click();
  const around: [number, number][] = [
    [1.44, -3], // 왼쪽 면
    [1.56, -3], // 오른쪽 면
    [1.5, -2], // 아래 끝
    [1.5, -4], // 위 끝
    [1.5, -3], // 벽 속
  ];
  await expect
    .poll(async () =>
      (
        await colorsAt(
          page,
          around.map(([x, z]) => onTop(page, x, z, [3, 6])),
        )
      ).map(isPink),
    )
    .toEqual([true, true, true, true, false]);
});

test("정답 선은 겹친 모델의 선보다 가늘어 둘 다 보인다", async ({ page }) => {
  await openViewer(page);
  await lookFromTop(page);
  await page.getByRole("button", { name: "정답 선" }).click();
  // 바깥벽 o0 의 바깥면을 가로지르는 짧은 줄
  const { height } = page.viewportSize()!;
  const [x, y] = onTop(page, 2.5, 0);
  const across = Array.from({ length: 13 }, (_, i): [number, number] => [
    x,
    y + (i / 2 - 3) / height,
  ]);
  const kinds = async () =>
    (await colorsAt(page, across)).map(([r, g, b]) =>
      r > 200 && g < 120 ? "분홍" : Math.max(r, g, b) < 100 ? "검정" : "-",
    );
  await expect.poll(async () => new Set(await kinds())).toContain("분홍");
  const seen = await kinds();
  expect(seen.slice(0, seen.indexOf("분홍"))).toContain("검정");
  expect(seen.slice(seen.lastIndexOf("분홍"))).toContain("검정");
});

test.describe("끼워 넣은 뷰어", () => {
  type Told = { data: { type: string; reason?: string }; origin: string };

  async function embed(page: Page, run: string) {
    await page.goto("/");
    await page.evaluate((src) => {
      const told: unknown[] = [];
      Object.assign(window, { told });
      addEventListener("message", ({ data, origin }) => {
        if (["ready", "error"].includes(data?.type)) told.push({ data, origin });
      });
      const frame = document.createElement("iframe");
      frame.id = "viewer";
      frame.setAttribute("sandbox", "allow-scripts allow-pointer-lock");
      frame.style.cssText =
        "position:fixed;inset:0;width:100%;height:100%;z-index:9999;border:0";
      frame.src = src;
      document.body.append(frame);
    }, viewer(run));
    const handle = await page.locator("#viewer").elementHandle();
    return (await handle!.contentFrame())!;
  }
  const told = (page: Page) =>
    page.evaluate(() => (window as unknown as { told: Told[] }).told);
  const send = (page: Page, message: object) =>
    page.evaluate((message) => {
      const frame = document.querySelector<HTMLIFrameElement>("#viewer")!;
      frame.contentWindow!.postMessage(message, "*");
    }, message);

  test("준비되면 알리고, 부모의 메시지만 듣는다", async ({ page }) => {
    const frame = await embed(page, TRUTH);
    await expect
      .poll(() => told(page))
      .toEqual([{ data: { type: "ready" }, origin: "null" }]);
    const body = frame.locator("body");
    await expect(frame.getByRole("button", { name: "정답 선" })).toBeHidden();

    // 뷰어 안의 코드가 부모인 척 보낸 것
    await frame.evaluate(
      () =>
        new Promise((done) => {
          addEventListener("message", done, { once: true });
          postMessage({ type: "view", mode: "top" }, "*");
        }),
    );
    await expect(body).toHaveAttribute("data-view", "walk");

    await send(page, { type: "view", mode: "top" });
    await expect(body).toHaveAttribute("data-view", "top");
    await send(page, { type: "view", mode: "walk" });
    await expect(body).toHaveAttribute("data-view", "walk");
    const overlay = frame.locator("#overlay");
    await send(page, { type: "overlay", on: true });
    await expect(overlay).toHaveAttribute("aria-pressed", "true");
    await send(page, { type: "overlay", on: false });
    await expect(overlay).toHaveAttribute("aria-pressed", "false");
  });

  test("못 열면 이유를 알린다", async ({ page }) => {
    await embed(page, "practice/truth/999");
    await expect.poll(async () => (await told(page)).length).toBe(1);
    const [{ data }] = await told(page);
    expect(data.type).toBe("error");
    expect(data.reason).toContain("scene.js 를 읽다");
  });

  test("누르면 키보드로 걷고, 부모 페이지는 스크롤되지 않는다", async ({
    page,
  }) => {
    test.skip(!isDesktop(), "키보드는 데스크톱에서 본다");
    // 리눅스 headless shell 은 마우스를 붙잡으면 가만히 있어도 이동 이벤트를 쏟아 내 키가 밀린다
    await page.addInitScript(() => {
      Reflect.deleteProperty(Element.prototype, "requestPointerLock");
    });
    const frame = await embed(page, TRUTH);
    await state(frame, "ready");
    await page.mouse.click(400, 400);
    await page.keyboard.press("Space");
    for (const key of ["ArrowDown", "ArrowUp"]) {
      const from = await poseOf(frame);
      await page.keyboard.down(key);
      await expect.poll(async () => (await poseOf(frame)).z).not.toBe(from.z);
      await page.keyboard.up(key);
    }
    expect(await page.evaluate(() => scrollY)).toBe(0);
  });

  test("누르면 마우스를 붙잡아 움직이는 대로 둘러본다", async ({
    playwright,
    baseURL,
  }) => {
    test.skip(
      test.info().project.name !== "Desktop Chrome",
      "마우스를 붙잡을 수 있는 헤드리스는 온전한 크로미움뿐이다",
    );
    const browser = await playwright.chromium.launch({
      channel: "chromium",
      args: ["--mute-audio"],
    });
    try {
      const page = await browser.newPage({ baseURL });
      const frame = await embed(page, TRUTH);
      await state(frame, "ready");
      const { yaw } = await poseOf(frame);
      await page.mouse.click(600, 400);
      const locked = () =>
        frame.evaluate(() => document.pointerLockElement?.tagName);
      await expect.poll(locked).toBe("CANVAS");
      await page.mouse.move(800, 400, { steps: 4 });
      await expect
        .poll(async () => (await poseOf(frame)).yaw - yaw)
        .toBeCloseTo(-0.44, 1);
      // 위에서 볼 때는 마우스를 놓아준다
      await send(page, { type: "view", mode: "top" });
      await expect.poll(locked).toBeUndefined();

      // 누른 채 iframe 밖으로 나가서 놓으면 뷰어는 놓았다는 소식을 못 듣는다
      await send(page, { type: "view", mode: "walk" });
      await page.locator("#viewer").evaluate((viewer) => {
        viewer.style.width = "400px";
      });
      await page.mouse.move(200, 400);
      await page.mouse.down();
      await page.mouse.move(300, 400, { steps: 4 });
      await page.mouse.move(600, 400, { steps: 4 });
      await page.mouse.up();
      const { yaw: left } = await poseOf(frame);
      await page.mouse.move(300, 400, { steps: 4 });
      await page.mouse.move(200, 400, { steps: 4 });
      await settled(frame);
      expect((await poseOf(frame)).yaw).toBe(left);
    } finally {
      await browser.close();
    }
  });
});

test.describe("걷기", () => {
  const plan = parsePlan(
    JSON.parse(readFileSync("lab/floorplan/plans/practice.json", "utf8")),
  );
  // 벽과 가구에서 떨어진 거리
  const items: { x: number; y: number; w: number; d: number }[] =
    plan.furniture;
  const faces = [0.3, 1.2].flatMap((h) => truthFaces(plan, h));
  const roomAt = ({ x, z }: Pose) => {
    if (isSolid(plan, x, z, 0.3)) return 0;
    const toItem = items.map((f) =>
      Math.hypot(
        Math.max(f.x / 1000 - x, 0, x - (f.x + f.w) / 1000),
        Math.max(-(f.y + f.d) / 1000 - z, 0, z + f.y / 1000),
      ),
    );
    const toWall = faces.map((p) => Math.hypot(p.x - x, p.z - z));
    return Math.min(...toItem, ...toWall);
  };

  // 지나온 자리를 하나도 안 빠뜨리고 모은다
  const record = (page: Page) =>
    page.evaluate(() => {
      const trail: string[] = [];
      Object.assign(window, { trail });
      new MutationObserver(() =>
        trail.push(document.body.dataset.pose!),
      ).observe(document.body, { attributeFilter: ["data-pose"] });
    });
  const trailOf = async (page: Page) =>
    (
      await page.evaluate(() => (window as unknown as { trail: string[] }).trail)
    ).map(toPose);

  test("W 로 걷고 벽과 가구를 뚫지 않는다", async ({ page }) => {
    test.skip(!isDesktop(), "키보드는 데스크톱에서 본다");
    test.setTimeout(60_000);
    // 느린 컴퓨터에서도 넉넉히 그리는 크기
    await page.setViewportSize({ width: 640, height: 400 });
    await openViewer(page);
    await record(page);
    const from = await poseOf(page);
    for (const turn of [0, 700, 700, 700]) {
      if (turn) await page.keyboard.press("ArrowLeft", { delay: turn });
      await page.keyboard.down("KeyW");
      await settled(page);
      await page.keyboard.up("KeyW");
    }
    const trail = await trailOf(page);
    const far = Math.max(
      ...trail.map(({ x, z }) => Math.hypot(x - from.x, z - from.z)),
    );
    expect(far).toBeGreaterThan(1.5);
    const rooms = trail.map(roomAt);
    expect(Math.min(...rooms)).toBeGreaterThan(0.235);
    // 헛걸음이 아니라 벽에 닿아 멈췄다. 겉면은 2cm 마다 찍은 점이라 조금 넉넉히 본다.
    expect(rooms.at(-1)).toBeLessThan(0.27);
  });

  test("W·S·A·D 와 화살표는 보는 쪽을 기준으로 앞뒤·왼쪽·오른쪽이다", async ({
    page,
  }) => {
    test.skip(!isDesktop(), "키보드는 데스크톱에서 본다");
    const run = await serveScene(
      page,
      "export const createScene = (THREE) => new THREE.Scene();",
    );
    await openViewer(page, run);
    const { yaw } = await poseOf(page);
    const goes = async (key: string) => {
      const from = await poseOf(page);
      const moved = async () => {
        const { x, z } = await poseOf(page);
        return [x - from.x, z - from.z];
      };
      await page.keyboard.down(key);
      await expect
        .poll(async () => Math.hypot(...(await moved())), key)
        .toBeGreaterThan(0.1);
      await page.keyboard.up(key);
      await settled(page);
      const [dx, dz] = await moved();
      const ahead = -Math.sin(yaw) * dx - Math.cos(yaw) * dz;
      const right = Math.cos(yaw) * dx - Math.sin(yaw) * dz;
      const length = Math.hypot(dx, dz);
      return [Math.round(ahead / length) + 0, Math.round(right / length) + 0];
    };
    expect(await goes("KeyW")).toEqual([1, 0]);
    expect(await goes("KeyS")).toEqual([-1, 0]);
    expect(await goes("KeyA")).toEqual([0, -1]);
    expect(await goes("KeyD")).toEqual([0, 1]);
    expect(await goes("ArrowUp")).toEqual([1, 0]);
    expect(await goes("ArrowDown")).toEqual([-1, 0]);
  });

  test("발치에만 있는 것과 가슴 높이에만 있는 것에 다 막힌다", async ({
    page,
  }) => {
    test.skip(!isDesktop(), "키보드는 데스크톱에서 본다");
    for (const height of [0.3, 1.2]) {
      await page.unroute("**/runs/practice/test/1/scene.js");
      // 시작점을 반지름 1m 로 두른 낮은 띠
      const run = await serveScene(
        page,
        `export function createScene(THREE) {
          const ring = new THREE.Mesh(
            new THREE.CylinderGeometry(1, 1, 0.2, 64, 1, true),
            new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }),
          );
          ring.position.set(4.8, ${height}, -1.45);
          return ring;
        }`,
      );
      await openViewer(page, run);
      const from = await poseOf(page);
      await page.keyboard.down("KeyW");
      await settled(page);
      await page.keyboard.up("KeyW");
      const { x, z } = await poseOf(page);
      const far = Math.hypot(x - from.x, z - from.z);
      expect(Math.abs(far - 0.75), `높이 ${height}m`).toBeLessThan(0.02);
    }
  });

  test("이동 단추를 키보드로 눌러도 벽을 못 넘는다", async ({ page }) => {
    test.skip(
      test.info().project.name !== "Mobile",
      "이동 단추는 폰에서 본다",
    );
    // 시작점에서 왼쪽은 안벽 w1, 오른쪽은 바깥벽 o0 이고 여섯 번 안에는 문에 닿지 않는다
    for (const name of ["왼쪽으로", "오른쪽으로"]) {
      await openViewer(page);
      const from = await poseOf(page);
      const button = page.getByRole("button", { name });
      const trail: Pose[] = [];
      for (let i = 0; i < 6; i++) {
        await button.press("Enter");
        await settled(page);
        trail.push(await poseOf(page));
      }
      const last = trail.at(-1)!;
      expect(Math.hypot(last.x - from.x, last.z - from.z)).toBeGreaterThan(1);
      const zs = trail.map(({ z }) => z);
      expect(Math.min(...zs), name).toBeGreaterThan(-2.24 + 0.235);
      expect(Math.max(...zs), name).toBeLessThan(-0.2 - 0.235);
      expect(roomAt(last), name).toBeLessThan(0.27);
    }
  });

  test("마우스로 끌어서 둘러본다", async ({ page }) => {
    test.skip(!isDesktop(), "마우스는 데스크톱에서 본다");
    await page.addInitScript(() => {
      const counter = Object.assign(window, { asks: 0 });
      HTMLCanvasElement.prototype.requestPointerLock = () => {
        counter.asks++;
        return Promise.reject(new DOMException("거절", "NotAllowedError"));
      };
    });
    await openViewer(page);
    const from = await poseOf(page);
    await page.mouse.move(700, 500);
    await page.mouse.down();
    await page.mouse.move(900, 560, { steps: 4 });
    await page.mouse.up();
    await expect
      .poll(async () => (await poseOf(page)).yaw - from.yaw)
      .toBeCloseTo(1, 1);
    expect((await poseOf(page)).pitch).toBeCloseTo(0.3, 1);

    // 눌렀을 때 붙잡으려다 거절당해도 끌어서 볼 수 있다
    const asks = () =>
      page.evaluate(() => (window as unknown as { asks: number }).asks);
    for (const button of ["right", "middle"] as const) {
      await page.mouse.click(700, 500, { button });
    }
    await settled(page);
    expect(await asks()).toBe(0);
    await page.mouse.click(700, 500);
    await expect.poll(asks).toBe(1);
    const before = await poseOf(page);
    await page.mouse.down();
    await page.mouse.move(600, 500, { steps: 4 });
    await page.mouse.up();
    await expect
      .poll(async () => (await poseOf(page)).yaw - before.yaw)
      .toBeCloseTo(-0.5, 1);

    // 끄는 중에 위에서 보기로 바뀌면 시선은 거기서 멈춘다
    await page.mouse.move(700, 500);
    await page.mouse.down();
    await page.locator("#top").dispatchEvent("click");
    const { yaw } = await poseOf(page);
    await page.mouse.move(900, 500, { steps: 4 });
    await settled(page);
    expect((await poseOf(page)).yaw).toBe(yaw);
    await page.mouse.up();
  });

  // 손가락을 흉내 낸 포인터 이벤트. 웹킷에는 진짜 터치로 끄는 방법이 없다.
  const touch = (
    target: Locator,
    type: string,
    pointerId: number,
    [clientX, clientY]: [number, number] = [0, 0],
  ) =>
    target.dispatchEvent(type, {
      pointerId,
      pointerType: "touch",
      buttons: type === "pointerup" ? 0 : 1,
      clientX,
      clientY,
      bubbles: true,
    });

  test("폰에서는 단추로 걸으면서 다른 손가락으로 끌어 돌아본다", async ({
    page,
  }) => {
    test.skip(test.info().project.name !== "Mobile", "터치는 폰에서 본다");
    await openViewer(page);
    const from = await poseOf(page);
    const canvas = page.locator("canvas");
    const back = page.getByRole("button", { name: "뒤로" });
    await expect(back).toBeInViewport();
    await touch(back, "pointerdown", 11);
    await touch(canvas, "pointerdown", 12, [300, 300]);
    await touch(canvas, "pointermove", 12, [200, 300]);
    await expect
      .poll(async () => (await poseOf(page)).yaw - from.yaw)
      .toBeCloseTo(-0.5, 2);
    const turned = await poseOf(page);
    await touch(canvas, "pointerup", 12, [200, 300]);
    await expect
      .poll(async () => {
        const { x, z } = await poseOf(page);
        return Math.hypot(x - from.x, z - from.z);
      })
      .toBeGreaterThan(0.2);
    await touch(back, "pointerup", 11);
    await settled(page);
    expect((await poseOf(page)).yaw).toBe(turned.yaw);
  });

  test("진짜 터치로 끌어도 시선이 돌고 페이지는 움직이지 않는다", async ({
    browser,
  }) => {
    test.skip(
      test.info().project.name !== "Desktop Chrome",
      "터치 입력을 넣을 수 있는 것은 크로미움뿐이다",
    );
    const context = await browser.newContext(devices["Pixel 7"]);
    const page = await context.newPage();
    await openViewer(page);
    const from = await poseOf(page);
    const input = await context.newCDPSession(page);
    const finger = (type: string, x: number, y: number) =>
      input.send("Input.dispatchTouchEvent", {
        type: type as "touchStart",
        touchPoints: type === "touchEnd" ? [] : [{ x, y }],
      });
    await finger("touchStart", 200, 300);
    for (const y of [320, 360, 400]) await finger("touchMove", 300, y);
    await finger("touchEnd", 300, 400);
    await expect
      .poll(async () => (await poseOf(page)).yaw - from.yaw)
      .toBeCloseTo(0.5, 1);
    expect((await poseOf(page)).pitch).toBeCloseTo(0.5, 1);
    await context.close();
  });
});
