import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import { BoardSign } from "@/components/building/big-sign";
import { Inside } from "@/components/building/inside";
import { BUTTON, TEXT_LINK } from "@/components/building/styles";
import { getProjectById, projectsData } from "@/data/projects";
import { formatPeriod } from "@/lib/building";

const DESCRIPTION =
  "유한군(Jell) 풀스택 개발자 이력서. 8년+ 경력, iOS/Flutter/React/Next.js 전문.";

export const metadata: Metadata = {
  title: "이력서",
  description: DESCRIPTION,
  alternates: { canonical: "/resume" },
  openGraph: {
    type: "website",
    locale: "ko_KR",
    siteName: "Jell Portfolio",
    title: "이력서 | Jell",
    description: DESCRIPTION,
    url: "/resume",
    // openGraph 를 적으면 상위의 그림이 빠진다
    images: "/opengraph-image",
  },
};

const PDF = "/이력서_유한군.pdf";

const TOP_PROJECT_IDS = [
  "azflow",
  "vinjari",
  "finiroom",
  "glinda-aimi",
  "learning-portal",
];

const EXPERIENCE = [
  {
    id: "neoflat",
    company: "네오플랫 (Neoflat)",
    role: "풀스택 개발자",
    period: "2026.06 - 현재",
    description:
      "자사 서비스 '고방' 개발. 웹 프론트엔드부터 백엔드 서버, 모바일 앱까지 전 영역을 담당하는 풀스택 개발.",
    highlights: [
      "고방 웹 프론트엔드 개발",
      "고방 백엔드 서버 개발",
      "고방 모바일 앱 개발",
    ],
  },
  {
    id: "freelance-vinjari",
    company: "프리랜서",
    role: "Flutter 모바일 개발자",
    period: "2025.12 - 2026.02",
    description: "캠핑장 예약 플랫폼 '빈자리(Vinjari)' 하이브리드 앱 개발.",
    highlights: ["테스트 1,156개를 TDD로 작성", "Clean Architecture 적용"],
  },
  {
    id: "azflow",
    company: "애즈플로우 (AZFlow)",
    role: "수석연구원",
    period: "2024.12 - 2025.09",
    description:
      "스타트업 투자 관리 플랫폼 개발. React/Vite 기반 마이크로서비스 아키텍처, NestJS/FastAPI 백엔드, RAG 기반 AI 검색 구현.",
    highlights: [
      "AZFlow SaaS 플랫폼 개발 리드",
      "마이크로서비스 3개 독립 배포 아키텍처 설계 및 구현",
      "NestJS + FastAPI 하이브리드 백엔드 개발",
      "RAG 기반 스타트업/투자 정보 지능형 검색 시스템 구축",
      "Swagger API 문서 100% 자동화",
    ],
  },
  {
    id: "visualsyn",
    company: "비주얼신 (VisualSyn)",
    role: "선임연구원",
    period: "2021.09 - 2024.08",
    description:
      "LiDAR 기반 3D 공간 스캐닝 iOS 앱(finiroom) 및 Unity WebGL 가상 쇼룸(glinda AIMI) 웹 프론트엔드 개발.",
    highlights: [
      "finiroom, glinda AIMI 프로젝트 리드",
      "finiroom: ARKit/RealityKit 기반 iOS 앱 - App Store 정식 출시",
      "glinda AIMI: Unity-JavaScript 양방향 통신 웹 인터페이스 구현 (0.1초 이내)",
      "Nuxt.js/Vue 3 + TypeScript 기반 웹 프론트엔드 개발 및 API 연동",
      "Node.js/Express/MongoDB 백엔드 개발",
    ],
  },
  {
    id: "creverse",
    company: "청담어학원 (현 크레버스)",
    role: "대리",
    period: "2018.12 - 2021.07",
    description:
      "학생 어학 교육 플랫폼(러닝포털) Web + Android + iOS 멀티플랫폼 개발 및 운영.",
    highlights: [
      "Vue 2 기반 러닝포털 웹사이트 개발 및 운영",
      "Android/iOS 네이티브 웹앱 개발",
      "Kotlin/Spring Boot 백엔드 개발",
      "학생·학부모 대상 3개 서비스 동시 운영",
    ],
  },
  {
    id: "klounge",
    company: "케이라운지 (K-Lounge)",
    role: "연구원",
    period: "2016.06 - 2018.07",
    description:
      "플립러닝 강의 녹화 iOS 앱(KnowRecorder), 실시간 화이트보드 교육 플랫폼(KnowLounge), WebRTC 화상 교육 웹앱(Gotalk) 개발.",
    highlights: [
      "교육 앱을 만들며 iOS 개발 시작",
      "KnowRecorder: PDF 기반 음성·드로잉 녹화 iOS 앱 개발 및 App Store 출시",
      "KnowLounge: WebSocket 기반 실시간 화이트보드 동기화 iOS 앱 개발",
      "Gotalk: WebRTC 기반 1:1 화상 영어 교육 웹앱 개발",
    ],
  },
];

interface SkillGroup {
  category: string;
  /** 능숙 */
  expert?: string[];
  /** 익숙 */
  advanced?: string[];
  /** 써 봄 */
  intermediate?: string[];
  /** 수준을 따로 적지 않은 것 */
  others?: string[];
}

const LEVEL = {
  expert: "능숙",
  advanced: "익숙",
  intermediate: "써 봄",
  others: "그 밖에",
} as const;

const SKILLS: SkillGroup[] = [
  {
    category: "프론트엔드",
    expert: [
      "React",
      "Next.js",
      "TypeScript",
      "Tailwind CSS",
      "Vue.js (Vue 2)",
      "HTML/CSS",
      "JavaScript",
    ],
    others: ["Vite", "Zustand"],
  },
  {
    category: "모바일",
    expert: ["Flutter", "Dart", "iOS (Swift)", "WebView Bridge"],
    advanced: ["React Native"],
    intermediate: ["Android (Kotlin)"],
    others: ["Expo", "SwiftUI", "UIKit", "ARKit"],
  },
  {
    category: "백엔드",
    expert: ["Node.js", "Express", "NestJS"],
    advanced: ["FastAPI", "Spring Boot", "Kotlin", "GraphQL"],
  },
  {
    category: "데이터베이스",
    expert: ["PostgreSQL"],
    advanced: ["Redis", "Supabase"],
    intermediate: ["MongoDB", "MSSQL"],
    others: ["MySQL"],
  },
  {
    category: "인프라",
    expert: ["GitHub Actions", "Vercel"],
    advanced: ["Docker", "AWS", "Firebase", "CI/CD"],
    intermediate: ["GCP"],
  },
  {
    category: "데스크톱",
    advanced: ["Tauri", "Electron", "Flutter Desktop"],
  },
  {
    category: "AI",
    expert: ["OpenAI API"],
    advanced: ["Python", "LangChain"],
  },
];

const PRINCIPLES = [
  {
    title: "문제 해결",
    description: "복잡한 문제를 단순하고 우아한 솔루션으로 풀어냅니다.",
  },
  {
    title: "사용자 중심",
    description: "항상 사용자 경험을 최우선으로 생각합니다.",
  },
  {
    title: "지속적 학습",
    description: "새로운 기술과 트렌드를 끊임없이 학습합니다.",
  },
  {
    title: "품질 우선",
    description: "테스트와 코드 리뷰를 통해 높은 품질을 유지합니다.",
  },
];

const NUMBERS = [
  { value: `${projectsData.length}개`, label: "프로젝트" },
  { value: "100,000줄+", label: "작성한 코드" },
  { value: "4,000개+", label: "작성한 테스트" },
  { value: "96.8%", label: "백엔드 커버리지" },
];

function Section({
  id,
  title,
  testId,
  children,
}: {
  id: string;
  title: string;
  testId: string;
  children: ReactNode;
}) {
  return (
    <section
      id={id}
      data-testid={testId}
      className="mt-9 grid gap-x-8 gap-y-3 border-t-2 border-line pt-7 desk:mt-11 desk:grid-cols-[9rem_minmax(0,1fr)] desk:pt-8 print:mt-6 print:pt-4"
    >
      <h2 className="text-[1.625rem] desk:text-[1.75rem]">{title}</h2>
      <div className="min-w-0">{children}</div>
    </section>
  );
}

const CONTACT = `${TEXT_LINK} text-link print:min-h-0`;

export default function ResumePage() {
  const topProjects = TOP_PROJECT_IDS.map((id) => getProjectById(id)!);

  return (
    <Inside
      isQuiet
      sign={
        <BoardSign
          name="유한군 Jell"
          tagline="풀스택 개발자 (Full-Stack Developer)"
          look={{ bg: "#0a3a8c", fg: "#ffffff", font: "roof", size: 84 }}
        />
      }
    >
      <div className="grid gap-x-12 gap-y-5 desk:grid-cols-[minmax(0,1fr)_17rem]">
        <section id="about" data-testid="summary-section">
          <h2 className="sr-only">소개</h2>
          <p className="text-lg leading-relaxed desk:text-xl">
            <strong>8년+</strong> 경력의 풀스택 개발자로, iOS/Flutter 모바일부터
            React/Next.js 웹, NestJS/Spring Boot 백엔드까지 전 영역을
            커버합니다. Clean Architecture와 TDD를 적용한 고품질 코드 작성을
            지향하며, 현재 새로운 기회를 찾고 있습니다.
          </p>
          <p className="mt-4">
            2016년부터 iOS 앱, WebGL 3D 쇼룸, 핀테크 SaaS까지 플랫폼을 가리지
            않고 사용자가 실제로 쓰는 서비스를 만들었습니다. LiDAR 공간
            스캐닝(finiroom), 실시간 화이트보드(KnowLounge), 투자 관리
            플랫폼(AZFlow)처럼 기술적 도전이 있는 일을 맡았고, 여러 앱을 앱
            스토어에 내고 B2B 서비스를 운영했습니다.
          </p>
        </section>
        <div data-testid="contact-section" className="grid content-start">
          <a href="mailto:jellive7@gmail.com" className={CONTACT}>
            jellive7@gmail.com
          </a>
          <a
            href="https://github.com/jellive"
            target="_blank"
            rel="noopener noreferrer"
            className={CONTACT}
          >
            github.com/jellive
          </a>
          <a
            href="https://www.linkedin.com/in/han-goon-yoo-429980113/"
            target="_blank"
            rel="noopener noreferrer"
            className={CONTACT}
          >
            LinkedIn
          </a>
          <a
            href="https://blog.jell.kr"
            target="_blank"
            rel="noopener noreferrer"
            className={CONTACT}
          >
            blog.jell.kr
          </a>
          <p>서울</p>
          <a
            href={PDF}
            download
            className={`${BUTTON} mt-3 justify-self-start bg-red text-white print:hidden`}
          >
            PDF 내려받기
          </a>
        </div>
      </div>

      <Section id="experience" title="경력" testId="experience-section">
        <ol className="space-y-8">
          {EXPERIENCE.map((job) => (
            <li key={job.id} className="break-inside-avoid">
              <div className="flex flex-wrap items-baseline gap-x-5">
                <h3 className="text-[1.375rem]">{job.company}</h3>
                <p>{formatPeriod(job.period)}</p>
              </div>
              <p className="font-bold">{job.role}</p>
              <p className="mt-1">{job.description}</p>
              <ul className="mt-2 list-disc space-y-0.5 pl-5">
                {job.highlights.map((highlight) => (
                  <li key={highlight}>{highlight}</li>
                ))}
              </ul>
            </li>
          ))}
        </ol>
      </Section>

      <Section id="projects" title="프로젝트" testId="projects-section">
        <ul className="space-y-6">
          {topProjects.map((project) => (
            <li key={project.id} className="break-inside-avoid">
              <div className="flex flex-wrap items-baseline gap-x-5">
                <h3 className="text-[1.375rem]">
                  <Link
                    href={`/projects/${project.id}`}
                    prefetch={false}
                    className="inline-flex min-h-11 items-center underline underline-offset-4 print:min-h-0 print:no-underline"
                  >
                    {project.name}
                  </Link>
                </h3>
                <p>{formatPeriod(project.period)}</p>
              </div>
              <p className="font-bold">{project.role}</p>
              <p className="mt-1">{project.shortDescription}</p>
              <p className="mt-1 text-soft">
                {[
                  ...project.techStack.frontend,
                  ...project.techStack.backend,
                  ...project.techStack.infrastructure,
                ]
                  .slice(0, 6)
                  .join(", ")}
              </p>
            </li>
          ))}
        </ul>
        <p className="mt-6">
          2026년부터는 ai-pulse, wind-down 같은 개인 프로젝트도 이어 가고
          있습니다. 나머지는{" "}
          <Link
            href="/#projects"
            className="font-bold text-link underline underline-offset-4"
          >
            건물의 간판
          </Link>
          에 모두 걸려 있습니다.
        </p>
      </Section>

      <Section id="skills" title="기술" testId="skills-section">
        <dl className="space-y-4">
          {SKILLS.map(({ category, ...levels }) => (
            <div
              key={category}
              className="grid gap-x-4 break-inside-avoid desk:grid-cols-[7rem_minmax(0,1fr)]"
            >
              <dt>{category}</dt>
              <dd>
                {(Object.keys(LEVEL) as (keyof typeof LEVEL)[]).map(
                  (level) =>
                    levels[level] && (
                      <p key={level}>
                        <span className="inline-block w-17 text-soft">
                          {LEVEL[level]}
                        </span>
                        {levels[level].join(", ")}
                      </p>
                    ),
                )}
              </dd>
            </div>
          ))}
        </dl>
      </Section>

      <Section id="principles" title="개발 철학" testId="principles-section">
        <dl className="grid gap-x-10 gap-y-4 desk:grid-cols-2">
          {PRINCIPLES.map(({ title, description }) => (
            <div key={title}>
              <dt>{title}</dt>
              <dd>{description}</dd>
            </div>
          ))}
        </dl>
      </Section>

      <Section id="numbers" title="숫자" testId="numbers-section">
        <dl className="flex flex-wrap gap-x-12 gap-y-4">
          {NUMBERS.map(({ value, label }) => (
            <div key={label}>
              <dt>{label}</dt>
              <dd className="font-sign text-[1.75rem] leading-tight">
                {value}
              </dd>
            </div>
          ))}
        </dl>
      </Section>
    </Inside>
  );
}
