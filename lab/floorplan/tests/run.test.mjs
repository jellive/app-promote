// 호출기: 무엇을 어떤 자리에서 부르고, 무엇을 남기는가. 모델 CLI 는 가짜로 바꿔 끼운다.
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  realpathSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { homedir, tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { after, test } from "node:test";
import { setTimeout as sleep } from "node:timers/promises";
import { fileURLToPath, pathToFileURL } from "node:url";
import { gradeAll } from "../grade.mjs";
import { renderPrompt, runAll } from "../run.mjs";

const LAB = fileURLToPath(new URL("..", import.meta.url));
const REPO = join(LAB, "../..").replace(/\/$/, "");
const FAKE = join(LAB, "tests/support/fake-cli.mjs");
const PLAN = JSON.parse(readFileSync(join(LAB, "plans/practice.json"), "utf8"));

const root = realpathSync(mkdtempSync(join(tmpdir(), "lab-run-")));
after(() => rmSync(root, { recursive: true, force: true }));

function setup(name, models = {}) {
  const dir = join(root, name);
  mkdirSync(dir);
  const log = join(dir, "calls.jsonl");
  const specPath = join(dir, "spec.json");
  writeFileSync(specPath, JSON.stringify({ log, models }));
  const fake = [process.execPath, FAKE, specPath];
  const options = {
    plan: "practice",
    n: 1,
    plansDir: join(LAB, "plans"),
    runsDir: join(dir, "runs"),
    rawDir: join(dir, "raw"),
    bins: { claude: fake, codex: fake, agy: fake },
    say: () => {},
  };
  const events = () =>
    existsSync(log)
      ? readFileSync(log, "utf8").trim().split("\n").map(JSON.parse)
      : [];
  return {
    dir,
    options,
    events,
    starts: () => events().filter((e) => e.event === "start"),
    file: (model, n, name) =>
      readFileSync(
        join(options.runsDir, "practice", model, String(n), name),
        "utf8",
      ),
    meta: (model, n = 1) =>
      JSON.parse(
        readFileSync(
          join(options.runsDir, "practice", model, String(n), "meta.json"),
          "utf8",
        ),
      ),
    has: (model, n, name) =>
      existsSync(join(options.runsDir, "practice", model, String(n), name)),
  };
}

const alive = (pid) => {
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
};
async function assertGone(pidFile) {
  const pid = Number(readFileSync(pidFile, "utf8"));
  for (let i = 0; i < 100 && alive(pid); i++) await sleep(20);
  const survived = alive(pid);
  if (survived) process.kill(pid, "SIGKILL");
  assert.equal(survived, false, "손자 프로세스가 남았다");
}

const ALL = ["opus-5-6", "opus-5-5", "gpt-6-3-astra", "gemini-4-neon"];
const IDS = {
  "opus-5-6": "claude-opus-5-6",
  "opus-5-5": "claude-opus-5-5",
  "gpt-6-3-astra": "gpt-6.3-astra",
  "gemini-4-neon": "gemini-4-neon-high",
};

test("지시문의 가구 자리에는 이름만 들어가고 크기와 자리는 안 들어간다", () => {
  const prompt = renderPrompt("앞\n{{ITEMS}}\n뒤", PLAN);
  assert.equal(
    prompt,
    [
      "앞",
      "  - 침대 → `item_bed`",
      "  - 옷장 → `item_wardrobe`",
      "  - 식탁 → `item_table`",
      "  - 소파 → `item_sofa`",
      "  - 신발장 → `item_shoes`",
      "뒤",
    ].join("\n"),
  );
  assert.throws(() => renderPrompt("{{ITEMS}} {{SIZE}}", PLAN), /\{\{/);
});

test("세 CLI 에 같은 지시문을 정해 둔 인자로 주고, 답·코드·사용량을 남긴다", async () => {
  const t = setup("calls");
  await runAll({ ...t.options, models: ALL });
  const prompt = renderPrompt(
    readFileSync(join(LAB, "prompt.md"), "utf8"),
    PLAN,
  );
  const calls = Object.fromEntries(t.starts().map((c) => [c.model, c]));
  const png = (call) => join(call.cwd, "plan.png");

  for (const model of ["opus-5-6", "opus-5-5"]) {
    assert.deepEqual(calls[IDS[model]].args, [
      ...["-p", prompt, "--model", IDS[model], "--effort", "high"],
      ...["--tools", "Read", "--allowedTools", "Read", "--safe-mode"],
      ...["--strict-mcp-config", "--no-session-persistence"],
      ...["--output-format", "stream-json", "--verbose"],
    ]);
  }
  const codex = calls["gpt-6.3-astra"];
  const answerFile = codex.args[codex.args.indexOf("-o") + 1];
  assert.deepEqual(codex.args, [
    ...["exec", "-s", "read-only", "--skip-git-repo-check", "--ephemeral"],
    ...["--ignore-user-config", "--ignore-rules", "--no-subagents", "--json"],
    ...["--disable", "shell_tool", "--disable", "unified_exec"],
    ...["--disable", "code_mode_host", "--disable", "apps"],
    ...["--disable", "plugins", "--disable", "image_generation"],
    ...["--disable", "browser_use", "--disable", "computer_use"],
    ...["-m", "gpt-6.3-astra", "-c", "model_reasoning_effort=high"],
    ...["-o", answerFile, prompt, "-i", png(codex)],
  ]);
  assert.equal(dirname(answerFile), dirname(codex.cwd));
  const agy = calls["gemini-4-neon-high"];
  assert.deepEqual(agy.args, [
    ...["-p", prompt, "--add-dir", png(agy), "--disable-slash-commands"],
    ...[
      "--settings",
      '{"permissions":{"deny":["command(*)","write_file(*)","read_url(*)","execute_url(*)","mcp(*)"]}}',
    ],
    ...["--output-format", "stream-json", "--print-timeout", "20m"],
    ...["--model", "gemini-4-neon-high"],
  ]);

  for (const model of ALL) {
    const meta = t.meta(model);
    assert.equal(meta.status, "ok", model);
    assert.equal(meta.reason, null);
    assert.equal(meta.exitCode, 0);
    assert.equal(meta.model, model);
    assert.equal(meta.cliVersion, "fake 1.2.3");
    assert.ok(meta.ms >= 0);
    assert.ok(!Number.isNaN(Date.parse(meta.startedAt)));
    assert.match(t.file(model, 1, "answer.txt"), /^```js\n/);
    assert.equal(
      t.file(model, 1, "scene.js"),
      "export function createScene(THREE) {}\n",
    );
  }
  const usage = { input_tokens: 10, output_tokens: 20 };
  assert.deepEqual(t.meta("opus-5-6").usage, usage);
  assert.deepEqual(t.meta("gpt-6-3-astra").usage, usage);
  assert.deepEqual(t.meta("gemini-4-neon").usage, usage);
  assert.deepEqual(t.meta("opus-5-6").tools, []);
  assert.deepEqual(t.meta("gemini-4-neon").args.slice(0, 4), [
    "-p",
    "{{PROMPT}}",
    "--add-dir",
    "{{PNG}}",
  ]);
  assert.ok(t.meta("gpt-6-3-astra").args.includes("{{ANSWER}}"));
  assert.equal(t.meta("opus-5-6").cli, "claude");

  const raw = (model, ext) =>
    readFileSync(join(t.options.rawDir, "practice", model, `1.${ext}`), "utf8");
  assert.match(raw("opus-5-6", "out"), /"type":"system"/);
  assert.equal(raw("gemini-4-neon", "err"), "fake stderr\n");
});

test("모델이 실제로 부른 도구를 부른 순서대로, 겹치면 겹친 대로 적는다", async () => {
  const called = {
    "claude-opus-5-6": ["Read", "Bash", "Read"],
    "gpt-6.3-astra": ["command_execution", "web_search", "command_execution"],
    "gemini-4-neon-high": ["read_file", "read_file", "run_command"],
  };
  const t = setup(
    "tools",
    Object.fromEntries(
      Object.entries(called).map(([id, tools]) => [id, [{ tools }]]),
    ),
  );
  const models = ["opus-5-6", "gpt-6-3-astra", "gemini-4-neon"];
  await runAll({ ...t.options, models });
  for (const model of models) {
    assert.deepEqual(t.meta(model).tools, called[IDS[model]], model);
    assert.equal(t.meta(model).status, "ok", model);
  }
});

test("agy 가 SUCCESS 가 아니라고 하면 답이 있어도 run-failed 다", async () => {
  const t = setup("agy-error", {
    "gemini-4-neon-high": [{ isError: true }],
  });
  await runAll({ ...t.options, models: ["gemini-4-neon"] });
  const { status, reason } = t.meta("gemini-4-neon");
  assert.deepEqual(
    [status, reason],
    ["run-failed", "CLI 가 오류로 답했다: ERROR"],
  );
  assert.equal(t.has("gemini-4-neon", 1, "scene.js"), false);
});

test("회차마다 plan.png 하나만 든 새 폴더에서 stdin 을 닫고 부르고, 끝나면 지운다", async () => {
  const t = setup("folder");
  await runAll({ ...t.options, models: ["gpt-6-3-astra"], n: 2 });
  const calls = t.starts();
  assert.equal(calls.length, 2);
  assert.notEqual(calls[0].cwd, calls[1].cwd);
  for (const { cwd, files, stdin } of calls) {
    assert.deepEqual(files, ["plan.png"]);
    assert.equal(stdin, "");
    assert.doesNotMatch(cwd, /practice|app-promote/);
    assert.equal(existsSync(dirname(cwd)), false);
  }
});

test("레포 경로와 부른 쪽 세션의 흔적은 환경 변수로 넘기지 않는다", async () => {
  const t = setup("env");
  const tools = "/opt/tools/bin";
  await runAll({
    ...t.options,
    models: ["opus-5-6"],
    env: {
      PATH: [`${REPO}/node_modules/.bin`, "/tmp/xfs-1", tools].join(":"),
      BERRY_BIN_FOLDER: "/tmp/xfs-1",
      NODE_OPTIONS: "--no-warnings",
      INIT_CWD: "/somewhere",
      npm_config_user_agent: "yarn",
      SOME_ROOT: `${REPO}/lab`,
      OLDPWD: "/somewhere",
      PWD: "/somewhere",
      CLAUDECODE: "1",
      CLAUDE_EFFORT: "low",
      CLAUDE_CODE_SESSION_ID: "parent",
      CLAUDE_CODE_OAUTH_TOKEN: "kept",
      CLAUDE_CONFIG_DIR: "/config",
    },
  });
  const [{ env, cwd }] = t.starts();
  // macOS 가 자식에게 스스로 넣는 값
  delete env.__CF_USER_TEXT_ENCODING;
  assert.deepEqual(env, {
    PATH: tools,
    PWD: cwd,
    CLAUDE_CODE_OAUTH_TOKEN: "kept",
    CLAUDE_CONFIG_DIR: "/config",
  });
});

test("meta.json 에는 홈 경로도 임시 경로도 지시문도 들어가지 않는다", async () => {
  const leak = `${homedir()}/secret me@example.com`;
  const t = setup("meta", {
    "claude-opus-5-6": [{ isError: true, answer: leak }],
  });
  await runAll({ ...t.options, models: ALL });
  for (const model of ALL) {
    const text = t.file(model, 1, "meta.json");
    for (const hidden of [homedir(), tmpdir(), "@example", "평면도"]) {
      assert.ok(!text.includes(hidden), `${model}: ${hidden}`);
    }
  }
});

test("실패한 회차는 이유와 함께 run-failed 로 남고 다음 회차가 이어진다", async () => {
  const t = setup("failures", {
    "claude-opus-5-6": [
      { exit: 1 },
      { answer: "" },
      { answer: "코드는 없다" },
      { isError: true },
      {},
    ],
  });
  await runAll({ ...t.options, models: ["opus-5-6"], n: 5 });
  const got = [1, 2, 3, 4, 5].map((n) => {
    const { status, reason, exitCode } = t.meta("opus-5-6", n);
    return [status, reason, exitCode, t.has("opus-5-6", n, "scene.js")];
  });
  assert.deepEqual(got, [
    ["run-failed", "CLI 가 exit 1 로 끝났다", 1, false],
    ["run-failed", "답이 비었다", 0, false],
    ["run-failed", "답에 createScene 이 든 코드 블록이 없다", 0, false],
    ["run-failed", "CLI 가 오류로 답했다: error_during_execution", 0, false],
    ["ok", null, 0, true],
  ]);
  assert.equal(t.file("opus-5-6", 3, "answer.txt"), "코드는 없다");
});

test("CLI 가 없으면 그 회차에 그렇게 적는다", async () => {
  const t = setup("missing");
  await runAll({
    ...t.options,
    models: ["gemini-4-neon"],
    bins: { agy: [join(t.dir, "no-such-cli")] },
  });
  const { status, reason, exitCode, cliVersion } = t.meta("gemini-4-neon");
  assert.deepEqual(
    [status, reason, exitCode, cliVersion],
    ["run-failed", "CLI 를 실행하지 못했다: ENOENT", null, null],
  );
});

test("상한을 넘기면 SIGTERM 을 무시하는 CLI 와 손자까지 끝내고 다음 회차를 부른다", async () => {
  const pidFile = join(root, "timeout.pid");
  const t = setup("timeout", {
    "gemini-4-neon-high": [{ hang: true, child: pidFile }, {}],
  });
  await runAll({
    ...t.options,
    models: ["gemini-4-neon"],
    n: 2,
    timeoutMs: 2000,
  });
  await assertGone(pidFile);
  const { status, reason, exitCode, ms } = t.meta("gemini-4-neon", 1);
  assert.deepEqual([status, exitCode], ["run-failed", null]);
  assert.match(reason, /안에 끝나지 않았다$/);
  assert.ok(ms >= 2000 && ms < 10000, String(ms));
  assert.equal(t.meta("gemini-4-neon", 2).status, "ok");
});

test("CLI 가 끝나며 남긴 손자 프로세스도 끝낸다", async () => {
  const pidFile = join(root, "leftover.pid");
  const t = setup("leftover", {
    "gemini-4-neon-high": [{ child: pidFile }],
  });
  await runAll({ ...t.options, models: ["gemini-4-neon"] });
  await assertGone(pidFile);
  assert.equal(t.meta("gemini-4-neon").status, "ok");
});

test("호출기를 중간에 끊으면 부르던 CLI 와 손자, 임시 폴더가 남지 않는다", async () => {
  const pidFile = join(root, "interrupt.pid");
  const t = setup("interrupt", {
    "gemini-4-neon-high": [{ hang: true, child: pidFile }],
  });
  const script = `
    import { runAll } from ${JSON.stringify(pathToFileURL(join(LAB, "run.mjs")).href)};
    await runAll({ ...${JSON.stringify({ ...t.options, say: undefined })}, models: ["gemini-4-neon"] });
  `;
  const runner = spawn(
    process.execPath,
    ["--input-type=module", "-e", script],
    { stdio: "ignore" },
  );
  const exited = new Promise((done) => runner.on("exit", done));
  for (let i = 0; i < 500 && !existsSync(pidFile); i++) await sleep(20);
  const [{ cwd }] = t.starts();
  runner.kill("SIGINT");
  assert.equal(await exited, 130);
  await assertGone(pidFile);
  assert.equal(existsSync(dirname(cwd)), false);
  assert.equal(t.has("gemini-4-neon", 1, "meta.json"), false);
});

test("meta.json 이 있는 회차는 건너뛰고, 없는 회차는 처음부터 다시 한다", async () => {
  const t = setup("resume", {
    "claude-opus-5-6": [{ answer: "코드는 없다" }],
  });
  const run = join(t.options.runsDir, "practice/opus-5-6");
  mkdirSync(join(run, "1"), { recursive: true });
  writeFileSync(join(run, "1/meta.json"), '{"status":"ok"}');
  mkdirSync(join(run, "2"), { recursive: true });
  writeFileSync(join(run, "2/scene.js"), "끊기기 전의 코드");
  await runAll({ ...t.options, models: ["opus-5-6"], n: 2 });
  assert.equal(t.starts().length, 1);
  assert.equal(t.file("opus-5-6", 1, "meta.json"), '{"status":"ok"}');
  assert.equal(t.meta("opus-5-6", 2).status, "run-failed");
  assert.equal(t.has("opus-5-6", 2, "scene.js"), false);
});

test("회사가 다르면 나란히, 같은 회사는 차례로 부른다", async () => {
  const mark = join(root, "codex-started");
  const t = setup("order", {
    // 두 claude 모델은 codex 가 시작해야 끝난다
    "claude-opus-5-6": [{ waitFor: mark, sleep: 200 }],
    "gpt-6.3-astra": [{ touch: mark }],
  });
  await runAll({
    ...t.options,
    models: ["opus-5-6", "opus-5-5", "gpt-6-3-astra"],
  });
  assert.equal(t.meta("opus-5-6").status, "ok");
  const claude = t
    .events()
    .filter((e) => e.model.startsWith("claude"))
    .map((e) => `${e.event} ${e.model}`);
  assert.deepEqual(claude, [
    "start claude-opus-5-6",
    "end claude-opus-5-6",
    "start claude-opus-5-5",
    "end claude-opus-5-5",
  ]);
});

test("모르는 도면·모델이나 1 보다 작은 n 이면 아무것도 부르지 않고 이유를 말한다", async () => {
  const t = setup("wrong");
  for (const [change, why] of [
    [{ plan: "nope" }, /모르는 도면: nope/],
    [{ plan: "../plans/practice" }, /모르는 도면/],
    [{ models: ["opus-5-6", "truth"] }, /모르는 모델: truth/],
    [{ models: ["toString"] }, /모르는 모델: toString/],
    [{ models: [] }, /모델/],
    [{ n: 0 }, /n 은 1 이상/],
    [{ n: 1.5 }, /n 은 1 이상/],
    [{ n: NaN }, /n 은 1 이상/],
  ]) {
    await assert.rejects(
      runAll({ ...t.options, models: ["opus-5-6"], ...change }),
      why,
    );
  }
  assert.equal(t.events().length, 0);
  assert.equal(existsSync(t.options.runsDir), false);
});

test("채점 결과는 호출이 실패한 이유를 그대로 옮긴다", async () => {
  const t = setup("graded", { "claude-opus-5-6": [{ exit: 3 }] });
  await runAll({ ...t.options, models: ["opus-5-6"] });
  const [row] = await gradeAll({
    runsDir: t.options.runsDir,
    plansDir: t.options.plansDir,
  });
  assert.equal(row.status, "run-failed");
  assert.equal(row.reason, "CLI 가 exit 3 로 끝났다");
});
