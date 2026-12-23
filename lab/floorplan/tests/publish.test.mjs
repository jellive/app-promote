import assert from "node:assert/strict";
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { homedir, tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { publish } from "../publish.mjs";

const LAB = fileURLToPath(new URL("..", import.meta.url));
const PUBLIC_RUNS = fileURLToPath(
  new URL("../../../public/lab-static/floorplan/runs/", import.meta.url),
);

const SCORE = {
  walls: { hit: 0.5, extra: 0.1, gap: 0.02 },
  openings: { ok: 1, total: 5, falseHoles: 0, detail: [] },
  furniture: { ok: 2, total: 5 },
  walk: { reached: 1, total: 3 },
  hint: "shifted",
};
const row = (plan, model, status, extra = {}) => ({
  plan,
  model,
  n: 1,
  status,
  reason: status === "ok" ? null : "이유",
  score: status === "ok" ? SCORE : null,
  stats: null,
  ...extra,
});

// 연습 도면 둘의 회차를 가진 작업 폴더
function workspace(t, { answer = "답", rows, metas = {} } = {}) {
  const root = mkdtempSync(join(tmpdir(), "publish-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const at = {
    plansDir: join(LAB, "plans"),
    runsDir: join(root, "runs"),
    resultsFile: join(root, "results.json"),
    outDir: join(root, "public"),
    dataFile: join(root, "data/floorplan.json"),
    frozenCommit: "abc123",
  };
  rows ??= [
    row("practice-2", "opus-5-6", "ok"),
    row("practice-2", "gemini-4-neon", "run-failed"),
    row("practice-3", "opus-5-6", "contract-failed"),
  ];
  writeFileSync(at.resultsFile, JSON.stringify(rows));
  for (const { plan, model, n, status } of rows) {
    const dir = join(at.runsDir, plan, model, String(n));
    mkdirSync(dir, { recursive: true });
    writeFileSync(join(dir, "answer.txt"), answer);
    const meta = {
      model,
      cli: "claude",
      args: ["-p", "{{PROMPT}}", "--effort", "high"],
      startedAt: `2026-12-24T0${model.length % 9}:00:00.000Z`,
      ms: 1234,
      status: status === "run-failed" ? "run-failed" : "ok",
      ...metas[`${plan}/${model}/${n}`],
    };
    writeFileSync(join(dir, "meta.json"), JSON.stringify(meta));
    if (status !== "run-failed") {
      writeFileSync(join(dir, "scene.js"), `// ${plan}/${model}\n`);
    }
  }
  const shot = [];
  at.shoot = async (runs) => {
    shot.push(...runs);
    return new Set(runs);
  };
  return { at, shot };
}

test("고른 도면의 회차만 공개하고 실패한 회차도 남긴다", async (t) => {
  const { at, shot } = workspace(t);

  await publish({ ...at, plans: ["practice-2"] });

  const data = JSON.parse(readFileSync(at.dataFile, "utf8"));
  assert.equal(data.frozenCommit, "abc123");
  assert.deepEqual(
    data.plans.map(({ id, openings, furniture, rooms, top }) => ({
      id,
      openings,
      furniture,
      rooms,
      top,
    })),
    [{ id: "practice-2", openings: 12, furniture: 12, rooms: 7, top: true }],
  );
  assert.deepEqual(
    data.runs.map(({ model, status, ms, top }) => [model, status, ms, top]),
    [
      ["opus-5-6", "ok", 1234, true],
      ["gemini-4-neon", "run-failed", 1234, false],
    ],
  );
  assert.equal(data.runs[0].score.openings.detail, undefined);
  assert.deepEqual(
    data.models.map(({ id, reference, effort }) => [id, reference, effort]),
    [
      ["opus-5-6", false, "high"],
      ["gemini-4-neon", true, "high"],
    ],
  );
  assert.deepEqual(data.rules, {
    tolerance: 0.05,
    heights: [0.3, 1.2, 2.25],
    furnitureMinIou: 0.5,
  });
  assert.equal(data.ranAt, "2026-12-24T04:00:00.000Z");
  assert.equal(data.lastRanAt, "2026-12-24T08:00:00.000Z");
  assert.deepEqual(
    data.runs.map(({ rerun }) => rerun),
    [null, null],
  );
  assert.ok(!existsSync(join(at.outDir, "runs/practice-3")));
  assert.ok(existsSync(join(at.outDir, "plans/practice-2.png")));
  assert.deepEqual(shot, ["practice-2/truth/1", "practice-2/opus-5-6/1"]);
});

test("공개한 파일은 원본과 글자까지 같고, 다시 하면 낡은 회차가 없어진다", async (t) => {
  const { at } = workspace(t);
  const stale = join(at.outDir, "runs/practice-2/opus-5-6/9");
  mkdirSync(stale, { recursive: true });

  await publish({ ...at, plans: ["practice-2"] });

  for (const name of ["scene.js", "meta.json", "answer.txt"]) {
    const path = `practice-2/opus-5-6/1/${name}`;
    assert.ok(
      readFileSync(join(at.outDir, "runs", path)).equals(
        readFileSync(join(at.runsDir, path)),
      ),
    );
  }
  assert.ok(!existsSync(stale));
});

test("채점 결과가 없는 회차가 있으면 아무것도 쓰지 않는다", async (t) => {
  const { at } = workspace(t);
  mkdirSync(join(at.runsDir, "practice-2/opus-5-5/1"), { recursive: true });

  await assert.rejects(
    publish({ ...at, plans: ["practice-2"] }),
    /practice-2\/opus-5-5\/1/,
  );
  assert.ok(!existsSync(at.dataFile));
  assert.ok(!existsSync(at.outDir));
});

test("meta.json 의 rerun 을 데이터로 옮긴다", async (t) => {
  const { at } = workspace(t, {
    metas: { "practice-2/opus-5-6/1": { rerun: "사용 한도" } },
  });

  await publish({ ...at, plans: ["practice-2"] });

  const data = JSON.parse(readFileSync(at.dataFile, "utf8"));
  assert.deepEqual(
    data.runs.map(({ model, rerun }) => [model, rerun]),
    [
      ["opus-5-6", "사용 한도"],
      ["gemini-4-neon", null],
    ],
  );
});

const rejectsUntouched = async (at, plans, message) => {
  await assert.rejects(publish({ ...at, plans }), message);
  assert.ok(!existsSync(at.dataFile));
  assert.ok(!existsSync(at.outDir));
};

test("도면·모델마다 회차 번호가 다르면 아무것도 쓰지 않는다", async (t) => {
  const ok = (plan, model, n) => row(plan, model, "ok", { n });
  const uneven = [
    // 한 모델의 회차가 적다
    [ok("practice-2", "opus-5-6", 1), ok("practice-2", "opus-5-6", 2)].concat(
      ok("practice-2", "opus-5-5", 1),
    ),
    // 한 도면에 한 모델이 통째로 없다
    [
      ok("practice-2", "opus-5-6", 1),
      ok("practice-2", "opus-5-5", 1),
      ok("practice-3", "opus-5-6", 1),
    ],
    // 개수는 같고 번호가 다르다
    [ok("practice-2", "opus-5-6", 1), ok("practice-2", "opus-5-5", 2)],
  ];
  for (const rows of uneven) {
    const { at } = workspace(t, { rows });
    const plans = [...new Set(rows.map(({ plan }) => plan))];
    await rejectsUntouched(at, plans, /회차 번호/);
  }
});

test("회차 기록과 채점 결과의 run-failed 가 어긋나면 던진다", async (t) => {
  for (const [name, status] of [
    ["practice-2/opus-5-6/1", "run-failed"],
    ["practice-2/gemini-4-neon/1", "ok"],
  ]) {
    const { at } = workspace(t, { metas: { [name]: { status } } });
    await rejectsUntouched(at, ["practice-2"], /다시 채점/);
  }
});

test("채점이 contract-failed 인 회차의 기록은 ok 다", async (t) => {
  const { at } = workspace(t);

  await publish({ ...at, plans: ["practice-3"] });

  assert.ok(existsSync(at.dataFile));
});

test("결과가 없는 도면은 던진다", async (t) => {
  const { at } = workspace(t);

  await assert.rejects(publish({ ...at, plans: ["practice"] }), /practice/);
});

test("원본 답변에 홈 폴더 경로가 있으면 공개하지 않는다", async (t) => {
  const { at } = workspace(t, { answer: `${homedir()}/secret` });

  await assert.rejects(
    publish({ ...at, plans: ["practice-2"] }),
    /홈 폴더 경로/,
  );
  assert.ok(!existsSync(at.outDir));
});

test("공개된 scene.js 는 lab/floorplan/runs 의 것과 글자까지 같다", (t) => {
  const folders = (path) =>
    existsSync(path)
      ? readdirSync(path, { withFileTypes: true })
          .filter((entry) => entry.isDirectory())
          .map(({ name }) => name)
      : [];
  let count = 0;
  for (const plan of folders(PUBLIC_RUNS)) {
    for (const model of folders(join(PUBLIC_RUNS, plan))) {
      if (model === "truth") continue;
      for (const n of folders(join(PUBLIC_RUNS, plan, model))) {
        const path = join(plan, model, n, "scene.js");
        if (!existsSync(join(PUBLIC_RUNS, path))) continue;
        const original = readFileSync(join(LAB, "runs", path));
        assert.ok(
          readFileSync(join(PUBLIC_RUNS, path)).equals(original),
          path,
        );
        count++;
      }
    }
  }
  t.diagnostic(`공개된 회차의 scene.js ${count}개를 비교했다`);
});
