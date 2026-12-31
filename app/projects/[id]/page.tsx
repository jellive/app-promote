import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArcadeEmbed } from "@/components/arcade-embed";
import { BigSign } from "@/components/building/big-sign";
import { Inside } from "@/components/building/inside";
import { SameFloor } from "@/components/building/same-floor";
import { BUTTON } from "@/components/building/styles";
import { MermaidDiagramWrapper } from "@/components/mermaid-diagram-wrapper";
import { ProjectJsonLd } from "@/components/seo/json-ld";
import {
  getProjectById,
  projectsData,
  type Architecture,
  type CodeStats,
  type Project,
  ProjectStatus,
  ProjectType,
  type TechStack,
} from "@/data/projects";
import { getShop } from "@/data/shops";
import { formatPeriod, isInside, outsideLinks } from "@/lib/building";
import { cn } from "@/lib/utils";

interface PageProps {
  params: Promise<{ id: string }>;
}

const STATUS: Record<ProjectStatus, string> = {
  [ProjectStatus.PRODUCTION]: "운영 중",
  [ProjectStatus.APP_STORE_REVIEW]: "심사 중",
  [ProjectStatus.DEVELOPMENT]: "만드는 중",
  [ProjectStatus.ARCHIVE]: "마침",
  [ProjectStatus.PAUSED]: "꺼 둠",
};

const TYPE: Record<ProjectType, string> = {
  [ProjectType.FULL_STACK_MOBILE]: "모바일 앱과 서버",
  [ProjectType.DESKTOP]: "데스크톱 앱",
  [ProjectType.INFRASTRUCTURE]: "인프라",
  [ProjectType.CHROME_EXTENSION]: "크롬 확장",
  [ProjectType.IOS]: "iOS 앱",
  [ProjectType.NPM_PACKAGE]: "npm 패키지",
  [ProjectType.WEB]: "웹",
  [ProjectType.WEBRTC]: "WebRTC 화상 통화",
  [ProjectType.UNITY_WEBGL]: "Unity WebGL",
  [ProjectType.FULL_STACK_WEB]: "웹과 서버",
  [ProjectType.DEV_TOOL]: "개발 도구",
  [ProjectType.GAME]: "게임",
};

const TECH: Record<keyof TechStack, string> = {
  frontend: "프론트엔드",
  backend: "백엔드",
  infrastructure: "인프라",
  desktop: "데스크톱",
};

const LINES: Record<keyof CodeStats, string> = {
  total: "전체",
  frontend: "프론트엔드",
  backend: "백엔드",
  tests: "테스트",
};

const keysOf = <T extends object>(record: T) =>
  Object.keys(record) as (keyof T)[];

export function generateStaticParams() {
  return projectsData.map((project) => ({ id: project.id }));
}

export const dynamicParams = false;

export async function generateMetadata({
  params,
}: PageProps): Promise<Metadata> {
  const { id } = await params;
  const project = getProjectById(id);
  if (!project) return {};
  const name = getShop(id)?.name ?? project.name;
  const url = `/projects/${id}`;
  return {
    title: name,
    description: project.shortDescription,
    alternates: { canonical: url },
    openGraph: {
      type: "website",
      locale: "ko_KR",
      title: `${name} | Jell`,
      description: project.shortDescription,
      url,
      // openGraph 를 적으면 상위의 그림이 빠진다
      images: "/opengraph-image",
    },
  };
}

function Block({
  title,
  testId,
  wide,
  children,
}: {
  title: string;
  testId: string;
  /** 두 칸을 다 쓰는 것 */
  wide?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <section
      data-testid={testId}
      className="mt-9 grid gap-x-8 gap-y-3 border-t-2 border-line pt-7 desk:mt-11 desk:grid-cols-[10rem_minmax(0,1fr)] desk:pt-8"
    >
      <h2 className="text-[1.625rem] desk:text-[1.75rem]">{title}</h2>
      <div className="min-w-0">{children}</div>
      {wide && <div className="min-w-0 desk:col-span-2">{wide}</div>}
    </section>
  );
}

/** 이름과 풀이를 두 칸으로 늘어놓는다 */
function Pairs({ items }: { items: { title: string; description: string }[] }) {
  return (
    <dl className="grid gap-x-10 gap-y-5 desk:grid-cols-2">
      {items.map(({ title, description }) => (
        <div key={title}>
          <dt>{title}</dt>
          <dd className="text-soft">{description}</dd>
        </div>
      ))}
    </dl>
  );
}

function Links({ project }: { project: Project }) {
  const links = outsideLinks(project, getShop(project.id));
  const canPlayHere = project.id === "jell-arcade";
  if (!links.length && !project.private) return null;
  return (
    <div
      data-testid="project-links-section"
      className="mt-6 flex flex-wrap items-center gap-2.5"
    >
      {canPlayHere && <ArcadeEmbed />}
      {links.map(({ key, href, label }, i) => (
        <Link
          key={key}
          href={href}
          target={isInside(href) ? undefined : "_blank"}
          rel={isInside(href) ? undefined : "noopener noreferrer"}
          className={cn(
            BUTTON,
            "text-white",
            i === 0 && !canPlayHere ? "bg-red" : "bg-coal dark:bg-black",
          )}
        >
          {label}
        </Link>
      ))}
      {project.private && (
        <span data-testid="private-repo-badge" className="text-soft">
          소스는 비공개 저장소에 있습니다.
        </span>
      )}
    </div>
  );
}

function Structure({ summary, diagram, decisions }: Architecture) {
  return (
    <Block
      title="구조"
      testId="architecture-section"
      wide={diagram && <MermaidDiagramWrapper source={diagram} />}
    >
      <p>{summary}</p>
      {decisions && decisions.length > 0 && (
        <>
          <h3 className="mt-5 text-[1.375rem]">정한 것</h3>
          <ul className="mt-2 list-disc space-y-1.5 pl-5">
            {decisions.map((decision) => (
              <li key={decision}>{decision}</li>
            ))}
          </ul>
        </>
      )}
    </Block>
  );
}

export default async function ProjectDetailPage({ params }: PageProps) {
  const { id } = await params;
  const project = getProjectById(id);
  const shop = getShop(id);
  if (!project || !shop) notFound();

  const { techStack, screenshots, achievements, codeStats, architecture } =
    project;
  const facts = [
    ...(project.name === shop.name ? [] : [["정식 이름", project.name]]),
    ["기간", formatPeriod(project.period)],
    ["역할", project.role],
    ["종류", TYPE[project.type]],
    ["상태", STATUS[project.status]],
  ];

  return (
    <>
      <ProjectJsonLd project={project} />
      <Inside
        sign={<BigSign shop={shop} />}
        after={<SameFloor floor={shop.floor} currentId={id} />}
      >
        <div className="grid gap-x-12 gap-y-7 desk:grid-cols-[minmax(0,1fr)_19rem]">
          <div>
            <p className="text-xl leading-normal font-bold text-pretty desk:text-2xl">
              {project.shortDescription}
            </p>
            <p className="mt-4 max-w-[42em]">{project.description}</p>
            <Links project={project} />
          </div>
          <dl className="grid content-start gap-x-4 gap-y-2.5 grid-cols-[5rem_minmax(0,1fr)]">
            {facts.map(([name, value]) => (
              <div key={name} className="contents">
                <dt>{name}</dt>
                <dd>{value}</dd>
              </div>
            ))}
          </dl>
        </div>

        {screenshots && screenshots.length > 0 && (
          <Block title="화면" testId="screenshots-section">
            <div
              className={cn(
                "grid gap-4",
                screenshots.length > 1 && "desk:grid-cols-2",
              )}
            >
              {screenshots.map(({ filename, alt, width, height }) => (
                <Image
                  key={filename}
                  src={`/app-screenshot/${filename}`}
                  alt={alt}
                  width={width}
                  height={height}
                  sizes={
                    screenshots.length > 1
                      ? "(width >= 821px) 420px, 92vw"
                      : "(width >= 821px) 860px, 92vw"
                  }
                  className="h-auto w-full border-2 border-line"
                />
              ))}
            </div>
          </Block>
        )}

        <Block title="기능" testId="features-section">
          <Pairs items={project.features} />
        </Block>

        {achievements && achievements.length > 0 && (
          <Block title="성과" testId="achievements-section">
            <Pairs items={achievements} />
          </Block>
        )}

        <Block title="기술" testId="tech-stack-section">
          <dl className="grid gap-x-4 gap-y-3 desk:grid-cols-[6rem_minmax(0,1fr)]">
            {keysOf(TECH)
              .filter((key) => techStack[key].length > 0)
              .map((key) => (
                <div key={key} className="desk:contents">
                  <dt className="desk:pt-1">{TECH[key]}</dt>
                  <dd>
                    <ul className="flex flex-wrap gap-1.5">
                      {techStack[key].map((tech) => (
                        <li key={tech} className="bg-tint px-2.5 py-1">
                          {tech}
                        </li>
                      ))}
                    </ul>
                  </dd>
                </div>
              ))}
          </dl>
        </Block>

        {architecture && <Structure {...architecture} />}

        {codeStats && (
          <Block title="코드 규모" testId="code-stats-section">
            <dl className="flex flex-wrap gap-x-12 gap-y-4">
              {keysOf(LINES)
                .filter((key) => codeStats[key])
                .map((key) => (
                  <div key={key}>
                    <dt>{LINES[key]}</dt>
                    <dd className="font-sign text-[1.75rem] leading-tight">
                      {codeStats[key]!.toLocaleString("ko-KR")}줄
                    </dd>
                  </div>
                ))}
            </dl>
          </Block>
        )}
      </Inside>
    </>
  );
}
