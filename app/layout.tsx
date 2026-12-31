import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import Script from "next/script";
import { projectsData } from "@/data/projects";
import { ThemeProvider } from "@/providers/theme-provider";
import "./globals.css";

// 글꼴 파일은 scripts/build-fonts.mjs 가 만든다.
// 본문·제목·옥상 글꼴은 모든 화면이 쓰니 미리 받고, 간판 글꼴은 그 간판이 있는 화면에서만 받는다.
const body = localFont({
  src: [
    { path: "./fonts/body-500.woff2", weight: "500" },
    { path: "./fonts/body-700.woff2", weight: "700" },
  ],
  variable: "--face-body",
});
const sign = localFont({ src: "./fonts/sign.woff2", variable: "--face-sign" });
const roof = localFont({ src: "./fonts/roof.woff2", variable: "--face-roof" });
const jua = localFont({
  src: "./fonts/jua.woff2",
  variable: "--face-jua",
  preload: false,
});
const yeon = localFont({
  src: "./fonts/yeon.woff2",
  variable: "--face-yeon",
  preload: false,
});
const bagel = localFont({
  src: "./fonts/bagel.woff2",
  variable: "--face-bagel",
  preload: false,
});
const gugi = localFont({
  src: "./fonts/gugi.woff2",
  variable: "--face-gugi",
  preload: false,
});
const song = localFont({
  src: "./fonts/song.woff2",
  variable: "--face-song",
  preload: false,
});
const kirang = localFont({
  src: "./fonts/kirang.woff2",
  variable: "--face-kirang",
  preload: false,
});

const FACES = [body, sign, roof, jua, yeon, bagel, gugi, song, kirang]
  .map(({ variable }) => variable)
  .join(" ");

const siteConfig = {
  name: "Jell Portfolio",
  description: `8년+ 경력 풀스택 개발자 Jell. iOS, Flutter, React, Next.js로 만든 ${projectsData.length}개 프로젝트. Senior 포지션 구직 중`,
  url: "https://app.jell.kr",
  author: {
    name: "Jell",
    url: "https://app.jell.kr",
  },
  keywords: [
    "풀스택 개발자",
    "iOS 개발자",
    "Flutter 개발자",
    "React 개발자",
    "Next.js",
    "프론트엔드",
    "백엔드",
    "앱 개발",
    "포트폴리오",
    "Jell",
    "시니어 개발자",
    "구직",
    "Senior Developer",
    "Open to Work",
    "LiDAR",
    "TDD",
    "Clean Architecture",
  ],
};

export const metadata: Metadata = {
  metadataBase: new URL(siteConfig.url),
  title: {
    default: siteConfig.name,
    template: `%s | ${siteConfig.name}`,
  },
  description: siteConfig.description,
  keywords: siteConfig.keywords,
  authors: [{ name: siteConfig.author.name, url: siteConfig.author.url }],
  creator: siteConfig.author.name,
  publisher: siteConfig.author.name,
  formatDetection: {
    email: false,
    address: false,
    telephone: false,
  },
  openGraph: {
    type: "website",
    locale: "ko_KR",
    url: siteConfig.url,
    title: "Jell, 앱과 웹과 3D와 게임을 만드는 풀스택 개발자",
    description: siteConfig.description,
    siteName: siteConfig.name,
  },
  twitter: {
    card: "summary_large_image",
    title: siteConfig.name,
    description: siteConfig.description,
    creator: "@jellive",
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-video-preview": -1,
      "max-image-preview": "large",
      "max-snippet": -1,
    },
  },
  manifest: "/site.webmanifest",
  alternates: {
    canonical: siteConfig.url,
  },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#8ec9ea" },
    { media: "(prefers-color-scheme: dark)", color: "#142036" },
  ],
  width: "device-width",
  initialScale: 1,
  maximumScale: 5,
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="ko"
      className={FACES}
      data-scroll-behavior="smooth"
      suppressHydrationWarning
    >
      <body className="antialiased">
        <ThemeProvider>{children}</ThemeProvider>
        <Script
          src="https://umami.jell.kr/script.js"
          data-website-id="f208ade9-555e-48ee-a607-52bd3451f0ea"
          strategy="afterInteractive"
          defer
        />
      </body>
    </html>
  );
}
