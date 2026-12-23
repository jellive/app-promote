import assert from "node:assert/strict";
import { test } from "node:test";
import { extractScene } from "../extract.mjs";

const scene = (tag) =>
  `export function createScene(THREE) { return "${tag}"; }`;
const block = (code, label = "js") => `\`\`\`${label}\n${code}\n\`\`\``;

test("코드 블록의 안쪽만 그대로 꺼낸다", () => {
  const answer = `설명\n${block(scene("a"))}\n끝`;
  assert.deepEqual(extractScene(answer), { code: `${scene("a")}\n` });
});

test("createScene 이 든 블록 중 마지막 것을 고른다", () => {
  const answer = [
    block(scene("first")),
    block(scene("second"), "javascript"),
    block(scene("last"), "mjs"),
    block("console.log(1)"),
  ].join("\n\n");
  assert.equal(extractScene(answer).code, `${scene("last")}\n`);
});

test("이름표 있는 블록이 이름표 없는 블록보다 앞선다", () => {
  const answer = `${block(scene("labeled"))}\n${block(scene("bare"), "")}`;
  assert.equal(extractScene(answer).code, `${scene("labeled")}\n`);
});

test("자바스크립트 블록에 createScene 이 없으면 이름표 없는 블록을 쓴다", () => {
  const answer = [
    block("const a = 1;"),
    block(scene("bare"), ""),
    block(scene("other"), "ts"),
  ].join("\n");
  assert.equal(extractScene(answer).code, `${scene("bare")}\n`);
});

test("CRLF 로 온 답도 꺼낸다", () => {
  const answer = `앞\n${block(scene("a"))}\n`.replaceAll("\n", "\r\n");
  assert.equal(extractScene(answer).code, `${scene("a")}\n`);
});

test("import 와 export default 는 고치지 않는다", () => {
  const code = `import * as T from "three";\nexport default function createScene() {}`;
  assert.equal(extractScene(block(code)).code, `${code}\n`);
});

test("createScene 이 든 닫힌 블록이 없으면 이유를 돌려준다", () => {
  for (const answer of [
    "",
    scene("no fence"),
    block("const a = 1;"),
    block(scene("ts"), "ts"),
    `\`\`\`js\n${scene("cut off")}`,
  ]) {
    assert.deepEqual(extractScene(answer), {
      error: "답에 createScene 이 든 코드 블록이 없다",
    });
  }
});
