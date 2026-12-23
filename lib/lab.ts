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
  rerun: string | null; // 다시 부른 회차면 그 이유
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
  ranAt: string; // 첫 회차와 마지막 회차를 부른 시각
  lastRanAt: string;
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
      text: `${labelOf(data, NEWER)} 과 ${labelOf(data, OLDER)} 는 벽을 맞힌 비율에 차이가 나지 않았어요. ${numbers}`,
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

type Summary = ReturnType<typeof summarize>;

// 벽 비율 말고 결과 칸에서 견주는 항목
const OTHERS: [string, (summary: Summary) => string][] = [
  ["성공한 회차는", (s) => `${s.ok}/${s.runs}`],
  ["가장 낮은 회차의 벽 일치는", (s) => percent(s.wallHitMin)],
  ["벽이 벗어난 거리(가운데 값)는", (s) => centimeters(s.wallGapMedian)],
  ["맞힌 문·창은", (s) => `${s.openings.ok}/${s.openings.total}`],
  ["맞힌 가구 자리는", (s) => `${s.furniture.ok}/${s.furniture.total}`],
  ["걸어서 닿는 방은", (s) => `${s.walk.reached}/${s.walk.total}`],
];

// 두 Opus 의 화면에 찍히는 값이 다른 항목만 문장 조각으로 돌려준다
export function otherDifferences(data: LabData) {
  const [newer, older] = [NEWER, OLDER].map((id) => summarize(data, id));
  return OTHERS.flatMap(([name, value]) => {
    const [a, b] = [value(older), value(newer)];
    return a === b
      ? []
      : [`${name} ${labelOf(data, OLDER)} ${a}, ${labelOf(data, NEWER)} ${b}`];
  });
}
