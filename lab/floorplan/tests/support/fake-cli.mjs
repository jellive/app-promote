// claude·codex·agy 를 대신하는 시험용 CLI. 첫 인자는 할 일을 적은 JSON 파일이고,
// 나머지는 호출기가 붙인 인자다. 받은 것은 spec.log 에 한 줄씩 남긴다.
import { spawn } from "node:child_process";
import {
  appendFileSync,
  existsSync,
  readFileSync,
  readdirSync,
  writeFileSync,
} from "node:fs";
import { setTimeout as sleep } from "node:timers/promises";

const [specPath, ...args] = process.argv.slice(2);
const spec = JSON.parse(readFileSync(specPath, "utf8"));
if (args[0] === "--version") {
  console.log("fake 1.2.3\nsecond line");
  process.exit(0);
}

const after = (flag) => args[args.indexOf(flag) + 1];
const model = args.includes("--model") ? after("--model") : after("-m");
const log = (entry) =>
  appendFileSync(spec.log, `${JSON.stringify({ model, ...entry })}\n`);
const calls = () =>
  existsSync(spec.log)
    ? readFileSync(spec.log, "utf8")
        .split("\n")
        // 마지막 조각은 다른 가짜가 쓰는 중일 수 있다
        .slice(0, -1)
        .map(JSON.parse)
        .filter((e) => e.event === "start" && e.model === model).length
    : 0;

const steps = spec.models[model] ?? [{}];
const step = steps[Math.min(calls(), steps.length - 1)];
log({
  event: "start",
  args,
  cwd: process.cwd(),
  files: readdirSync(process.cwd()),
  env: process.env,
  stdin: readFileSync(0, "utf8"),
});

// 시험이 실패해 남아도 스스로 끝난다
setTimeout(() => process.exit(1), 60_000).unref();

// SIGTERM 을 무시하는 손자
if (step.child) {
  const child = spawn(
    process.execPath,
    [
      "-e",
      `process.on("SIGTERM", () => {}); require("fs").writeFileSync(process.argv[1], String(process.pid)); setTimeout(() => {}, 60000)`,
      step.child,
    ],
    { stdio: "inherit" },
  );
  child.unref();
  while (!existsSync(step.child)) await sleep(10);
}
if (step.hang) {
  process.on("SIGTERM", () => {});
  setInterval(() => {}, 1000);
  await new Promise(() => {});
}
if (step.waitFor) {
  for (let i = 0; !existsSync(step.waitFor); i++) {
    if (i > 500) process.exit(9);
    await sleep(10);
  }
}
if (step.touch) writeFileSync(step.touch, "");
if (step.sleep) await sleep(step.sleep);

const answer =
  step.answer ?? "```js\nexport function createScene(THREE) {}\n```\n";
const usage = step.usage ?? { input_tokens: 10, output_tokens: 20 };
// 실제 CLI 처럼 JSON 이 아닌 줄을 섞는다
const print = (...events) => {
  for (const event of events) {
    process.stdout.write(`${JSON.stringify(event)}\n`);
  }
};
const tools = step.tools ?? [];

if (args[0] === "exec") {
  writeFileSync(after("-o"), answer);
  process.stdout.write("Reading additional input from stdin.\n");
  const item = (event, type) => ({ type: event, item: { type } });
  print(
    { type: "thread.started" },
    item("item.completed", "error"),
    item("item.completed", "reasoning"),
    ...tools.flatMap((type) => [
      item("item.started", type),
      item("item.completed", type),
    ]),
    item("item.completed", "agent_message"),
    { type: "turn.completed", usage },
  );
} else if (args.includes("--verbose")) {
  const content = (role, ...parts) => ({
    type: role,
    message: { role, content: parts },
  });
  print(
    { type: "system", subtype: "init", tools: ["Read"] },
    ...tools.flatMap((name) => [
      content("assistant", { type: "tool_use", name }),
      content("user", { type: "tool_result", content: [] }),
    ]),
    content("assistant", { type: "text", text: "..." }),
    {
      type: "result",
      subtype: step.isError ? "error_during_execution" : "success",
      is_error: Boolean(step.isError),
      result: answer,
      usage,
    },
  );
} else {
  process.stdout.write("warning: not json\n");
  const update = (state, step_type, tool_name) => ({
    event: "step_update",
    step_update: { state, step_type, tool_name },
  });
  print(
    { event: "init", init: { tools: ["run_command"] } },
    update("DONE", "user_input"),
    // 마지막 도구는 거절된 것으로 친다
    ...tools.flatMap((name, i) => [
      update("ACTIVE", "tool", name),
      update(i === tools.length - 1 ? "ERROR" : "DONE", "tool", name),
    ]),
    update("DONE", "agent_response"),
    {
      event: "result",
      result: {
        status: step.isError ? "ERROR" : "SUCCESS",
        response: answer,
        usage,
      },
    },
  );
}
process.stderr.write("fake stderr\n");
log({ event: "end" });
process.exitCode = step.exit ?? 0;
