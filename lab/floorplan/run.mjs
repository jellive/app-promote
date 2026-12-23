// 모델에게 도면 그림과 지시문을 주고 답과 scene.js 를 남긴다.
//   yarn node lab/floorplan/run.mjs --plan <id> --models a,b [--n 1]
//   →  runs/<plan>/<model>/<n>/{answer.txt, scene.js, meta.json}, raw/<plan>/<model>/<n>.{out,err}
//
// meta.json 이 있는 회차는 다시 돌리지 않는다. 다시 돌리려면 그 회차 폴더를 지운다.
import { execFile, spawn } from "node:child_process";
import {
  closeSync,
  copyFileSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  openSync,
  readFileSync,
  realpathSync,
  renameSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { constants, tmpdir } from "node:os";
import { delimiter, join, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs, promisify } from "node:util";
import { extractScene } from "./extract.mjs";
import { CLIS, MODELS } from "./models.mjs";
import { parsePlan } from "./plan.mjs";

const LAB = fileURLToPath(new URL(".", import.meta.url));
const REPO = fileURLToPath(new URL("../..", import.meta.url)).slice(0, -1);
const TIMEOUT_MS = 20 * 60 * 1000;
const BINS = { claude: ["claude"], codex: ["codex"], agy: ["agy"] };

export function renderPrompt(template, plan) {
  const items = plan.furniture
    .map(({ id, label }) => `  - ${label} → \`item_${id}\``)
    .join("\n");
  const prompt = template.replace("{{ITEMS}}", () => items);
  if (prompt.includes("{{")) throw new Error("지시문에 안 채운 {{ 가 남았다");
  return prompt;
}

// 지시문은 모델에게 레포를 알리지 않는데 환경 변수가 알리면 안 된다(yarn 이 레포 경로를 여럿 넣는다).
// 이 호출기를 띄운 에이전트 세션의 설정이 섞이면 모델의 effort 같은 조건이 달라진다.
function cleanEnv(env, cwd) {
  const drop =
    /^(NODE_OPTIONS|BERRY_BIN_FOLDER|PROJECT_CWD|INIT_CWD|OLDPWD|npm_.*|CLAUDECODE|CLAUDE_EFFORT|CLAUDE_PID|CLAUDE_CODE_(?!OAUTH_TOKEN$).*)$/;
  const inRepo = (value) => value === REPO || value.includes(REPO + sep);
  const path = (env.PATH ?? "")
    .split(delimiter)
    .filter((entry) => !inRepo(entry) && entry !== env.BERRY_BIN_FOLDER)
    .join(delimiter);
  const kept = Object.entries(env).filter(
    ([name, value]) => name !== "PATH" && !drop.test(name) && !inRepo(value),
  );
  return { ...Object.fromEntries(kept), PATH: path, PWD: cwd };
}

// 지금 부르는 중인 것. 호출기가 끊길 때 치운다.
const groups = new Set();
const folders = new Set();

// 자식이 띄운 것까지 한꺼번에 끝낸다. SIGTERM 은 무시할 수 있어 쓰지 않는다.
function killGroup(pid) {
  try {
    process.kill(-pid, "SIGKILL");
  } catch {
    // 남은 프로세스가 없다
  }
}

function cleanUpAndExit(signal) {
  groups.forEach(killGroup);
  for (const folder of folders) {
    rmSync(folder, { recursive: true, force: true });
  }
  process.exit(128 + constants.signals[signal]);
}

// { exitCode, signal, timedOut, spawnError }. 출력은 파일로 받으므로 손자가 붙들어도 기다리지 않는다.
function invoke([command, ...head], args, { cwd, env, out, err, timeoutMs }) {
  const fds = [openSync(out, "w"), openSync(err, "w")];
  return new Promise((done) => {
    const child = spawn(command, [...head, ...args], {
      cwd,
      env,
      stdio: ["ignore", ...fds],
      detached: true, // 자기 프로세스 그룹을 만든다
    });
    let timedOut = false;
    let timer;
    const finish = (result) => {
      clearTimeout(timer);
      if (child.pid) {
        killGroup(child.pid);
        groups.delete(child.pid);
      }
      fds.forEach(closeSync);
      done({ exitCode: null, signal: null, ...result, timedOut });
    };
    child.on("error", (error) => finish({ spawnError: error.code }));
    child.on("exit", (exitCode, signal) => finish({ exitCode, signal }));
    if (!child.pid) return;
    groups.add(child.pid);
    timer = setTimeout(() => {
      timedOut = true;
      killGroup(child.pid);
    }, timeoutMs);
  });
}

async function versionOf([command, ...head], env) {
  try {
    const run = promisify(execFile)(command, [...head, "--version"], {
      cwd: tmpdir(),
      env: cleanEnv(env, tmpdir()),
      timeout: 30_000,
    });
    run.child.stdin.end();
    const { stdout } = await run;
    return stdout.split("\n")[0].trim();
  } catch {
    return null;
  }
}

function failureOf({ timedOut, spawnError, signal, exitCode }, timeoutMs) {
  if (timedOut) return `${timeoutMs / 60_000}분 안에 끝나지 않았다`;
  if (spawnError) return `CLI 를 실행하지 못했다: ${spawnError}`;
  if (signal) return `CLI 가 ${signal} 로 죽었다`;
  if (exitCode !== 0) return `CLI 가 exit ${exitCode} 로 끝났다`;
}

// 회차 하나. meta.json 은 마지막에 쓴다. 그래야 있으면 끝난 회차다.
async function runOne({ model, runDir, rawBase, job }) {
  const { cli, id } = MODELS[model];
  // 도중에 끊긴 회차가 남긴 것
  rmSync(runDir, { recursive: true, force: true });
  mkdirSync(runDir, { recursive: true });
  const temp = realpathSync(mkdtempSync(join(tmpdir(), "run-")));
  folders.add(temp);
  try {
    // 모델의 작업 폴더에는 그림만 둔다
    const cwd = join(temp, "work");
    const png = join(cwd, "plan.png");
    const answerFile = join(temp, "answer.txt");
    mkdirSync(cwd);
    copyFileSync(job.png, png);
    const { args, read } = CLIS[cli];
    const [out, err] = [`${rawBase}.out`, `${rawBase}.err`];
    const startedAt = new Date().toISOString();
    const from = performance.now();
    const ran = await invoke(
      job.bins[cli],
      args({ id, prompt: job.prompt, png, answerFile }),
      {
        cwd,
        env: cleanEnv(job.env, cwd),
        out,
        err,
        timeoutMs: job.timeoutMs,
      },
    );
    const ms = Math.round(performance.now() - from);
    const { answer, usage, tools, error } = read(
      readFileSync(out, "utf8"),
      answerFile,
    );
    let reason =
      failureOf(ran, job.timeoutMs) ??
      error ??
      (answer.trim() ? undefined : "답이 비었다");
    writeFileSync(join(runDir, "answer.txt"), answer);
    if (!reason) {
      const scene = extractScene(answer);
      reason = scene.error;
      if (!reason) writeFileSync(join(runDir, "scene.js"), scene.code);
    }
    const meta = {
      model,
      cli,
      cliVersion: await job.versions[cli],
      args: args({
        id,
        prompt: "{{PROMPT}}",
        png: "{{PNG}}",
        answerFile: "{{ANSWER}}",
      }),
      startedAt,
      ms,
      exitCode: ran.exitCode,
      status: reason ? "run-failed" : "ok",
      reason: reason ?? null,
      usage,
      tools,
    };
    const file = join(runDir, "meta.json");
    writeFileSync(`${file}.tmp`, `${JSON.stringify(meta, null, 2)}\n`);
    renameSync(`${file}.tmp`, file);
    return meta;
  } finally {
    rmSync(temp, { recursive: true, force: true });
    folders.delete(temp);
  }
}

function readPlan(plansDir, id) {
  const [json, png] = ["json", "png"].map((ext) =>
    join(plansDir, `${id}.${ext}`),
  );
  if (!/^[a-z0-9-]+$/.test(id) || !existsSync(json) || !existsSync(png)) {
    throw new Error(`모르는 도면: ${id}`);
  }
  const plan = JSON.parse(readFileSync(json, "utf8"));
  parsePlan(plan);
  return { plan, png };
}

// 모델을 부르기 전에 걸러낼 것은 모두 여기서 던진다
export async function runAll({
  plan: planId,
  models,
  n,
  plansDir = join(LAB, "plans"),
  runsDir = join(LAB, "runs"),
  rawDir = join(LAB, "raw"),
  bins = BINS,
  env = process.env,
  timeoutMs = TIMEOUT_MS,
  say = console.log,
}) {
  const { plan, png } = readPlan(plansDir, planId);
  if (!models.length) throw new Error("모델을 하나 이상 골라야 한다");
  const unknown = models.find((model) => !Object.hasOwn(MODELS, model));
  if (unknown !== undefined) throw new Error(`모르는 모델: ${unknown}`);
  if (!Number.isInteger(n) || n < 1) throw new Error("n 은 1 이상의 정수다");
  const template = readFileSync(join(LAB, "prompt.md"), "utf8");
  const job = {
    png,
    prompt: renderPrompt(template, plan),
    bins,
    env,
    timeoutMs,
    versions: {},
  };

  const runCompany = async (cli) => {
    for (const model of models.filter((m) => MODELS[m].cli === cli)) {
      const rawFolder = join(rawDir, planId, model);
      for (let i = 1; i <= n; i++) {
        const name = `${planId}/${model}/${i}`;
        const runDir = join(runsDir, planId, model, String(i));
        if (existsSync(join(runDir, "meta.json"))) {
          say(`${name} 이미 있어 건너뛴다`);
          continue;
        }
        mkdirSync(rawFolder, { recursive: true });
        job.versions[cli] ??= versionOf(bins[cli], env);
        say(`${name} 부른다`);
        const rawBase = join(rawFolder, String(i));
        const meta = await runOne({ model, runDir, rawBase, job });
        say(`${name} ${meta.status} ${meta.reason ?? ""}`);
      }
    }
  };

  const signals = ["SIGINT", "SIGTERM", "SIGHUP"];
  signals.forEach((signal) => process.on(signal, cleanUpAndExit));
  try {
    const companies = new Set(models.map((model) => MODELS[model].cli));
    // 한 회사가 던져도 다른 회사의 호출은 끝까지 간다
    const results = await Promise.allSettled([...companies].map(runCompany));
    const failed = results.find(({ status }) => status === "rejected");
    if (failed) throw failed.reason;
  } finally {
    signals.forEach((signal) => process.off(signal, cleanUpAndExit));
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  try {
    const { values } = parseArgs({
      options: {
        plan: { type: "string" },
        models: { type: "string" },
        n: { type: "string", default: "1" },
      },
    });
    await runAll({
      plan: values.plan ?? "",
      models: values.models?.split(",") ?? [],
      n: Number(values.n),
    });
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
