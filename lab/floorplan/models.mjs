// 시험하는 모델과, 모델을 부르는 CLI 마다 다른 것: 인자와 출력을 읽는 자리.
// 모델이 그림을 여는 것 말고는 못 하게 하는 인자를 CLI 마다 붙인다.
// args 에 주는 prompt·png·answerFile 은 그대로 인자 하나가 된다.
import { existsSync, readFileSync } from "node:fs";

export const MODELS = {
  "opus-5-6": { cli: "claude", id: "claude-opus-5-6" },
  "opus-5-5": { cli: "claude", id: "claude-opus-5-5" },
  "gpt-6-3-astra": { cli: "codex", id: "gpt-6.3-astra" },
  "gemini-4-neon": { cli: "agy", id: "gemini-4-neon-high" },
};

const CODEX_OFF = [
  "shell_tool",
  "unified_exec",
  "code_mode_host",
  "apps",
  "plugins",
  "image_generation",
  "browser_use",
  "computer_use",
];
const AGY_SETTINGS = JSON.stringify({
  permissions: {
    deny: [
      "command(*)",
      "write_file(*)",
      "read_url(*)",
      "execute_url(*)",
      "mcp(*)",
    ],
  },
});
// codex 의 item 가운데 도구가 아닌 것
const CODEX_TALK = ["agent_message", "reasoning", "error"];

// read(stdout, answerFile) → { answer, usage, tools, error? }
// tools 는 모델이 부른 도구 이름을 부른 순서대로 담는다.
export const CLIS = {
  claude: {
    args: ({ id, prompt }) => [
      ...["-p", prompt, "--model", id, "--effort", "high"],
      ...["--tools", "Read", "--allowedTools", "Read", "--safe-mode"],
      ...["--strict-mcp-config", "--no-session-persistence"],
      ...["--output-format", "stream-json", "--verbose"],
    ],
    read(stdout) {
      const events = jsonLines(stdout);
      const last = events.findLast(({ type }) => type === "result");
      return {
        answer: textOf(last?.result),
        usage: last?.usage ?? null,
        tools: events
          .filter(({ type }) => type === "assistant")
          .flatMap(({ message }) => message?.content ?? [])
          .filter(({ type }) => type === "tool_use")
          .map(({ name }) => name),
        error: last?.is_error ? cliError(last.subtype) : undefined,
      };
    },
  },
  codex: {
    // -i 는 뒤의 값을 모두 그림으로 읽으므로 지시문이 앞에 온다
    args: ({ id, prompt, png, answerFile }) => [
      ...["exec", "-s", "read-only", "--skip-git-repo-check", "--ephemeral"],
      ...["--ignore-user-config", "--ignore-rules", "--no-subagents", "--json"],
      ...CODEX_OFF.flatMap((feature) => ["--disable", feature]),
      ...["-m", id, "-c", "model_reasoning_effort=high"],
      ...["-o", answerFile, prompt, "-i", png],
    ],
    read(stdout, answerFile) {
      const events = jsonLines(stdout);
      const last = events.findLast(({ type }) => type === "turn.completed");
      return {
        answer: existsSync(answerFile) ? readFileSync(answerFile, "utf8") : "",
        usage: last?.usage ?? null,
        tools: events
          .filter(({ type }) => type === "item.completed")
          .map(({ item }) => item?.type)
          .filter((type) => !CODEX_TALK.includes(type)),
      };
    },
  },
  agy: {
    args: ({ id, prompt, png }) => [
      ...["-p", prompt, "--add-dir", png, "--disable-slash-commands"],
      ...["--settings", AGY_SETTINGS],
      ...["--output-format", "stream-json", "--print-timeout", "20m"],
      ...["--model", id],
    ],
    read(stdout) {
      const events = jsonLines(stdout);
      const result = events.findLast(({ event }) => event === "result")?.result;
      return {
        answer: textOf(result?.response),
        usage: result?.usage ?? null,
        // 거절된 호출(ERROR)도 부른 것이다
        tools: events
          .map(({ step_update }) => step_update)
          .filter(
            (step) =>
              step?.step_type === "tool" &&
              ["DONE", "ERROR"].includes(step.state),
          )
          .map(({ tool_name }) => tool_name),
        error:
          result && result.status !== "SUCCESS"
            ? cliError(result.status)
            : undefined,
      };
    },
  },
};

const cliError = (detail) => `CLI 가 오류로 답했다: ${detail}`;
const textOf = (value) => (typeof value === "string" ? value : "");

// JSON 이 아닌 줄(경고, 잘린 줄)은 넘긴다
function jsonLines(text) {
  return text.split("\n").flatMap((line) => {
    try {
      return [JSON.parse(line) ?? {}];
    } catch {
      return [];
    }
  });
}
