import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import * as THREE from "three";
import { parsePlan } from "../plan.mjs";
import { scoreScene } from "../score.mjs";
import { truthScene } from "../truth-scene.mjs";

const practice = parsePlan(
  JSON.parse(
    readFileSync(new URL("../plans/practice.json", import.meta.url), "utf8"),
  ),
);

test("정답 scene.js 는 홀로 불러도 만점짜리 방을 만든다", async () => {
  const code = truthScene(practice);
  // data: 주소에서는 상대 경로도 패키지 이름도 풀리지 않는다
  const { createScene } = await import(
    `data:text/javascript,${encodeURIComponent(code)}`
  );
  const scene = createScene(THREE);
  assert.ok(scene instanceof THREE.Scene);
  const score = scoreScene(THREE, scene, practice);
  assert.deepEqual(score.walls, { hit: 1, extra: 0, gap: 0 });
  assert.deepEqual(
    [score.openings.ok, score.openings.total, score.openings.falseHoles],
    [5, 5, 0],
  );
  assert.deepEqual(score.furniture, { ok: 5, total: 5 });
  assert.deepEqual(score.walk, { reached: 3, total: 3 });
});
