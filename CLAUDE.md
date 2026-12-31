# app-promote — Claude Code workflow guide

## Stack

- **Next.js 16** (App Router). `dev`·`build` 는 `--webpack` 으로 돈다 — Turbopack 은 Yarn PnP 를 지원하지 않는다
- **Yarn 4.19.0 with PnP** (`nodeLinker: pnp`)
- **TypeScript 6** — 7 은 typescript-eslint 가 아직 받지 않는다(`<6.1.0`)
- **Tailwind CSS 4** — 색·글꼴·화면 폭 토큰과 간판·벽돌·창 유틸리티는 `app/globals.css` 에 있다
- **Vercel** auto-deploy on main push (~30s TTFB after push)

## ⚠️ Scope-leak prevention (verified twice in commit history)

`git add <file>` 전에 반드시:

```bash
git diff --stat              # unstaged 전체 변경 라인 수
git diff path/to/file        # 의도한 파일의 unstaged 부분
git add path/to/file
git diff --cached --stat     # staged 라인 수
git diff --cached            # staged 실제 diff
```

**왜**: `data/projects.ts`, `tsconfig.json`, `.pnp.cjs` 등 큰 파일은 이전 세션의 unstaged 변경을 보유하기 쉬움. `git add data/projects.ts` 해도 그 파일의 모든 unstaged hunk가 함께 staged됨. commit 메시지가 의도와 불일치하는 history가 만들어진다.

**과거 사례**:

- `d50637e` (jell-arcade #25 추가) — JellHub v1→v2 description rewrite 함께 묶임 (+307/-27)
- `a108df4` (arcade-embed component) — `.pnp.cjs` mode change + `tsconfig.json` reformat 함께 묶임 (4 files / 894+847)

## Yarn PnP — 직접 tsc 호출 금지

Yarn 4 PnP는 `node node_modules/typescript/bin/tsc` 호출 시 PnP loader가 .pnp.cjs를 touch할 수 있음. 항상 `yarn` 래퍼 사용:

```bash
yarn type-check    # not: ./node_modules/typescript/bin/tsc --noEmit
yarn lint          # not: ./node_modules/.bin/eslint
yarn test          # not: ./node_modules/.bin/vitest
```

## 주요 패턴

- **Project data**: `data/projects.ts` (single source of truth, 34 entries)
- **상가 건물**: 첫 화면은 `data/shops.ts` 하나로 그린다(층·간판 색·글꼴·크기·창·임대). 프로젝트를 더하면 여기에도 가게를 하나 더한다 — `__tests__/data/shops.test.ts` 가 빠진 것을 잡는다
- **글꼴**: `app/fonts` 에는 화면에 쓰는 글자만 들어 있다. 글을 고친 뒤 `yarn node scripts/build-fonts.mjs` 를 다시 돌린다 — `__tests__/fonts.test.tsx` 가 빠진 글자를 잡는다
- **안쪽 화면**: `components/building/inside.tsx` 틀에 간판(`big-sign.tsx`)을 걸고 그 아래에 글을 놓는다
- **Project detail page**: `app/projects/[id]/page.tsx` — SSG로 빌드, `[id]`별 static path 생성
- **Client components**: 명시적 `"use client"`. 예: `components/arcade-embed.tsx`
- **screenshot 추가 시**: `public/app-screenshot/`에 webp 저장 + 데이터 entry의 `screenshots` 필드 활용(첫 그림이 안내문에 나온다)

## 배포

- `git push origin main` → Vercel auto-deploy
- 1-2분 후 https://app.jell.kr 갱신
- Vercel cache stale 시 empty commit으로 cache bust
