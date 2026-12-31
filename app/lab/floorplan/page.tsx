import { Metadata } from "next";
import Image from "next/image";
import { notFound } from "next/navigation";
import { BoardSign } from "@/components/building/big-sign";
import { Inside } from "@/components/building/inside";
import { RunViewer } from "@/components/lab/run-viewer";
import { ScoreTable } from "@/components/lab/score-table";
import {
  NEWER,
  OLDER,
  labelOf,
  otherDifferences,
  seconds,
  summarize,
  verdict,
  type LabData,
} from "@/lib/lab";
import { readLabData } from "@/lib/lab-data";

const TITLE = "평면도 한 장으로 3D 방 만들기 | 모델 시험실";
const DESCRIPTION =
  "평면도 그림 한 장을 주고 AI 모델에게 3D 방을 만들게 한 뒤, 벽·문·창·가구의 자리를 스크립트로 쟀어요.";
const URL = "https://app.jell.kr/lab/floorplan";
const REPO = "https://github.com/jellive/app-promote";
// 본시험 뒤의 정정과 다시 부른 회차를 덧붙이므로 고정한 커밋이 아니라 main 의 것을 가리킨다
const REVIEW = `${REPO}/blob/main/lab/floorplan/REVIEW.md`;
const POST =
  "https://blog.jell.kr/posts/dev/2026/12/24/floorplan-to-3d-opus-5-6-vs-5-5/";

// openGraph·twitter 를 적으면 상위의 그림이 빠지므로 사이트의 공유 카드 그림을 다시 적는다
const CARD = [
  { url: "/opengraph-image", width: 1200, height: 630, alt: TITLE },
];

export const metadata: Metadata = {
  title: { absolute: TITLE },
  description: DESCRIPTION,
  alternates: { canonical: URL },
  openGraph: {
    title: TITLE,
    description: DESCRIPTION,
    url: URL,
    type: "website",
    locale: "ko_KR",
    images: CARD,
  },
  twitter: {
    card: "summary_large_image",
    title: TITLE,
    description: DESCRIPTION,
    images: CARD,
  },
};

const koreanDay = (time: string) =>
  new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Seoul" }).format(
    new Date(time),
  );

function testedOn({ ranAt, lastRanAt }: LabData) {
  const [first, last] = [ranAt, lastRanAt].map(koreanDay);
  return first === last ? first : `${first} ~ ${last}`;
}

function effortsOf({ models }: LabData) {
  const [first] = models;
  return models.every(({ effort }) => effort === first.effort)
    ? `모두 ${first.effort}`
    : models.map(({ label, effort }) => `${label} ${effort}`).join(", ");
}

function callsOf({ runs }: LabData) {
  const reruns = runs.flatMap(({ rerun }) => (rerun ? [rerun] : []));
  const reasons = [...new Set(reruns)].join(", ");
  const calls = reruns.length
    ? `정해 둔 횟수만 불렀고, ${reasons} 때문에 답을 못 받은 ${reruns.length}번만 다시 불렀어요.`
    : "재시도 없이 한 번씩 불렀어요.";
  return runs.some(({ status }) => status !== "ok")
    ? `${calls} 실패한 회차도 남겼어요.`
    : calls;
}

function Section({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section className="space-y-4 border-t-2 border-line pt-7">
      <h2 className="text-[1.625rem] desk:text-[1.75rem]">{title}</h2>
      {children}
    </section>
  );
}

function Link({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <a href={href} className="font-bold text-link underline underline-offset-4">
      {children}
    </a>
  );
}

const BOX = "bg-tint p-4 desk:p-6";
const LIST = "list-disc space-y-2 pl-5";

export default function FloorplanLabPage() {
  const data = readLabData();
  if (!data) notFound();

  const { text } = verdict(data);
  const [newer, older] = [NEWER, OLDER].map((id) => summarize(data, id));
  const differences = otherDifferences(data);
  const frozen = `${REPO}/blob/${data.frozenCommit}/lab/floorplan`;
  const { tolerance, heights, furnitureMinIou } = data.rules;
  const isMeasured = data.plans.every((plan) => plan.measured);

  return (
    <Inside
      sign={
        <BoardSign
          name="평면도 한 장으로 3D 방 만들기"
          tagline="모델 시험실 1편"
          look={{ bg: "#ffe14a", fg: "#0a3a8c", font: "sign", size: 64 }}
        />
      }
    >
      <article className="space-y-10 leading-relaxed">
        <p className="text-lg">
          {labelOf(data, NEWER)} 은 {labelOf(data, OLDER)} 보다 공간을 더 잘
          알아볼까요? AI 모델에게 평면도 그림 한 장을 주고, 그 집을 3D 방으로
          만드는 코드를 쓰게 해 봤어요.{" "}
          {isMeasured
            ? "평면에는 집 전체의 가로·세로 길이만 적혀 있어요. 방·문·창·가구의 자리는 모델이 그림에서 직접 재야 해요. 높이와 벽 두께는 따로 적어 줬어요."
            : "모델은 그림에 적힌 길이를 바탕으로 집을 만들어요."}
        </p>

        <aside className={`${BOX} space-y-3`}>
          <p className="font-bold">
            문제와 채점기를 만든 것도 {labelOf(data, NEWER)} 입니다. 그래서
            이렇게 막았어요.
          </p>
          <ul className={LIST}>
            <li>
              본시험 도면을 만들기 전에 지시문과 채점기를{" "}
              <Link href={`${REPO}/commit/${data.frozenCommit}`}>
                고정한 커밋
              </Link>
              으로 남겼어요.
            </li>
            <li>
              다른 회사 모델에게 흠을 찾게 했고{" "}
              <Link href={REVIEW}>그 기록</Link>을 공개해요.
            </li>
            <li>
              모든 회차의 원본 답변을 아래 점수표에서 그대로 읽을 수 있어요.
              점수는 사람도 AI 도 아닌 스크립트가 매겨요.
            </li>
          </ul>
        </aside>

        <Section title="결과">
          <div className={`${BOX} space-y-3`}>
            <p data-testid="verdict" className="text-xl font-bold">
              {text}
            </p>
            <div data-testid="differences">
              {differences.length ? (
                <>
                  <p>다른 항목에서는 이렇게 달랐어요.</p>
                  <ul className={LIST}>
                    {differences.map((line) => (
                      <li key={line}>{line}</li>
                    ))}
                  </ul>
                </>
              ) : (
                <p>문·창, 가구 자리, 걸어서 닿는 방의 수도 같았어요.</p>
              )}
            </div>
            <p>
              한 번 답하는 데 걸린 시간(가운데 값)은 {labelOf(data, OLDER)}{" "}
              {seconds(older.msMedian)}, {labelOf(data, NEWER)}{" "}
              {seconds(newer.msMedian)}였어요.
            </p>
            <p className="text-sm text-soft">
              도면 {data.plans.length}장, 모델당 {newer.runs}번에서 나온
              결과예요. 다른 문제에서도 그럴지는 알 수 없어요. 시험한 날은{" "}
              {testedOn(data)}
              (한국 시각)이에요.
            </p>
            <p>
              <Link href={POST}>왜 이렇게 쟀는지 쓴 글 읽기</Link>
            </p>
          </div>
        </Section>

        <Section title="문제">
          <p>모델이 받은 그림이에요. 실제 집이 아니에요.</p>
          <div className="grid gap-4 desk:grid-cols-3">
            {data.plans.map((plan, i) => (
              <a
                key={plan.id}
                href={`/lab-static/floorplan/plans/${plan.id}.png`}
                className="block border-2 border-line bg-white"
              >
                <Image
                  src={`/lab-static/floorplan/plans/${plan.id}.png`}
                  alt={`도면 ${i + 1} 평면도`}
                  width={plan.width}
                  height={plan.height}
                  unoptimized
                  className="h-auto w-full"
                />
              </a>
            ))}
          </div>
          <p className="text-sm text-soft">그림을 누르면 크게 볼 수 있어요.</p>
        </Section>

        <Section title="걸어 보기">
          <p>점수가 같아도 집은 서로 다르게 생겼어요. 직접 걸어 보세요.</p>
          <RunViewer data={data} />
        </Section>

        <Section title="점수표">
          <ScoreTable data={data} />
        </Section>

        <Section title="어떻게 쟀나">
          <ul className={LIST}>
            <li>
              모델은 방을 만드는 코드만 썼어요. 걷기와 충돌은 모두 같은 틀이
              맡아요. 조명은 모델이 직접 달아서 집마다 밝기가 달라요.
            </li>
            <li>
              만든 장면을 수평으로 잘라, 나온 선을 정답과 비교했어요. 벽은{" "}
              {heights.join(" · ")}m 높이에서 잘라요.
            </li>
            <li>추론 강도는 {effortsOf(data)} 로 불렀어요.</li>
            <li>
              {callsOf(data)} 연습 도면 셋으로 난이도를 맞췄고(
              <Link href={REVIEW}>검토 기록</Link>), 연습 점수는 결과에 넣지
              않았어요.
            </li>
          </ul>
          <div className={`${BOX} space-y-3`}>
            <h3 className="text-[1.375rem]">이 채점이 못 보는 것</h3>
            <ul className={LIST}>
              <li>
                벽은 {tolerance * 100}cm 안이면 맞은 것으로 세요. 그보다 조금만
                넘어도 점수가 뚝 떨어져요. 문·창은 양끝이 10cm 가까이 어긋나야
                틀린 것으로 세요.
              </li>
              <li>
                정답 치수는 대부분 5cm 단위로 떨어져요. 그림에서 어림잡고
                반올림해도 딱 맞을 수 있어서, 벗어남 0.0cm 가 mm 까지 쟀다는
                뜻은 아니에요.
              </li>
              <li>
                벽은 세 높이에서만 잘라 봐요. 벽이 {Math.max(...heights)}m 보다
                얼마나 더 높은지는 안 봐요.
              </li>
              <li>
                문·창은 창턱과 윗부분 언저리에서도 더 잘라 보지만 10cm 쯤 틀린
                것은 못 잡아요. 벽 두께는 거의 안 봐요.
              </li>
              <li>
                걷기는 벽으로 닫혀 있고 시작점에서 걸어서 닿는 방의 수예요.
                바닥이 있는지는 안 봐요.
              </li>
              <li>
                가구는 정답 자리와 겹친 넓이가 둘을 합친 넓이의{" "}
                {furnitureMinIou * 100}% 이상이면 맞은 것으로 세요.
              </li>
              <li>
                걸린 시간은 제 컴퓨터에서 다른 작업과 겹친 회차가 있어요. 몇 초
                차이에는 뜻이 없어요.
              </li>
              <li>
                회사마다 모델을 부르는 명령줄 도구가 달라요. 셋 다 그림을 여는
                것만 되게 막았고, 실제로 부른 도구는 회차마다 &lsquo;기록&rsquo;
                파일의 tools 에 있어요. 그림을 줄이는 크기는 도구마다 다를 수
                있어요. 다른 회사 모델은 그래서 참고로만 봐 주세요.
              </li>
            </ul>
          </div>
          <p>
            <Link href={`${REPO}/tree/main/lab/floorplan`}>코드</Link> ·{" "}
            <Link href={`${frozen}/prompt.md`}>모델에게 준 지시문</Link>. 채점을
            다시 해 보려면:
          </p>
          <pre className="overflow-x-auto bg-tint p-3 font-mono text-sm">
            yarn playwright install chromium{"\n"}yarn node
            lab/floorplan/grade.mjs
          </pre>
        </Section>
      </article>
    </Inside>
  );
}
