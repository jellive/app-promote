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
const settled = (page: Page) =>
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
  expect(await cspOf("/lab/floorplan")).toBeUndefined();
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
  // 3 × 6m 방. 위쪽 벽은 거의 다 창이고 아래쪽 벽 가운데에 현관문이 있다.
  const plan = {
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
  const run = await serveScene(
    page,
    "export const createScene = (THREE) => new THREE.Scene();",
  );
  const degreeFrom = async (start: [number, number]) => {
    await page.unroute("**/plans/practice.mjs");
    await page.route("**/plans/practice.mjs", (route) =>
      route.fulfill({
        contentType: "text/javascript",
        headers: { "Access-Control-Allow-Origin": "*" },
        body: `export default ${JSON.stringify({ ...plan, start })}`,
      }),
    );
    await openViewer(page, run);
    return Math.round(((await poseOf(page)).yaw * 180) / Math.PI);
  };
  // 좌우가 같은 방이라 350° 와 길이가 같고, 먼저 잰 10° 를 고른다
  expect(await degreeFrom([1500, 800])).toBe(10);
  // 170~190° 사이는 현관문으로 나간다
  expect(await degreeFrom([1500, 5200])).toBe(170);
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

test("위에서 보면 천장에 가리지 않고 도면 방향으로 보인다", async ({ page }) => {
  // 바닥의 왼쪽 위(도면 기준) 반은 초록, 나머지는 파랑. 그 위를 빨간 천장이 덮는다.
  const run = await serveScene(
    page,
    `export function createScene(THREE) {
      const scene = new THREE.Scene();
      const slab = (color, w, d, x, y, z) => {
        const material = new THREE.MeshBasicMaterial({ color });
        const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, 0.1, d), material);
        mesh.position.set(x, y, z);
        scene.add(mesh);
      };
      slab(0x0000ff, 9, 7.4, 4.5, -0.05, -3.7);
      slab(0x00ff00, 4.5, 3.7, 2.25, 0, -5.55);
      slab(0xff0000, 9, 7.4, 4.5, 2.45, -3.7);
      return scene;
    }`,
  );
  await openViewer(page, run);
  await page.getByRole("button", { name: "위에서 보기" }).click();
  await expect(page.locator("body")).toHaveAttribute("data-view", "top");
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
  await page.getByRole("button", { name: "위에서 보기" }).click();
  const overlay = page.getByRole("button", { name: "정답 선" });
  // 바깥벽 o0 의 바깥면(z = 0) 위와, 문 d1 의 가운데
  const { width, height } = page.viewportSize()!;
  const half = Math.max(7.4, 9 / (width / height)) / 2 + 0.6;
  const spot = (x: number, z: number): [number, number] => [
    0.5 + (x - 4.5) / (2 * half * (width / height)),
    0.5 + (z + 3.7) / (2 * half),
  ];
  const isPink = async () =>
    (await colorsAt(page, [spot(2.5, 0), spot(4.8, 0)])).map(
      ([r, g, b]) => r > 200 && g < 120 && b > 90,
    );
  await expect(overlay).toHaveAttribute("aria-pressed", "false");
  expect(await isPink()).toEqual([false, false]);
  await overlay.click();
  await expect(overlay).toHaveAttribute("aria-pressed", "true");
  await expect.poll(isPink).toEqual([true, false]);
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
    const frame = await embed(page, TRUTH);
    await state(frame, "ready");
    const from = await poseOf(frame);
    await page.mouse.click(400, 400);
    for (const key of ["ArrowDown", "Space", "ArrowUp", "ArrowUp"]) {
      await page.keyboard.press(key, { delay: 150 });
    }
    await expect.poll(async () => (await poseOf(frame)).z).not.toBe(from.z);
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

  test("마우스로 끌어서 둘러본다", async ({ page }) => {
    test.skip(!isDesktop(), "마우스는 데스크톱에서 본다");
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

    // 이 헤드리스 브라우저들은 마우스 붙잡기를 거절한다. 그래도 끌어서 볼 수 있다.
    await page.evaluate(() => {
      const refused = new Promise((done) =>
        document.addEventListener("pointerlockerror", done, { once: true }),
      );
      Object.assign(window, { refused });
    });
    await page.mouse.click(700, 500);
    await page.evaluate(() => (window as unknown as { refused: unknown }).refused);
    const before = await poseOf(page);
    await page.mouse.down();
    await page.mouse.move(600, 500, { steps: 4 });
    await page.mouse.up();
    await expect
      .poll(async () => (await poseOf(page)).yaw - before.yaw)
      .toBeCloseTo(-0.5, 1);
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
