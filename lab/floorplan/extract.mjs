// 모델의 답에서 scene.js 로 쓸 코드 블록을 고른다. 고른 코드는 고치지 않는다.
const OPEN = /^\s*(`{3,})\s*([^\s`]*)[^`]*$/;
const CLOSE = /^\s*(`{3,})\s*$/;
// 앞의 묶음에서 못 찾을 때만 뒤의 묶음을 본다
const LABELS = [["js", "javascript", "mjs"], [""]];

// { code } 또는 { error }
export function extractScene(answer) {
  const blocks = fencedBlocks(answer).filter(({ code }) =>
    code.includes("createScene"),
  );
  for (const labels of LABELS) {
    const found = blocks.findLast(({ label }) => labels.includes(label));
    if (found) return { code: found.code };
  }
  return { error: "답에 createScene 이 든 코드 블록이 없다" };
}

// 닫힌 블록만. 닫히지 않은 블록은 답이 잘린 것이다.
function fencedBlocks(text) {
  const blocks = [];
  let open;
  for (const line of text.split(/\r?\n/)) {
    if (!open) {
      const [, fence, label] = line.match(OPEN) ?? [];
      if (fence) open = { fence, label: label.toLowerCase(), lines: [] };
    } else if (line.match(CLOSE)?.[1].length >= open.fence.length) {
      blocks.push({ label: open.label, code: `${open.lines.join("\n")}\n` });
      open = undefined;
    } else {
      open.lines.push(line);
    }
  }
  return blocks;
}
