import {
  centimeters,
  labelOf,
  percent,
  seconds,
  summarize,
  type LabData,
  type LabRun,
  type LabStatus,
} from "@/lib/lab";

const STATUS: Record<LabStatus, string> = {
  ok: "성공",
  "run-failed": "코드를 못 얻음",
  "contract-failed": "코드 실행 실패",
};
const HINTS: Record<string, string> = {
  shifted: "집 전체가 밀려 있어요",
  "mirrored-x": "좌우가 뒤집혔어요",
  "mirrored-z": "위아래가 뒤집혔어요",
  "rotated-180": "반 바퀴 돌아가 있어요",
};

const CELL = "border-2 border-foreground px-2 py-2 text-left align-top md:px-3";
const HEAD = `${CELL} bg-muted font-bold`;
// 옆으로 밀어도 어느 줄인지 보이게 첫 칸을 붙여 둔다. 폰에서는 이 칸을 접어 두 모델이 한 화면에 들어오게 한다.
const STICKY = `${HEAD} sticky left-0 min-w-28 whitespace-normal md:whitespace-nowrap`;
const TABLE =
  "w-full border-collapse whitespace-nowrap font-mono text-xs md:text-sm";

function Scroll({ children }: { children: React.ReactNode }) {
  return (
    <div
      tabIndex={0}
      className="overflow-x-auto border-2 border-foreground bg-card"
    >
      {children}
    </div>
  );
}

function Summary({ data }: { data: LabData }) {
  const summaries = data.models.map((model) => summarize(data, model.id));
  const rows: [string, (s: (typeof summaries)[number]) => string][] = [
    ["성공한 회차", (s) => `${s.ok}/${s.runs}`],
    ["벽 일치 (가운데 값)", (s) => percent(s.wallHitMedian)],
    [
      "벽 일치 (가장 낮음~높음)",
      (s) => `${percent(s.wallHitMin)}~${percent(s.wallHitMax)}`,
    ],
    ["벽이 벗어난 거리 (가운데 값)", (s) => centimeters(s.wallGapMedian)],
    ["맞힌 문·창", (s) => `${s.openings.ok}/${s.openings.total}`],
    ["맞힌 가구 자리", (s) => `${s.furniture.ok}/${s.furniture.total}`],
    ["걸어서 닿는 방", (s) => `${s.walk.reached}/${s.walk.total}`],
    ["걸린 시간 (가운데 값)", (s) => seconds(s.msMedian)],
  ];
  return (
    <Scroll>
      <table
        aria-label="모델별 요약"
        className={TABLE}
      >
        <thead>
          <tr>
            <th scope="col" className={STICKY}>
              항목
            </th>
            {data.models.map((model) => (
              <th key={model.id} scope="col" className={HEAD}>
                {model.label}
                {model.reference && (
                  <span className="ml-2 border-2 border-foreground bg-secondary px-1 text-xs text-secondary-foreground">
                    참고
                  </span>
                )}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map(([name, value]) => (
            <tr key={name}>
              <th scope="row" className={STICKY}>
                {name}
              </th>
              {summaries.map((summary, i) => (
                <td key={data.models[i].id} className={CELL}>
                  {value(summary)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </Scroll>
  );
}

function Scores({ score }: { score: NonNullable<LabRun["score"]> }) {
  const { walls, openings, furniture, walk, hint } = score;
  return (
    <>
      <td className={CELL}>
        {percent(walls.hit)}
        {hint && <div className="text-xs">{HINTS[hint] ?? hint}</div>}
      </td>
      <td className={CELL}>{percent(walls.extra)}</td>
      <td className={CELL}>{centimeters(walls.gap)}</td>
      <td className={CELL}>
        {openings.ok}/{openings.total}
        {openings.falseHoles > 0 && (
          <div className="text-xs">잘못 뚫음 {openings.falseHoles}</div>
        )}
      </td>
      <td className={CELL}>
        {furniture.ok}/{furniture.total}
      </td>
      <td className={CELL}>
        {walk.reached}/{walk.total}
      </td>
    </>
  );
}

function AllRuns({ data }: { data: LabData }) {
  const planAt = (run: LabRun) =>
    data.plans.findIndex(({ id }) => id === run.plan);
  const modelAt = (run: LabRun) =>
    data.models.findIndex(({ id }) => id === run.model);
  const runs = [...data.runs].sort(
    (p, q) => planAt(p) - planAt(q) || modelAt(p) - modelAt(q) || p.n - q.n,
  );
  return (
    <Scroll>
      <table
        aria-label="모든 회차"
        className={TABLE}
      >
        <thead>
          <tr>
            {[
              "회차",
              "상태",
              "벽 일치",
              "없는 벽",
              "벗어남",
              "문·창",
              "가구",
              "방",
              "시간",
              "원본",
            ].map((name, i) => (
              <th key={name} scope="col" className={i ? HEAD : STICKY}>
                {name}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {runs.map((run) => {
            const files = `/lab-static/floorplan/runs/${run.plan}/${run.model}/${run.n}`;
            return (
              <tr key={files}>
                <th scope="row" className={STICKY}>
                  <div>{labelOf(data, run.model)}</div>
                  <div className="text-xs">
                    도면 {planAt(run) + 1} · {run.n}회
                  </div>
                </th>
                <td className={CELL}>
                  {STATUS[run.status]}
                  {run.rerun && <div className="text-xs">다시 부름</div>}
                </td>
                {run.score ? (
                  <Scores score={run.score} />
                ) : (
                  <td colSpan={6} className={`${CELL} whitespace-normal`}>
                    <div className="min-w-48 break-all">{run.reason}</div>
                  </td>
                )}
                <td className={CELL}>{seconds(run.ms)}</td>
                <td className={CELL}>
                  <a className="underline" href={`${files}/answer.txt`}>
                    답변
                  </a>
                  {" · "}
                  <a className="underline" href={`${files}/meta.json`}>
                    기록
                  </a>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </Scroll>
  );
}

export function ScoreTable({ data }: { data: LabData }) {
  return (
    <div className="space-y-6">
      <p className="text-sm text-muted-foreground">
        벽 일치는 정답 벽 중 {data.rules.tolerance * 100}cm 안에 모델의 벽이
        있는 비율이에요. 없는 벽은 모델이 세운 벽 중 정답에 없는 비율이에요.
        벗어남은 정답 벽에서 가장 가까운 모델 벽까지의 평균 거리예요. 자리마다
        50cm 에서 잘라요.
        실패한 회차는 벽 일치 0%, 벗어남 50cm 로 세요. 표는 옆으로 밀어서 더 볼
        수 있어요.
      </p>
      <Summary data={data} />
      <AllRuns data={data} />
    </div>
  );
}
