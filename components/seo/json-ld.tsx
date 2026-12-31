/**
 * JSON-LD Structured Data Components for SEO
 * Implements Schema.org vocabulary for rich search results
 */

import { Project } from "@/data/projects";
import { linkTo } from "@/lib/building";

/** 홈의 Person 과 ProfilePage 가 같은 사람을 가리키게 한다 */
const PERSON_ID = "https://app.jell.kr/#person";

interface SeeksJsonLd {
  "@type": "JobPosting";
  title: string;
  description: string;
}

interface PersonJsonLdProps {
  name: string;
  alternateName?: string;
  jobTitle: string;
  url: string;
  email: string;
  sameAs?: string[];
  seeks?: SeeksJsonLd;
}

interface WebsiteJsonLdProps {
  name: string;
  url: string;
  description: string;
}

interface SoftwareApplicationJsonLdProps {
  name: string;
  description: string;
  applicationCategory: string;
  operatingSystem?: string;
  author: string;
  url?: string;
}

interface ProfilePageJsonLdProps {
  name: string;
  url: string;
  personName: string;
}

// Person JSON-LD for portfolio owner
export function PersonJsonLd({
  name,
  alternateName,
  jobTitle,
  url,
  email,
  sameAs = [],
  seeks,
}: PersonJsonLdProps) {
  const personData: Record<string, unknown> = {
    "@context": "https://schema.org",
    "@type": "Person",
    "@id": PERSON_ID,
    name,
    jobTitle,
    url,
    email,
    sameAs,
    knowsAbout: [
      "iOS Development",
      "Flutter",
      "React",
      "Next.js",
      "TypeScript",
      "Full Stack Development",
    ],
  };
  if (alternateName) personData.alternateName = alternateName;
  if (seeks) personData.seeks = seeks;
  const jsonLd = personData;

  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
    />
  );
}

// Website JSON-LD for the portfolio site
export function WebsiteJsonLd({ name, url, description }: WebsiteJsonLdProps) {
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "WebSite",
    name,
    url,
    description,
    author: {
      "@type": "Person",
      name: "Jell",
    },
    inLanguage: "ko-KR",
  };

  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
    />
  );
}

// ProfilePage JSON-LD for the portfolio profile page
export function ProfilePageJsonLd({
  name,
  url,
  personName,
}: ProfilePageJsonLdProps) {
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "ProfilePage",
    name,
    url,
    mainEntity: { "@type": "Person", "@id": PERSON_ID, name: personName },
  };

  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
    />
  );
}

// Software Application JSON-LD for project pages
export function SoftwareApplicationJsonLd({
  name,
  description,
  applicationCategory,
  operatingSystem,
  author,
  url,
}: SoftwareApplicationJsonLdProps) {
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "SoftwareApplication",
    name,
    description,
    applicationCategory,
    ...(operatingSystem && { operatingSystem }),
    author: {
      "@type": "Person",
      name: author,
    },
    ...(url && { url }),
  };

  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
    />
  );
}

// 이 사이트 안의 주소는 온전한 주소로 낸다
function urlOf(project: Project) {
  const url = linkTo(project, "live") ?? linkTo(project, "github");
  return url && new URL(url, "https://app.jell.kr").href;
}

// Project JSON-LD generator from project data
export function ProjectJsonLd({ project }: { project: Project }) {
  const getOperatingSystem = () => {
    const techStack = [
      ...project.techStack.frontend,
      ...project.techStack.backend,
      ...project.techStack.desktop,
    ];

    if (
      techStack.some(
        (t) =>
          t.toLowerCase().includes("ios") || t.toLowerCase().includes("swift"),
      )
    ) {
      return "iOS";
    }
    if (techStack.some((t) => t.toLowerCase().includes("flutter"))) {
      return "iOS, Android";
    }
    if (
      techStack.some(
        (t) =>
          t.toLowerCase().includes("electron") ||
          t.toLowerCase().includes("tauri"),
      )
    ) {
      return "Windows, macOS, Linux";
    }
    return undefined;
  };

  const getApplicationCategory = () => {
    const typeMap: Record<string, string> = {
      "full-stack-mobile": "MobileApplication",
      desktop: "DesktopApplication",
      ios: "MobileApplication",
      "chrome-extension": "BrowserApplication",
      "npm-package": "DeveloperApplication",
      "dev-tool": "DeveloperApplication",
      game: "GameApplication",
      infrastructure: "DeveloperApplication",
    };
    return typeMap[project.type] || "Application";
  };

  return (
    <SoftwareApplicationJsonLd
      name={project.name}
      description={project.description}
      applicationCategory={getApplicationCategory()}
      operatingSystem={getOperatingSystem()}
      author="Jell"
      url={urlOf(project)}
    />
  );
}

// Combined JSON-LD for home page
export function HomePageJsonLd() {
  return (
    <>
      <PersonJsonLd
        name="유한군"
        alternateName="Jell"
        jobTitle="풀스택 개발자"
        url="https://app.jell.kr"
        email="jellive7@gmail.com"
        sameAs={[
          "https://github.com/jellive",
          "https://www.linkedin.com/in/han-goon-yoo-429980113/",
          "https://blog.jell.kr",
        ]}
        seeks={{
          "@type": "JobPosting",
          title: "시니어 풀스택 개발자",
          description: "풀타임 또는 프리랜서 시니어 포지션",
        }}
      />
      <WebsiteJsonLd
        name="Jell Portfolio"
        url="https://app.jell.kr"
        description="앱, 웹, 3D, 게임을 만드는 풀스택 개발자 Jell의 포트폴리오. iOS, Flutter, React, Next.js로 만든 것을 상가 건물의 간판으로 걸어 두었습니다."
      />
      <ProfilePageJsonLd
        name="Jell - 풀스택 개발자 포트폴리오"
        url="https://app.jell.kr"
        personName="유한군"
      />
    </>
  );
}
