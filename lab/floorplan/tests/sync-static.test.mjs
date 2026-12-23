import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { staticFiles } from "../sync-static.mjs";

const STATIC = fileURLToPath(
  new URL("../../../public/lab-static/floorplan/", import.meta.url),
);
const LAB = fileURLToPath(new URL("..", import.meta.url));
const THREE_BUILD = dirname(createRequire(import.meta.url).resolve("three"));

// 뷰어가 상대 경로로 부르는 파일과 그 원본
const ORIGINALS = {
  "slice.mjs": join(LAB, "slice.mjs"),
  "plan.mjs": join(LAB, "plan.mjs"),
  "load-scene.mjs": join(LAB, "load-scene.mjs"),
  "vendor/three.module.js": join(THREE_BUILD, "three.module.js"),
  "vendor/three.core.js": join(THREE_BUILD, "three.core.js"),
  "vendor/LICENSE": join(THREE_BUILD, "../LICENSE"),
};
for (const [path, original] of Object.entries(ORIGINALS)) {
  test(`${path} 는 원본과 글자까지 같다`, () => {
    assert.ok(readFileSync(join(STATIC, path)).equals(readFileSync(original)));
  });
}

test("plans/practice.mjs 는 원본 도면을 그대로 내보낸다", async () => {
  const { default: plan } = await import(join(STATIC, "plans/practice.mjs"));
  const original = readFileSync(join(LAB, "plans/practice.json"), "utf8");
  assert.deepEqual(plan, JSON.parse(original));
});

test("공개 폴더의 파일은 sync-static 이 지금 만드는 것과 같다", () => {
  const files = staticFiles();
  assert.ok(files.some(({ path }) => path === "runs/practice/truth/1/scene.js"));
  for (const { path, body } of files) {
    assert.ok(
      readFileSync(join(STATIC, path)).equals(Buffer.from(body)),
      `${path} 가 낡았다. yarn node lab/floorplan/sync-static.mjs 를 돌린다`,
    );
  }
});
