import type { LabData, LabRun } from "@/lib/lab";

const PLANS = ["a", "b", "c"];

const okRun = (
  plan: string,
  model: string,
  n: number,
  hit: number,
  ms: number,
): LabRun => ({
  plan,
  model,
  n,
  status: "ok",
  reason: null,
  ms,
  top: true,
  rerun: null,
  score: {
    walls: { hit, extra: 0.02, gap: 0.012 },
    openings: { ok: 4, total: 5, falseHoles: 1 },
    furniture: { ok: 3, total: 5 },
    walk: { reached: 2, total: 3 },
    hint: null,
  },
});

const failedRun = (
  plan: string,
  model: string,
  n: number,
  status: "run-failed" | "contract-failed",
  reason: string,
): LabRun => ({
  plan,
  model,
  n,
  status,
  reason,
  ms: 9000,
  top: false,
  rerun: null,
  score: null,
});

const model = (
  id: string,
  label: string,
  cli: string,
  reference: boolean,
) => ({
  id,
  label,
  vendor: reference ? "다른 회사" : "Anthropic",
  cli,
  effort: "high",
  reference,
});

// 도면 3 × 모델 4 × 2회. opus-5-5 는 a 도면에서, gemini 는 c 도면에서 한 번씩 실패한다.
export function fixture(): LabData {
  const models = [
    model("opus-5-6", "Opus 5.6", "claude", false),
    model("opus-5-5", "Opus 5.5", "claude", false),
    model("gpt-6-3-astra", "GPT-6.3 Astra", "codex", true),
    model("gemini-4-neon", "Gemini 4 Neon", "agy", true),
  ];
  const runs = PLANS.flatMap((plan) =>
    models.flatMap(({ id }, m) =>
      [1, 2].map((n) =>
        okRun(plan, id, n, 0.9 - m * 0.1 + n * 0.01, 1000 * (m * 10 + n)),
      ),
    ),
  );
  const replace = (next: LabRun) => {
    const i = runs.findIndex(
      (r) => r.plan === next.plan && r.model === next.model && r.n === next.n,
    );
    runs[i] = next;
  };
  replace(failedRun("a", "opus-5-5", 2, "contract-failed", "<b>no roof</b>"));
  replace(failedRun("c", "gemini-4-neon", 1, "run-failed", "답이 비었다"));
  return {
    frozenCommit: "0d43081b6bdc7179d7800f602e4973ec41f1f089",
    ranAt: "2026-12-23T16:00:00.000Z",
    lastRanAt: "2026-12-23T18:00:00.000Z",
    rules: { tolerance: 0.05, heights: [0.3, 1.2, 2.25], furnitureMinIou: 0.5 },
    plans: PLANS.map((id) => ({
      id,
      measured: true,
      width: 1600,
      height: 1200,
      openings: 5,
      furniture: 5,
      rooms: 3,
      top: true,
    })),
    models,
    runs,
  };
}
