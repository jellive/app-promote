"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import { cn } from "@/lib/utils";
import { TRUTH, defaultRun, labelOf, type LabData } from "@/lib/lab";

const BASE = "/lab-static/floorplan";
const WAIT = 10_000; // ms. 뷰어의 ready 를 기다리는 시간

const BUTTON =
  "min-h-11 border-2 border-foreground px-4 py-2 font-mono text-sm font-bold disabled:opacity-40";
const toggled = (isOn: boolean) =>
  cn(BUTTON, isOn ? "bg-foreground text-background" : "bg-background");

function Choices<T extends string | number>({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: { value: T; text: string }[];
  value: T;
  onChange: (value: T) => void;
}) {
  return (
    <div role="group" aria-label={label} className="flex flex-wrap gap-2">
      <span aria-hidden="true" className="w-12 self-center text-sm font-bold">
        {label}
      </span>
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          aria-pressed={option.value === value}
          className={toggled(option.value === value)}
          onClick={() => onChange(option.value)}
        >
          {option.text}
        </button>
      ))}
    </div>
  );
}

// 뷰어를 끼워 넣는다. 뷰어 안에서는 모델이 쓴 코드가 돌기 때문에,
// 받은 메시지로는 단추를 켜거나 이유를 글자로 보이는 것만 한다.
function Frame({
  src,
  title,
  onFail,
}: {
  src: string;
  title: string;
  onFail: (reason: string) => void;
}) {
  const frame = useRef<HTMLIFrameElement>(null);
  const [ready, setReady] = useState(0);
  const [isTop, setTop] = useState(false);
  const [hasOverlay, setOverlay] = useState(false);

  useEffect(() => {
    const timer = setTimeout(
      () => onFail("10초 안에 준비되지 않았어요."),
      WAIT,
    );
    const listen = ({ source, data }: MessageEvent) => {
      if (source !== frame.current?.contentWindow) return;
      if (data?.type === "ready") {
        clearTimeout(timer);
        setReady((count) => count + 1);
      }
      if (data?.type === "error") {
        clearTimeout(timer);
        onFail(String(data.reason).slice(0, 300));
      }
    };
    window.addEventListener("message", listen);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("message", listen);
    };
  }, [onFail]);

  // 뷰어는 ready 를 보낸 뒤에야 듣는다. 격리된 문서라 보낼 출처를 정할 수 없다.
  useEffect(() => {
    if (!ready) return;
    const target = frame.current?.contentWindow;
    target?.postMessage({ type: "view", mode: isTop ? "top" : "walk" }, "*");
    target?.postMessage({ type: "overlay", on: hasOverlay }, "*");
  }, [ready, isTop, hasOverlay]);

  return (
    <div className="space-y-3">
      <iframe
        ref={frame}
        src={src}
        title={title}
        sandbox="allow-scripts allow-pointer-lock"
        className="block h-[70vh] min-h-[420px] w-full border-4 border-foreground bg-muted"
      />
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          aria-pressed={isTop}
          disabled={!ready}
          className={toggled(isTop)}
          onClick={() => setTop(!isTop)}
        >
          위에서 보기
        </button>
        <button
          type="button"
          aria-pressed={hasOverlay}
          disabled={!ready}
          className={toggled(hasOverlay)}
          onClick={() => setOverlay(!hasOverlay)}
        >
          정답 선
        </button>
      </div>
    </div>
  );
}

function TopView({ path, alt }: { path: string; alt: string }) {
  return (
    <Image
      src={`${BASE}/runs/${path}/top.png`}
      alt={alt}
      width={1000}
      height={760}
      unoptimized
      className="h-auto w-full border-4 border-foreground"
    />
  );
}

export function RunViewer({ data }: { data: LabData }) {
  const first = data.plans[0].id;
  const [plan, setPlan] = useState(first);
  const [model, setModel] = useState(data.models[0].id);
  const [n, setN] = useState(() =>
    defaultRun(data, first, data.models[0].id),
  );
  const [isOpen, setOpen] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);

  const select = (nextPlan: string, nextModel: string, nextN?: number) => {
    const run = nextN ?? defaultRun(data, nextPlan, nextModel);
    if (nextPlan === plan && nextModel === model && run === n) return;
    setPlan(nextPlan);
    setModel(nextModel);
    setN(run);
    setFailure(null);
  };

  const planName = `도면 ${data.plans.findIndex(({ id }) => id === plan) + 1}`;
  const isTruth = model === TRUTH;
  const runs = data.runs.filter(
    (run) => run.plan === plan && run.model === model,
  );
  const run = runs.find((one) => one.n === n);
  const path = `${plan}/${model}/${n}`;
  const name = isTruth
    ? `${planName} 정답`
    : `${planName} ${labelOf(data, model)} ${n}회`;
  const hasTop = isTruth
    ? data.plans.find(({ id }) => id === plan)!.top
    : run?.top;
  // 실행에 실패한 코드는 열지 않는다. 끝나지 않는 코드는 이 페이지까지 멈춘다.
  const unopened =
    !isTruth && run?.status !== "ok"
      ? (run?.reason ?? "회차 기록이 없어요.")
      : null;

  return (
    <div className="space-y-4">
      <Choices
        label="도면"
        value={plan}
        options={data.plans.map(({ id }, i) => ({
          value: id,
          text: `도면 ${i + 1}`,
        }))}
        onChange={(next) => select(next, model)}
      />
      <Choices
        label="모델"
        value={model}
        options={[
          ...data.models.map(({ id, label, reference }) => ({
            value: id,
            text: reference ? `${label} (참고)` : label,
          })),
          { value: TRUTH, text: "정답" },
        ]}
        onChange={(next) => select(plan, next)}
      />
      {!isTruth && (
        <Choices
          label="회차"
          value={n}
          options={runs.map((one) => ({ value: one.n, text: `${one.n}회` }))}
          onChange={(next) => select(plan, model, next)}
        />
      )}
      {!isTruth && (
        <p className="text-sm text-muted-foreground">
          처음에는 벽이 덜 맞은 회차를 골라 둬요.
        </p>
      )}

      {unopened !== null || failure !== null ? (
        <div data-testid="viewer-fallback" className="space-y-3">
          <div
            role="status"
            className="space-y-2 border-4 border-foreground bg-card p-4"
          >
            <p className="font-bold">
              {unopened !== null
                ? "이 회차는 실패해서 3D 로 열지 않아요."
                : "3D 화면이 열리지 않아요."}
            </p>
            <p className="break-all font-mono text-sm">
              {unopened ?? failure}
            </p>
            {unopened === null && (
              <button
                type="button"
                className={toggled(false)}
                onClick={() => {
                  setFailure(null);
                  setAttempt(attempt + 1);
                }}
              >
                다시 열기
              </button>
            )}
          </div>
          {hasTop && <TopView path={path} alt={`${name} 위에서 본 그림`} />}
        </div>
      ) : isOpen ? (
        <Frame
          key={`${path}#${attempt}`}
          src={`${BASE}/viewer.html?run=${path}`}
          title={`${name} 3D 방`}
          onFail={setFailure}
        />
      ) : (
        <div className="space-y-3">
          <button
            type="button"
            className="brutal-shadow hover-brutal min-h-12 border-4 border-foreground bg-secondary px-6 py-3 font-mono font-bold text-secondary-foreground"
            onClick={() => setOpen(true)}
          >
            3D 로 걸어 보기
          </button>
          {hasTop && <TopView path={path} alt={`${name} 위에서 본 그림`} />}
        </div>
      )}
      <p className="text-sm text-muted-foreground">
        위에서 본 그림에서 검정은 모델이 세운 벽, 파랑은 유리, 분홍은 정답이에요.
        컴퓨터에서는 3D 화면을 한 번 누른 뒤 WASD 로 걸어요. 누르면 마우스로
        둘러볼 수 있고 Esc 로 끝내요. 폰은 화면의 화살표로 걷고 끌어서
        둘러봐요.
      </p>
    </div>
  );
}
