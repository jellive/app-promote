// 실제 크로미움에서 장면을 돌리는 채점 시험
import assert from "node:assert/strict";
import { createSocket } from "node:dgram";
import { once } from "node:events";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, before, test } from "node:test";
import { setTimeout as sleep } from "node:timers/promises";
import { fileURLToPath } from "node:url";
import { chromium } from "@playwright/test";
import { LAUNCH, gradeAll, gradeFile, launch } from "../grade.mjs";

const fileOf = (path) => fileURLToPath(new URL(path, import.meta.url));
const PLANS = fileOf("../plans");
const PLAN = join(PLANS, "practice.json");
const TRUTH = fileOf(
  "../../../public/lab-static/floorplan/runs/practice/truth/1/scene.js",
);
const LOOP = "export function createScene() { for (;;); }";

const root = mkdtempSync(join(tmpdir(), "lab-browser-"));
let browser;
before(async () => (browser = await launch()));
after(async () => {
  await browser.close();
  rmSync(root, { recursive: true });
});

let count = 0;
function sceneFile(code, dir = String(++count)) {
  mkdirSync(join(root, dir), { recursive: true });
  const path = join(root, dir, "scene.js");
  writeFileSync(path, code);
  return path;
}
const grade = (code) => gradeFile(browser, PLAN, sceneFile(code));

test("정답 장면은 ok 이고 벽이 다 맞는다", async () => {
  const { status, score, stats } = await gradeFile(browser, PLAN, TRUTH);
  assert.equal(status, "ok");
  assert.ok(score.walls.hit >= 0.98);
  assert.equal(score.openings.ok, 5);
  assert.equal(score.walk.reached, 3);
  assert.ok(stats.meshes > 5 && stats.triangles >= stats.meshes * 2);
  assert.ok(stats.ms > 0 && stats.ms < 5000);
});

const BROKEN = {
  "던지는 장면": [
    `export function createScene() { throw new Error("no roof"); }`,
    /no roof/,
  ],
  "읽어 볼 수도 없는 값을 던지는 장면": [
    `export function createScene() { throw { get message() { throw 1; } }; }`,
    /실패했다/,
  ],
  "문법이 틀린 장면": ["export function createScene( {", /SyntaxError/],
  "이름표를 안 단 장면": [
    "function createScene(THREE) { return new THREE.Scene(); }",
    /export/,
  ],
  "Promise 를 주는 장면": [
    "export async function createScene(THREE) { return new THREE.Scene(); }",
    /Object3D/,
  ],
  "아무것도 안 주는 장면": ["export function createScene() {}", /Object3D/],
  "밖에서 three 를 가져오는 장면": [
    `import * as T from "three"; export const createScene = () => new T.Scene();`,
    /TypeError/,
  ],
  "잴 수 없게 얽힌 장면": [
    `export function createScene(THREE) {
      const [a, b] = [new THREE.Group(), new THREE.Group()];
      a.children.push(b);
      b.children.push(a);
      return a;
    }`,
    /재다/,
  ],
};
for (const [name, [code, reason]] of Object.entries(BROKEN)) {
  test(`${name}은 contract-failed 와 이유가 남는다`, async () => {
    const result = await grade(code);
    assert.equal(result.status, "contract-failed");
    assert.match(result.reason, reason);
    assert.equal(result.score, undefined);
  });
}

test("무한 루프는 5초에 끊고 같은 브라우저로 다음 장면을 채점한다", async () => {
  const from = Date.now();
  const stuck = await grade(LOOP);
  const took = Date.now() - from;
  assert.equal(stuck.status, "contract-failed");
  assert.match(stuck.reason, /5초/);
  assert.ok(took >= 5000 && took < 9000, `${took}ms 걸렸다`);
  assert.ok(browser.isConnected());
  const next = await gradeFile(browser, PLAN, TRUTH);
  assert.equal(next.status, "ok");
});

test("멈춘 페이지가 안 닫히면 브라우저를 끝내고 다음 회차는 새 브라우저로 채점한다", async () => {
  sceneFile(LOOP, "runs/practice/loop/1");
  sceneFile(
    "export const createScene = (THREE) => new THREE.Scene();",
    "runs/practice/loop/2",
  );
  const opened = [];
  const launchStubborn = async () => {
    const one = await launch();
    opened.push(one);
    const newContext = one.newContext.bind(one);
    one.newContext = async (options) => {
      const context = await newContext(options);
      if (opened.length === 1) context.close = () => new Promise(() => {});
      return context;
    };
    return one;
  };
  const rows = await gradeAll({
    runsDir: join(root, "runs"),
    plansDir: PLANS,
    launch: launchStubborn,
  });
  assert.deepEqual(
    rows.map((r) => r.status),
    ["contract-failed", "ok"],
  );
  assert.equal(opened.length, 2);
  assert.ok(opened.every((one) => !one.isConnected()));
});

test("Math.random 을 쓰는 장면도 다시 채점하면 ms 말고는 같다", async () => {
  const path = sceneFile(`
    const lift = Math.random();
    export function createScene(THREE) {
      const scene = new THREE.Scene();
      for (let i = 0; i < 40; i++) {
        const wall = new THREE.Mesh(
          new THREE.BoxGeometry(1 + Math.random() * 3, 2.4, 0.2),
          new THREE.MeshStandardMaterial(),
        );
        wall.position.set(Math.random() * 9, 1.2 + lift / 9, -Math.random() * 7);
        scene.add(wall);
      }
      return scene;
    }`);
  const [first, second] = [
    await gradeFile(browser, PLAN, path),
    await gradeFile(browser, PLAN, path),
  ];
  assert.equal(first.status, "ok");
  assert.ok(first.score.walls.extra > 0 && first.score.walls.hit > 0);
  for (const { stats } of [first, second]) delete stats.ms;
  assert.deepEqual(second, first);
});

test("장면은 어떤 길로도 밖에 요청하지 못한다", async () => {
  const hits = new Set();
  const server = createServer((request, response) => {
    hits.add(request.url.slice(1));
    response.end();
  });
  server.on("upgrade", (request, socket) => {
    hits.add(request.url.slice(1));
    socket.destroy();
  });
  const stun = createSocket("udp4").on("message", () => hits.add("webrtc"));
  server.listen(0, "127.0.0.1");
  stun.bind(0, "127.0.0.1");
  await Promise.all([once(server, "listening"), once(stun, "listening")]);

  const host = `127.0.0.1:${server.address().port}`;
  const at = `const at = (path) => "http://${host}/" + path;`;
  const requests = `
    ${at}
    const tag = (name, props) =>
      document.head.append(Object.assign(document.createElement(name), props));
    const ways = [
      () => fetch(at("fetch")).catch(() => {}),
      () => navigator.sendBeacon(at("beacon"), "x"),
      () => new EventSource(at("events")),
      () => new WebSocket("ws://${host}/websocket"),
      () => import(at("import")).catch(() => {}),
      () => (new Image().src = at("image")),
      () => tag("script", { src: at("script") }),
      () => tag("link", { rel: "stylesheet", href: at("style") }),
      () => tag("iframe", { src: at("frame") }),
      () => window.open(at("popup")),
      () => {
        const urls = "stun:127.0.0.1:${stun.address().port}";
        const peer = new RTCPeerConnection({ iceServers: [{ urls }] });
        peer.createDataChannel("x");
        peer.createOffer().then((offer) => peer.setLocalDescription(offer));
      },
    ];
    for (const way of ways) try { way(); } catch {}`;
  // 페이지를 떠나면 다른 요청이 끊기므로 따로 본다
  const navigate = `${at} location.href = at("navigate");`;
  // 다 나갈 때까지 채점이 끝나지 않게 붙든다
  const hold = `
    await new Promise((done) => setTimeout(done, 1500));
    export const createScene = (THREE) => new THREE.Scene();`;
  // 내 컴퓨터로 가는 요청은 크로미움이 따로 막으므로, 그 보호를 꺼야 채점기가 막은 것인지 보인다
  const checks = ["", "WebSockets", "WebRTC"].map(
    (kind) => `LocalNetworkAccessChecks${kind}`,
  );
  const open = `--disable-features=${checks}`;
  try {
    const bare = await chromium.launch({ args: [open] });
    const page = await bare.newPage();
    await page.route("https://lab.invalid/", (route) =>
      route.fulfill({ contentType: "text/html", body: "<!doctype html>" }),
    );
    await page.goto("https://lab.invalid/");
    // 막지 않으면 다 샌다. 느린 컴퓨터에서는 늦게 온다.
    const arrive = async (count) => {
      for (let i = 0; i < 100 && hits.size < count; i++) await sleep(100);
      assert.equal(hits.size, count, `막지 않으면 새는 길: ${[...hits]}`);
    };
    await page.addScriptTag({ type: "module", content: requests });
    await arrive(11);
    await page.addScriptTag({ type: "module", content: navigate });
    await arrive(12);
    await bare.close();

    hits.clear();
    const guarded = await chromium.launch({
      ...LAUNCH,
      args: [...LAUNCH.args, open],
    });
    for (const way of [requests, navigate]) {
      await gradeFile(guarded, PLAN, sceneFile(way + hold));
    }
    await guarded.close();
    assert.deepEqual([...hits], []);
  } finally {
    server.close();
    stun.close();
  }
});
