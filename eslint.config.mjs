import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

export default defineConfig([
  ...nextVitals,
  ...nextTs,
  globalIgnores([
    ".next/**",
    "out/**",
    "build/**",
    "coverage/**",
    "playwright-report/**",
    "test-results/**",
    "next-env.d.ts",
    ".pnp.*",
    ".yarn/**",
    // 모델이 쓴 답과 그 공개 사본(three 배포본 포함)은 측정 기록이라 고치지 않는다
    "lab/floorplan/runs/**",
    "public/lab-static/**",
  ]),
]);
