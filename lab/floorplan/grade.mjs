// 모델이 낸 회차를 헤드리스 크로미움에서 돌려 채점한다.
//   yarn node lab/floorplan/grade.mjs              →  runs/** 를 모두 채점해 results.json 에 쓴다
//   yarn node lab/floorplan/grade.mjs --plan <id>  →  그 도면만 채점하고 다른 도면의 결과는 둔다
//
// scene.js 는 믿지 않는 코드다. 뷰어와 같은 격리 헤더를 걸고, 정해 둔 주소 말고는 모두 끊는다.
import { existsSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import { chromium } from "@playwright/test";
import { LAB_HEADERS } from "./headers.mjs";
import { parsePlan } from "./plan.mjs";
import { STATIC } from "./sync-static.mjs";

const LAB = fileURLToPath(new URL(".", import.meta.url));
// 운영처럼 https 라야 장면이 쓸 수 있는 브라우저 기능이 같다
const SITE = "https://lab.invalid/";
const BUILD_LIMIT = 5; // 초. 장면을 만드는 데 주는 시간
const SCORE_LIMIT = 60; // 초. 만든 장면을 재는 데 주는 시간
const CLOSE_LIMIT = 5; // 초
const NAME = /^[a-z0-9-]+$/;
const NUMBER = /^[1-9][0-9]*$/;

// 페이지가 읽을 수 있는 파일 전부. 여기에 회차의 scene.js 하나가 더해진다.
const FILES = {
  "three.module.js": join(STATIC, "vendor/three.module.js"),
  "three.core.js": join(STATIC, "vendor/three.core.js"),
  "load-scene.mjs": join(LAB, "load-scene.mjs"),
  "score.mjs": join(LAB, "score.mjs"),
  "slice.mjs": join(LAB, "slice.mjs"),
  "plan.mjs": join(LAB, "plan.mjs"),
};

export const LAUNCH = {
  args: [
    "--mute-audio",
    // WebRTC 는 CSP 도 라우트도 거치지 않고 UDP 를 내보낸다
    "--force-webrtc-ip-handling-policy=disable_non_proxied_udp",
  ],
};
export const launch = () => chromium.launch(LAUNCH);

// { status: "ok", score, stats } 또는 { status: "contract-failed", reason, stats }.
// 장면 탓이 아닌 실패(도면이 틀림, 채점 페이지가 안 열림)는 던진다.
// 멈춘 페이지가 안 닫히면 browser 를 끝내므로, 부르는 쪽은 다음 회차 전에 isConnected() 를 본다.
export async function gradeFile(browser, planPath, sceneJsPath) {
  const plan = JSON.parse(readFileSync(planPath, "utf8"));
  parsePlan(plan);
  const code = readFileSync(sceneJsPath, "utf8");
  const context = await browser.newContext();
  try {
    const bench = await openBench(context, code);
    return await gradeScene(bench, plan);
  } finally {
    await within(CLOSE_LIMIT, context.close()).catch(() => browser.close());
  }
}

// 채점 페이지를 열고, 그 안에서 장면을 만들고(build) 재는(score) 함수의 손잡이를 준다
async function openBench(context, code) {
  const pages = new Map([
    [SITE, ["text/html", "<!doctype html><title>lab</title>"]],
    [`${SITE}scene.js`, ["text/javascript", code]],
  ]);
  for (const [name, path] of Object.entries(FILES)) {
    pages.set(SITE + name, ["text/javascript", readFileSync(path, "utf8")]);
  }
  await context.route("**/*", (route) => {
    const [contentType, body] = pages.get(route.request().url()) ?? [];
    const answer = contentType
      ? route.fulfill({ contentType, body, headers: LAB_HEADERS })
      : route.abort();
    // 페이지를 닫는 동안 온 요청에는 답할 곳이 없다
    return answer.catch(() => {});
  });
  const page = await context.newPage();
  await page.goto(SITE);
  return page.evaluateHandle(async (site) => {
    const [THREE, { loadScene, failAs }, { scoreScene }, { parsePlan }] =
      await Promise.all(
        ["three.module.js", "load-scene.mjs", "score.mjs", "plan.mjs"].map(
          (name) => import(site + name),
        ),
      );
    let scene;
    // 장면이 던진 것은 이유로 바꿔 돌려준다. 그래야 페이지가 죽은 것과 구분된다.
    const attempt = async (work) => {
      try {
        return await work();
      } catch (error) {
        return { reason: error.message };
      }
    };
    return {
      build: () =>
        attempt(async () => {
          scene = await loadScene(THREE, `${site}scene.js`);
          return {};
        }),
      score: (plan) =>
        attempt(() => {
          try {
            const score = scoreScene(THREE, scene, parsePlan(plan));
            return { score, ...sizeOf(scene) };
          } catch (error) {
            return failAs("장면을 재다")(error);
          }
        }),
    };

    function sizeOf(scene) {
      let [meshes, triangles] = [0, 0];
      scene.traverse(({ isMesh, geometry, count: copies = 1 }) => {
        const corners = geometry?.index ?? geometry?.attributes?.position;
        if (!isMesh || !corners) return;
        meshes++;
        triangles += Math.floor(corners.count / 3) * copies;
      });
      return { meshes, triangles };
    }
  }, SITE);
}

async function gradeScene(bench, plan) {
  const from = performance.now();
  const built = await answerOf(
    BUILD_LIMIT,
    bench.evaluate((b) => b.build()),
  );
  const ms = Math.round(performance.now() - from);
  const failed = (reason) => ({
    status: "contract-failed",
    reason,
    stats: { meshes: null, triangles: null, ms },
  });
  if (built.reason) return failed(built.reason);
  const { reason, score, meshes, triangles } = await answerOf(
    SCORE_LIMIT,
    bench.evaluate((b, p) => b.score(p), plan),
  );
  if (reason) return failed(reason);
  return { status: "ok", score, stats: { meshes, triangles, ms } };
}

// 페이지의 답. 제때 안 오거나 페이지가 죽으면 그 이유를 답으로 친다.
function answerOf(limit, answer) {
  return within(limit, answer).catch((error) => ({
    reason:
      error instanceof LateError
        ? `${limit}초 안에 끝나지 않았다`
        : "장면을 돌리던 페이지가 죽거나 다른 주소로 떠났다",
  }));
}

class LateError extends Error {}

async function within(limit, work) {
  let timer;
  const late = new Promise((_, reject) => {
    timer = setTimeout(() => reject(new LateError()), limit * 1000);
  });
  try {
    return await Promise.race([work, late]);
  } finally {
    clearTimeout(timer);
  }
}

// runs/<plan>/<model>/<n>/ 를 언제나 같은 순서로
export function listRuns(runsDir) {
  const folders = (...at) =>
    readdirSync(join(runsDir, ...at), { withFileTypes: true })
      .filter((entry) => entry.isDirectory())
      .map(({ name }) => {
        const pattern = at.length < 2 ? NAME : NUMBER;
        if (!pattern.test(name)) {
          const path = [...at, name].join("/");
          throw new Error(`회차 폴더 이름이 틀렸다: ${path}`);
        }
        return name;
      });
  return folders()
    .sort()
    .flatMap((plan) =>
      folders(plan)
        .sort()
        .flatMap((model) =>
          folders(plan, model)
            .map(Number)
            .sort((p, q) => p - q)
            .map((n) => ({ plan, model, n })),
        ),
    );
}

export async function gradeAll({
  runsDir,
  plansDir,
  plan: only,
  launch: open = launch,
  grade = gradeFile,
}) {
  const runs = listRuns(runsDir).filter(({ plan }) => !only || plan === only);
  if (!runs.length) throw new Error("채점할 회차가 없다");
  const rows = [];
  let browser;
  try {
    for (const { plan, model, n } of runs) {
      const scenePath = join(runsDir, plan, model, String(n), "scene.js");
      let result;
      if (existsSync(scenePath)) {
        if (!browser?.isConnected()) browser = await open();
        const planPath = join(plansDir, `${plan}.json`);
        result = await grade(browser, planPath, scenePath);
      } else {
        result = {
          status: "run-failed",
          reason: runFailure(dirname(scenePath)),
        };
      }
      const { status, reason = null, score = null, stats = null } = result;
      rows.push({ plan, model, n, status, reason, score, stats });
    }
  } finally {
    await browser?.close();
  }
  return rows;
}

// 왜 scene.js 가 없는지는 호출기가 meta.json 에 적는다
function runFailure(runDir) {
  const meta = join(runDir, "meta.json");
  const { reason } = existsSync(meta)
    ? JSON.parse(readFileSync(meta, "utf8"))
    : {};
  return reason ?? "답에서 scene.js 를 얻지 못했다";
}

// 도면 하나만 다시 채점했을 때: 그 도면의 줄만 갈아 끼운다
export function mergeRows(before, rows, plan) {
  const all = [...before.filter((row) => row.plan !== plan), ...rows];
  return all.sort((p, q) => (p.plan < q.plan ? -1 : p.plan > q.plan ? 1 : 0));
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const { values } = parseArgs({ options: { plan: { type: "string" } } });
  const file = join(LAB, "results.json");
  let rows = await gradeAll({
    runsDir: join(LAB, "runs"),
    plansDir: join(LAB, "plans"),
    plan: values.plan,
  });
  for (const { plan, model, n, status, reason } of rows) {
    console.log(`${plan}/${model}/${n}`, status, reason ?? "");
  }
  if (values.plan && existsSync(file)) {
    const before = JSON.parse(readFileSync(file, "utf8"));
    rows = mergeRows(before, rows, values.plan);
  }
  writeFileSync(file, `${JSON.stringify(rows, null, 2)}\n`);
}
