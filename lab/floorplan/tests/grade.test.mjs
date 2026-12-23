// 브라우저 없이 볼 수 있는 부분: 어느 회차를 어떤 순서로 채점하고 무엇을 적는가.
// 장면을 실제로 돌리는 시험은 browser-tests/ 에 있다.
import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, test } from "node:test";
import { gradeAll, listRuns, mergeRows } from "../grade.mjs";

const root = mkdtempSync(join(tmpdir(), "lab-grade-"));
after(() => rmSync(root, { recursive: true }));

function runsDir(name, runs) {
  const dir = join(root, name);
  for (const [run, file] of runs) {
    mkdirSync(join(dir, run), { recursive: true });
    writeFileSync(join(dir, run, file), "");
  }
  return dir;
}

const stats = { meshes: 1, triangles: 12, ms: 3 };
const open = { isConnected: () => true, close: async () => {} };

test("회차는 도면·모델·번호 순서로 늘 같게 늘어선다", () => {
  const dir = runsDir("order", [
    ["b/opus/1", "scene.js"],
    ["a/opus/10", "scene.js"],
    ["a/opus/2", "scene.js"],
    ["a/gpt-6-3/1", "scene.js"],
  ]);
  writeFileSync(join(dir, ".DS_Store"), "");
  const names = listRuns(dir).map(({ plan, model, n }) => [plan, model, n]);
  assert.deepEqual(names, [
    ["a", "gpt-6-3", 1],
    ["a", "opus", 2],
    ["a", "opus", 10],
    ["b", "opus", 1],
  ]);
});

test("뷰어가 못 여는 이름의 회차 폴더는 넘어가지 않고 알린다", () => {
  for (const [name, run, wrong] of [
    ["bad-model", "a/Opus/1", /a\/Opus/],
    ["bad-number", "a/opus/01", /a\/opus\/01/],
  ]) {
    const dir = runsDir(name, [[run, "scene.js"]]);
    assert.throws(() => listRuns(dir), wrong);
  }
});

test("코드를 못 얻은 회차도 run-failed 로 남고 나머지는 계속 채점한다", async () => {
  const dir = runsDir("failed", [
    ["a/opus/1", "answer.txt"],
    ["a/opus/2", "scene.js"],
  ]);
  const rows = await gradeAll({
    runsDir: dir,
    plansDir: "/plans",
    launch: async () => open,
    grade: async () => ({ status: "ok", score: { walls: 1 }, stats }),
  });
  assert.deepEqual(rows, [
    {
      plan: "a",
      model: "opus",
      n: 1,
      status: "run-failed",
      reason: "답에서 scene.js 를 얻지 못했다",
      score: null,
      stats: null,
    },
    {
      plan: "a",
      model: "opus",
      n: 2,
      status: "ok",
      reason: null,
      score: { walls: 1 },
      stats,
    },
  ]);
});

test("회차마다 자기 도면으로 채점하고, 브라우저가 끝나 있으면 새로 띄운다", async () => {
  const dir = runsDir("relaunch", [
    ["a/opus/1", "scene.js"],
    ["a/opus/2", "scene.js"],
    ["b/opus/1", "scene.js"],
  ]);
  const calls = [];
  let launched = 0;
  const launch = async () => {
    const id = ++launched;
    let isOpen = true;
    return {
      id,
      isConnected: () => isOpen,
      close: async () => void (isOpen = false),
    };
  };
  await gradeAll({
    runsDir: dir,
    plansDir: "/plans",
    launch,
    grade: async (browser, planPath, scenePath) => {
      calls.push([browser.id, planPath, scenePath]);
      if (calls.length === 1) await browser.close();
      return { status: "ok", score: {}, stats };
    },
  });
  assert.deepEqual(calls, [
    [1, "/plans/a.json", join(dir, "a/opus/1/scene.js")],
    [2, "/plans/a.json", join(dir, "a/opus/2/scene.js")],
    [2, "/plans/b.json", join(dir, "b/opus/1/scene.js")],
  ]);
});

test("--plan 은 그 도면만 채점하고, 적을 때 다른 도면의 결과를 지우지 않는다", async () => {
  const dir = runsDir("one-plan", [
    ["a/opus/1", "scene.js"],
    ["b/opus/1", "scene.js"],
  ]);
  const options = {
    runsDir: dir,
    plansDir: "/plans",
    launch: async () => open,
    grade: async () => ({ status: "ok", score: { round: 2 }, stats }),
  };
  const rows = await gradeAll({ ...options, plan: "a" });
  assert.deepEqual(
    rows.map((r) => r.plan),
    ["a"],
  );
  const before = [
    { plan: "a", model: "gone", n: 1 },
    { plan: "b", model: "opus", n: 1, score: { round: 1 } },
  ];
  assert.deepEqual(mergeRows(before, rows, "a"), [rows[0], before[1]]);
  await assert.rejects(gradeAll({ ...options, plan: "c" }), /채점할 회차가 없다/);
});
