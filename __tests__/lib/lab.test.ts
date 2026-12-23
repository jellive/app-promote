import {
  defaultRun,
  otherDifferences,
  summarize,
  verdict,
  type LabData,
  type LabRun,
  type LabScore,
} from "@/lib/lab";
import { fixture } from "./lab-fixture";

const withHits = (newer: number, older: number): LabData => {
  const data = fixture();
  for (const run of data.runs) {
    const hit = { "opus-5-6": newer, "opus-5-5": older }[run.model];
    if (hit === undefined) continue;
    run.status = "ok";
    run.reason = null;
    run.score = {
      walls: { hit, extra: 0, gap: 0 },
      openings: { ok: 5, total: 5, falseHoles: 0 },
      furniture: { ok: 5, total: 5 },
      walk: { reached: 3, total: 3 },
      hint: null,
    };
  }
  return data;
};

describe("summarize", () => {
  it("실패 회차를 벽 0 · 벗어남 0.5m 로 세고 문·창·가구·방은 분모에 남긴다", () => {
    const got = summarize(fixture(), "opus-5-5");

    // 벽: [0.81 ×3, 0.82 ×2, 0]
    expect(got.runs).toBe(6);
    expect(got.ok).toBe(5);
    expect(got.wallHitMin).toBe(0);
    expect(got.wallHitMax).toBeCloseTo(0.82);
    expect(got.wallHitMedian).toBeCloseTo(0.81);
    expect(got.wallGapMedian).toBeCloseTo(0.012);
    expect(got.openings).toEqual({ ok: 20, total: 30 });
    expect(got.furniture).toEqual({ ok: 15, total: 30 });
    expect(got.walk).toEqual({ reached: 10, total: 18 });
  });

  it("시간의 가운데 값에 실패 회차도 넣는다", () => {
    // [9000, 11000, 11000, 11000, 12000, 12000]
    expect(summarize(fixture(), "opus-5-5").msMedian).toBe(11000);
  });

  it("모두 실패하면 벗어남은 0.5m 다", () => {
    const data = fixture();
    for (const run of data.runs) Object.assign(run, { score: null });

    expect(summarize(data, "opus-5-6").wallGapMedian).toBe(0.5);
  });
});

describe("defaultRun", () => {
  it("벽이 덜 맞은 회차를 고른다", () => {
    expect(defaultRun(fixture(), "b", "opus-5-6")).toBe(1);
  });

  it("실패한 회차가 있으면 그것을 고른다", () => {
    expect(defaultRun(fixture(), "a", "opus-5-5")).toBe(2);
  });

  it("정답처럼 회차 기록이 없으면 1 이다", () => {
    expect(defaultRun(fixture(), "a", "truth")).toBe(1);
  });
});

describe("verdict", () => {
  it("차이가 0.01 미만이면 same 이고 두 숫자를 다 적는다", () => {
    const got = verdict(withHits(0.995, 0.99));

    expect(got.kind).toBe("same");
    expect(got.text).toContain(
      "Opus 5.6 과 Opus 5.5 는 벽을 맞힌 비율에 차이가 나지 않았어요",
    );
    expect(got.text).toContain("Opus 5.5 99.0%");
    expect(got.text).toContain("Opus 5.6 99.5%");
  });

  it("5.6 이 0.01 이상 높으면 newer", () => {
    const got = verdict(withHits(0.95, 0.94));

    expect(got.kind).toBe("newer");
    expect(got.text).toContain("Opus 5.5 94.0%");
    expect(got.text).toContain("1.0%p 높았어요");
  });

  it("5.6 이 낮으면 older 로, 낮았다고 쓴다", () => {
    const got = verdict(withHits(0.8, 0.9));

    expect(got.kind).toBe("older");
    expect(got.text).toContain("Opus 5.6 80.0%");
    expect(got.text).toContain("10.0%p 낮았어요");
  });
});

// 두 Opus 의 모든 회차가 만점으로 같은 데이터에서 시작해 한 곳만 바꾼다
const change = (
  model: string,
  edit: (score: LabScore, run: LabRun) => void,
  data = withHits(1, 1),
) => {
  for (const run of data.runs) {
    if (run.model === model && run.score) edit(run.score, run);
  }
  return data;
};

describe("otherDifferences", () => {
  it("모두 같으면 비어 있다", () => {
    expect(otherDifferences(withHits(1, 1))).toEqual([]);
  });

  it("가구만 다르면 가구만 적는다", () => {
    const data = change("opus-5-5", (score) => {
      score.furniture = { ok: 4, total: 5 };
    });

    expect(otherDifferences(data)).toEqual([
      "맞힌 가구 자리는 Opus 5.5 24/30, Opus 5.6 30/30",
    ]);
  });

  it("벽에서 이긴 쪽이 진 항목도 적는다", () => {
    const data = change(
      "opus-5-6",
      (score) => {
        score.openings = { ok: 4, total: 5, falseHoles: 0 };
        score.furniture = { ok: 4, total: 5 };
        score.walk = { reached: 2, total: 3 };
      },
      withHits(0.95, 0.9),
    );

    expect(verdict(data).kind).toBe("newer");
    expect(otherDifferences(data)).toEqual([
      "가장 낮은 회차의 벽 일치는 Opus 5.5 90.0%, Opus 5.6 95.0%",
      "맞힌 문·창은 Opus 5.5 30/30, Opus 5.6 24/30",
      "맞힌 가구 자리는 Opus 5.5 30/30, Opus 5.6 24/30",
      "걸어서 닿는 방은 Opus 5.5 18/18, Opus 5.6 12/18",
    ]);
  });

  it("가운데 값이 같아도 한 회차가 크게 틀리면 적는다", () => {
    const data = withHits(1, 1);
    const run = data.runs.find((one) => one.model === "opus-5-5")!;
    run.score!.walls = { ...run.score!.walls, hit: 0.7 };

    expect(verdict(data).kind).toBe("same");
    expect(otherDifferences(data)).toEqual([
      "가장 낮은 회차의 벽 일치는 Opus 5.5 70.0%, Opus 5.6 100.0%",
    ]);
  });

  it("벽의 가운데 값이 같아도 실패 횟수가 다르면 적는다", () => {
    const data = withHits(1, 1);
    const run = data.runs.find((one) => one.model === "opus-5-5")!;
    Object.assign(run, { status: "run-failed", score: null });

    expect(verdict(data).kind).toBe("same");
    expect(otherDifferences(data)[0]).toBe(
      "성공한 회차는 Opus 5.5 5/6, Opus 5.6 6/6",
    );
  });

  it("벗어난 거리만 다르면 그것을 적는다", () => {
    const data = change("opus-5-5", (score) => {
      score.walls = { ...score.walls, gap: 0.3 };
    });

    expect(otherDifferences(data)).toEqual([
      "벽이 벗어난 거리(가운데 값)는 Opus 5.5 30.0cm, Opus 5.6 0.0cm",
    ]);
  });

  it("화면에 찍히는 글자가 같으면 적지 않는다", () => {
    const data = change("opus-5-5", (score) => {
      score.walls = { ...score.walls, gap: 0.0001 };
    });

    expect(otherDifferences(data)).toEqual([]);
  });
});
