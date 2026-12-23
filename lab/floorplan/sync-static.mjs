// 뷰어가 부르는 파일을 public/lab-static/floorplan/ 에 만든다. 뷰어는 격리되어 있어 자기 폴더의 모듈만 부를 수 있다.
//   yarn node lab/floorplan/sync-static.mjs
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { parsePlan } from "./plan.mjs";
import { truthScene } from "./truth-scene.mjs";

const LAB = fileURLToPath(new URL(".", import.meta.url));
export const STATIC = fileURLToPath(
  new URL("../../public/lab-static/floorplan/", import.meta.url),
);

// [{ path, body }]: path 는 STATIC 에서 잰 자리
export function staticFiles() {
  const three = dirname(createRequire(import.meta.url).resolve("three"));
  const copy = (path, from) => ({ path, body: readFileSync(from) });
  const plans = readdirSync(join(LAB, "plans"))
    .filter((name) => name.endsWith(".json"))
    .map((name) => {
      const json = readFileSync(join(LAB, "plans", name), "utf8");
      return { json, plan: parsePlan(JSON.parse(json)) };
    });
  return [
    copy("vendor/three.module.js", join(three, "three.module.js")),
    copy("vendor/three.core.js", join(three, "three.core.js")),
    copy("vendor/LICENSE", join(three, "../LICENSE")),
    ...["plan.mjs", "slice.mjs", "load-scene.mjs"].map((name) =>
      copy(name, join(LAB, name)),
    ),
    ...plans.flatMap(({ json, plan }) => [
      {
        path: `plans/${plan.id}.mjs`,
        body: `export default ${json.trim()};\n`,
      },
      { path: `runs/${plan.id}/truth/1/scene.js`, body: truthScene(plan) },
    ]),
  ];
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  for (const { path, body } of staticFiles()) {
    mkdirSync(dirname(join(STATIC, path)), { recursive: true });
    writeFileSync(join(STATIC, path), body);
    console.log(path);
  }
}
