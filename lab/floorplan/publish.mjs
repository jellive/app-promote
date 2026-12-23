// 고른 도면의 회차를 사이트에 올릴 파일로 만든다.
//   yarn node lab/floorplan/publish.mjs --plans a,b,c
//   →  public/lab-static/floorplan/runs/<plan>/<model>/<n>/{scene.js, meta.json, answer.txt, top.png}
//      public/lab-static/floorplan/plans/<plan>.png, data/lab/floorplan.json
//
// 먼저 grade.mjs 로 채점하고 sync-static.mjs 로 정답 장면을 만들어 둔다.
import { execFileSync } from "node:child_process";
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { homedir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import { LAB_HEADERS } from "./headers.mjs";
import { MODELS } from "./models.mjs";
import { parsePlan } from "./plan.mjs";
import { STATIC } from "./sync-static.mjs";

const LAB = fileURLToPath(new URL(".", import.meta.url));
const REPO = fileURLToPath(new URL("../..", import.meta.url));
const FREEZE_TAG = "lab-floorplan-freeze";
const SITE = "https://lab.invalid/lab-static/floorplan/";
const SHOT_SIZE = { width: 1000, height: 760 };
const SHOT_LIMIT = 40_000; // ms
const TYPES = { html: "text/html", mjs: "text/javascript" };
const NAMES = {
  "opus-5-6": { label: "Opus 5.6", vendor: "Anthropic", reference: false },
  "opus-5-5": { label: "Opus 5.5", vendor: "Anthropic", reference: false },
  "gpt-6-3-astra": {
    label: "GPT-6.3 Astra",
    vendor: "OpenAI",
    reference: true,
  },
  "gemini-4-neon": {
    label: "Gemini 4 Neon",
    vendor: "Google",
    reference: true,
  },
};

const readJson = (file) => JSON.parse(readFileSync(file, "utf8"));

// 채점기의 기준값. 화면에 적는 숫자가 채점기와 어긋나지 않게 원본에서 읽는다.
function scoreRules() {
  const source = readFileSync(join(LAB, "score.mjs"), "utf8");
  const valueOf = (name) => {
    const found = source.match(new RegExp(`^const ${name} = (.+?);`, "m"));
    if (!found) throw new Error(`score.mjs 에서 ${name} 을 찾지 못했다`);
    return found[1];
  };
  return {
    tolerance: Number(valueOf("TOLERANCE")),
    heights: JSON.parse(valueOf("HEIGHTS")),
    furnitureMinIou: Number(valueOf("MIN_IOU")),
  };
}

// 모델마다 effort 를 주는 인자 모양이 다르다
const effortOf = (args) =>
  args.join(" ").match(/(?:--effort |effort=|-)(low|medium|high)(?=\s|$)/)?.[1];

const folders = (path) =>
  existsSync(path)
    ? readdirSync(path, { withFileTypes: true })
        .filter((entry) => entry.isDirectory())
        .map(({ name }) => name)
    : [];

// 도면 하나의 회차. 채점 결과와 회차 폴더가 한 쌍씩 맞아야 한다.
function runsOfPlan(plan, rows, runsDir) {
  const graded = rows.filter((row) => row.plan === plan);
  if (!graded.length) throw new Error(`채점 결과가 없는 도면: ${plan}`);
  const names = new Set(
    graded.map(({ model, n }) => `${plan}/${model}/${n}`),
  );
  for (const model of folders(join(runsDir, plan))) {
    for (const n of folders(join(runsDir, plan, model))) {
      const name = `${plan}/${model}/${n}`;
      if (!names.has(name)) throw new Error(`채점 결과가 없는 회차: ${name}`);
    }
  }
  return graded.map((row) => {
    const name = `${plan}/${row.model}/${row.n}`;
    const dir = join(runsDir, name);
    if (!NAMES[row.model]) throw new Error(`모르는 모델: ${name}`);
    if (!existsSync(join(dir, "meta.json"))) {
      throw new Error(`meta.json 이 없는 회차: ${name}`);
    }
    const files = ["scene.js", "meta.json", "answer.txt"].filter((file) =>
      existsSync(join(dir, file)),
    );
    // 원본 답변과 기록은 누구나 읽게 된다
    for (const file of files) {
      if (readFileSync(join(dir, file), "utf8").includes(homedir())) {
        throw new Error(`홈 폴더 경로가 들어 있다: ${name}/${file}`);
      }
    }
    const meta = readJson(join(dir, "meta.json"));
    if ((meta.status === "run-failed") !== (row.status === "run-failed")) {
      throw new Error(
        `회차 기록과 채점 결과가 다르다. 다시 채점해야 한다: ${name}`,
      );
    }
    return { name, dir, files, row, meta };
  });
}

// 모델마다 부른 횟수가 다르면 화면의 "모델당 N번" 과 비교가 틀어진다
function checkNumbers(plans, runs) {
  const models = [...new Set(runs.map(({ row }) => row.model))];
  const numbers = plans.flatMap((plan) =>
    models.map((model) => ({
      name: `${plan}/${model}`,
      ns: runs
        .filter(({ row }) => row.plan === plan && row.model === model)
        .map(({ row }) => row.n)
        .sort((p, q) => p - q)
        .join(","),
    })),
  );
  if (numbers.some(({ ns }) => ns !== numbers[0].ns)) {
    const list = numbers.map(({ name, ns }) => `${name}=[${ns}]`).join(" ");
    throw new Error(`도면·모델마다 회차 번호가 다르다: ${list}`);
  }
}

function planInfo(id, plansDir) {
  const plan = parsePlan(readJson(join(plansDir, `${id}.json`)));
  // PNG 의 IHDR 은 16번째 바이트부터 폭·높이다
  const png = readFileSync(join(plansDir, `${id}.png`));
  return {
    id,
    measured: Boolean(plan.measured),
    width: png.readUInt32BE(16),
    height: png.readUInt32BE(20),
    openings: plan.openings.length,
    furniture: plan.furniture.length,
    rooms: plan.rooms.length,
  };
}

function scoreOf(score) {
  if (!score) return null;
  const { walls, openings, furniture, walk, hint } = score;
  const { ok, total, falseHoles } = openings;
  return {
    walls,
    openings: { ok, total, falseHoles },
    furniture,
    walk,
    hint,
  };
}

// 뷰어로 열어 위에서 본 그림(정답 선 포함)을 찍는다. 찍은 회차의 이름을 돌려준다.
// 서버 없이 공개 폴더의 파일을 운영과 같은 격리 헤더로 주고, 그 밖의 주소는 끊는다.
export async function shootTops(names, outDir) {
  const { launch } = await import("./grade.mjs");
  const browser = await launch();
  const done = new Set();
  try {
    for (const name of names) {
      const context = await browser.newContext({ viewport: SHOT_SIZE });
      try {
        await context.route("**/*", (route) => {
          const { href, pathname } = new URL(route.request().url());
          const path = pathname.slice(new URL(SITE).pathname.length);
          const file = [outDir, STATIC]
            .map((root) => join(root, path))
            .find((candidate) => existsSync(candidate));
          if (!href.startsWith(SITE) || !file) return route.abort();
          return route.fulfill({
            body: readFileSync(file),
            contentType: TYPES[path.split(".").pop()] ?? "text/javascript",
            headers: LAB_HEADERS,
          });
        });
        const page = await context.newPage();
        page.setDefaultTimeout(SHOT_LIMIT);
        await page.goto(`${SITE}viewer.html?run=${name}`);
        await page.locator("body:not([data-state=loading])").waitFor();
        const state = await page.locator("body").getAttribute("data-state");
        if (state !== "ready") {
          console.warn(name, await page.locator("#reason").textContent());
          continue;
        }
        await page.locator("#top").click();
        await page.locator("#overlay").click();
        await page.locator("#bar").evaluate((bar) => (bar.hidden = true));
        await page.screenshot({
          path: join(outDir, "runs", name, "top.png"),
        });
        done.add(name);
      } catch (error) {
        console.warn(name, error.message.split("\n")[0]);
      } finally {
        await context.close();
      }
    }
  } finally {
    await browser.close();
  }
  return done;
}

export async function publish({
  plans,
  runsDir = join(LAB, "runs"),
  plansDir = join(LAB, "plans"),
  resultsFile = join(LAB, "results.json"),
  outDir = STATIC,
  dataFile = join(REPO, "data/lab/floorplan.json"),
  frozenCommit = execFileSync("git", ["rev-list", "-n1", FREEZE_TAG], {
    cwd: REPO,
    encoding: "utf8",
  }).trim(),
  shoot = (names) => shootTops(names, outDir),
}) {
  if (!plans?.length) throw new Error("--plans 로 도면을 골라야 한다");
  const rows = readJson(resultsFile);
  // 쓰기 전에 모두 읽어, 하나라도 어긋나면 아무것도 바꾸지 않는다
  const infos = plans.map((id) => planInfo(id, plansDir));
  const runs = plans.flatMap((plan) => runsOfPlan(plan, rows, runsDir));
  checkNumbers(plans, runs);

  mkdirSync(join(outDir, "plans"), { recursive: true });
  for (const id of plans) {
    copyFileSync(
      join(plansDir, `${id}.png`),
      join(outDir, "plans", `${id}.png`),
    );
    const planRuns = join(outDir, "runs", id);
    for (const model of folders(planRuns)) {
      if (model !== "truth") {
        rmSync(join(planRuns, model), { recursive: true });
      }
    }
    mkdirSync(join(planRuns, "truth/1"), { recursive: true });
  }
  for (const { name, dir, files } of runs) {
    mkdirSync(join(outDir, "runs", name), { recursive: true });
    for (const file of files) {
      copyFileSync(join(dir, file), join(outDir, "runs", name, file));
    }
  }

  // status 가 ok 가 아닌 회차의 코드는 돌리지 않는다
  const truthName = (id) => `${id}/truth/1`;
  const shot = await shoot([
    ...plans.map(truthName),
    ...runs.filter(({ row }) => row.status === "ok").map(({ name }) => name),
  ]);

  const models = Object.keys(MODELS).flatMap((id) => {
    const found = runs.find(({ row }) => row.model === id);
    if (!found) return [];
    const { cli, args } = found.meta;
    return [{ id, ...NAMES[id], cli, effort: effortOf(args) ?? "" }];
  });
  const startedAt = runs.map(({ meta }) => meta.startedAt).sort();
  const data = {
    frozenCommit,
    ranAt: startedAt[0],
    lastRanAt: startedAt.at(-1),
    rules: scoreRules(),
    plans: infos.map((info) => ({
      ...info,
      top: shot.has(truthName(info.id)),
    })),
    models,
    runs: runs.map(({ name, row, meta }) => ({
      plan: row.plan,
      model: row.model,
      n: row.n,
      status: row.status,
      reason: row.reason,
      score: scoreOf(row.score),
      ms: meta.ms,
      top: shot.has(name),
      rerun: meta.rerun ?? null,
    })),
  };
  mkdirSync(dirname(dataFile), { recursive: true });
  writeFileSync(dataFile, `${JSON.stringify(data, null, 2)}\n`);
  return data;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const { values } = parseArgs({ options: { plans: { type: "string" } } });
  const { runs, plans } = await publish({
    plans: values.plans?.split(",") ?? [],
  });
  const shot = runs.filter(({ top }) => top).length;
  console.log(
    `도면 ${plans.length} · 회차 ${runs.length} · 위에서 본 그림 ${shot}`,
  );
}
