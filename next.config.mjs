import bundleAnalyzer from "@next/bundle-analyzer";
import { LAB_HEADERS } from "./lab/floorplan/headers.mjs";

const withBundleAnalyzer = bundleAnalyzer({
  enabled: process.env.ANALYZE === "true",
});

/** @type {import('next').NextConfig} */
const nextConfig = {
  // PnP 에는 node_modules 가 없어, next dev 가 만드는 AGENTS.md 의 안내가 맞지 않는다
  agentRules: false,

  images: {
    // Enable modern image formats for better compression
    formats: ["image/webp", "image/avif"],

    // Responsive breakpoints for srcset generation
    deviceSizes: [640, 750, 828, 1080, 1200, 1920],
    imageSizes: [16, 32, 48, 64, 96, 128, 256, 384],

    // Cache optimized images for 1 year
    minimumCacheTTL: 31536000,

    // Disable static image imports optimization for local images
    // This allows blur placeholders to work with dynamic paths
    dangerouslyAllowSVG: true,
    contentDispositionType: "attachment",
    contentSecurityPolicy: "default-src 'self'; script-src 'none'; sandbox;",
  },

  // Performance optimizations
  compiler: {
    // Remove console.log in production (except console.error)
    removeConsole:
      process.env.NODE_ENV === "production"
        ? {
            exclude: ["error", "warn"],
          }
        : false,
  },

  async headers() {
    return [
      {
        source: "/fonts/:path*",
        headers: [
          {
            key: "Cache-Control",
            value: "public, max-age=31536000, immutable",
          },
        ],
      },
      {
        // `:path*` 는 하위 경로가 없는 주소도 잡는다. 페이지 /lab/* 이 격리되지 않게 정적 파일은 /lab-static/ 에 둔다.
        source: "/lab-static/:path*",
        headers: Object.entries(LAB_HEADERS).map(([key, value]) => ({
          key,
          value,
        })),
      },
      {
        // 3D 화면(iframe) 안의 모델 코드가 자기 화면을 바깥 주소로 옮기지 못하게 한다
        source: "/lab/:path*",
        headers: [
          { key: "Content-Security-Policy", value: "frame-src 'self'" },
        ],
      },
    ];
  },

  // Experimental features for better performance
  experimental: {
    // agentRules 와 따로 노는 스위치다. 켜 두면 next dev 가 AGENTS.md 를 다시 만든다
    agentUpgrade: false,

    // Enable optimized package imports — tree-shake icon/component libraries
    // so only the named exports that are actually imported get bundled.
    optimizePackageImports: [
      "lucide-react",
      "@radix-ui/react-slot",
      "next-themes",
    ],
  },
};

export default withBundleAnalyzer(nextConfig);
