import { defaultRun, summarize, verdict, type LabData } from "@/lib/lab";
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
    expect(got.text).toContain("둘의 정확도 차이가 나지 않았어요");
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
