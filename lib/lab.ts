// 모델 시험실 데이터(data/lab/floorplan.json)의 모양과 요약. 브라우저에서도 불린다.

export type LabStatus = "ok" | "run-failed" | "contract-failed";

export type LabScore = {
  walls: { hit: number; extra: number; gap: number };
  openings: { ok: number; total: number; falseHoles: number };
  furniture: { ok: number; total: number };
  walk: { reached: number; total: number };
  hint: string | null;
};

export type LabRun = {
  plan: string;
  model: string;
  n: number;
  status: LabStatus;
  reason: string | null;
  score: LabScore | null;
  ms: number;
  top: boolean; // 위에서 본 그림이 있는가
};

export type LabPlan = {
  id: string;
  measured: boolean; // 도면에 전체 가로·세로만 적혀 있는가
  width: number; // 평면도 그림의 px
  height: number;
  openings: number;
  furniture: number;
  rooms: number;
  top: boolean; // 정답 장면의 위에서 본 그림이 있는가
};

export type LabModel = {
  id: string;
  label: string;
  vendor: string;
  cli: string;
  effort: string;
  reference: boolean;
};

export type LabData = {
  frozenCommit: string;
  ranAt: string;
  rules: { tolerance: number; heights: number[]; furnitureMinIou: number };
  plans: LabPlan[];
  models: LabModel[];
  runs: LabRun[];
};

export const TRUTH = "truth";
export const NEWER = "opus-5-6";
export const OLDER = "opus-5-5";

// 벽이 없는 자리의 어긋난 거리로 채점기가 치는 값(m)
const FAR = 0.5;
// 두 모델의 벽 비율 차이가 이보다 작으면 차이가 없다고 쓴다
const SAME = 0.01;

const median = (values: number[]) => {
  const sorted = [...values].sort((p, q) => p - q);
  const middle = sorted.length >> 1;
  return sorted.length % 2
    ? sorted[middle]
    : (sorted[middle - 1] + sorted[middle]) / 2;
};

const sum = (values: number[]) => values.reduce((a, b) => a + b, 0);

export const runsOf = (data: LabData, model: string) =>
  data.runs.filter((run) => run.model === model);

export function summarize(data: LabData, modelId: string) {
  const runs = runsOf(data, modelId);
  const hits = runs.map((run) => run.score?.walls.hit ?? 0);
  // 실패한 회차도 도면의 문·창·가구·방 수를 분모에 남긴다
  const plans = runs.map(
    (run) => data.plans.find((plan) => plan.id === run.plan)!,
  );
  const count = (of: (score: LabScore) => number) =>
    sum(runs.map((run) => (run.score ? of(run.score) : 0)));
  return {
    runs: runs.length,
    ok: runs.filter((run) => run.status === "ok").length,
    wallHitMedian: median(hits),
    wallHitMin: Math.min(...hits),
    wallHitMax: Math.max(...hits),
    wallGapMedian: median(runs.map((run) => run.score?.walls.gap ?? FAR)),
    msMedian: median(runs.map((run) => run.ms)),
    openings: {
      ok: count((score) => score.openings.ok),
      total: sum(plans.map((plan) => plan.openings)),
    },
    furniture: {
      ok: count((score) => score.furniture.ok),
      total: sum(plans.map((plan) => plan.furniture)),
    },
    walk: {
      reached: count((score) => score.walk.reached),
      total: sum(plans.map((plan) => plan.rooms)),
    },
  };
}

// 벽이 덜 맞은 회차를 먼저 보인다. 잘된 것만 골라 보여 준다는 의심을 피한다.
export function defaultRun(data: LabData, plan: string, model: string) {
  const [worst] = runsOf(data, model)
    .filter((run) => run.plan === plan)
    .sort(
      (p, q) =>
        (p.score?.walls.hit ?? 0) - (q.score?.walls.hit ?? 0) || p.n - q.n,
    );
  return worst?.n ?? 1;
}

// 올림하면 99.96% 가 100.0% 로 보인다
const tenths = (ratio: number) => Math.floor(ratio * 1000 + 1e-6);
export const percent = (ratio: number) => `${(tenths(ratio) / 10).toFixed(1)}%`;
export const centimeters = (meters: number) => `${(meters * 100).toFixed(1)}cm`;
export const seconds = (ms: number) => `${Math.round(ms / 1000)}초`;

export const labelOf = (data: LabData, id: string) =>
  data.models.find((model) => model.id === id)?.label ?? id;

export function verdict(data: LabData): {
  kind: "same" | "newer" | "older";
  text: string;
} {
  const [newer, older] = [NEWER, OLDER].map((id) => summarize(data, id));
  const [a, b] = [newer.wallHitMedian, older.wallHitMedian];
  const numbers = `벽이 ${data.rules.tolerance * 100}cm 안으로 맞은 비율(${newer.runs}회의 가운데 값)은 ${labelOf(data, OLDER)} ${percent(b)}, ${labelOf(data, NEWER)} ${percent(a)} 였어요.`;
  if (Math.abs(a - b) < SAME - 1e-9) {
    return {
      kind: "same",
      text: `이 문제로는 둘의 정확도 차이가 나지 않았어요. ${numbers}`,
    };
  }
  // 화면에 적은 두 숫자의 차이와 같게 센다
  const gap = (Math.abs(tenths(a) - tenths(b)) / 10).toFixed(1);
  const [kind, word] =
    a > b
      ? (["newer", "높았어요"] as const)
      : (["older", "낮았어요"] as const);
  return {
    kind,
    text: `${numbers} 이 문제에서는 ${labelOf(data, NEWER)} 이 ${gap}%p ${word}.`,
  };
}
