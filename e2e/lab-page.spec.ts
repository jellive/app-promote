import { test, expect, type Page } from "@playwright/test";

// data/lab/floorplan.json(lab/floorplan/publish.mjs 가 만든다)이 있어야 페이지가 열린다

const overflow = (page: Page) =>
  page.evaluate(
    () =>
      document.documentElement.scrollWidth -
      document.documentElement.clientWidth,
  );

test("모델 코드가 3D 화면을 바깥 주소로 옮기지 못한다", async ({ page }) => {
  let escapes = 0;
  await page.route("https://outside.example/**", (route) => {
    escapes++;
    return route.fulfill({ contentType: "text/html", body: "바깥" });
  });
  await page.route("**/runs/**/scene.js", async (route) =>
    route.fulfill({
      response: await route.fetch(),
      body: `export function createScene() { location.href = "https://outside.example/"; }`,
    }),
  );
  await page.goto("/lab/floorplan");
  await page.getByRole("button", { name: "3D 로 걸어 보기" }).click();
  // 준비됐다는 말이 10초 동안 없으면 뜬다. 그때면 옮겨 가기는 이미 끝났다.
  await expect(page.getByTestId("viewer-fallback")).toBeVisible({
    timeout: 15_000,
  });
  expect(escapes).toBe(0);
});

for (const [width, height] of [
  [1440, 900],
  [393, 852],
]) {
  test.describe(`폭 ${width}`, () => {
    test.use({ viewport: { width, height } });

    test("가로로 넘치지 않는다", async ({ page }) => {
      await page.goto("/lab/floorplan");
      await expect(
        page.getByRole("heading", { level: 1, name: /3D 방 만들기/ }),
      ).toBeVisible();
      expect(await overflow(page)).toBe(0);
    });

    test("눌러서 3D 방을 열고 걷는다", async ({ page }) => {
      // 리눅스 헤드리스에서는 누르면 마우스가 붙잡혀 그 뒤의 클릭이 페이지의 단추로 가지 않는다.
      // 사람은 Esc 로 푼다. 붙잡기는 lab-viewer.spec.ts 가 온전한 크로미움으로 본다.
      await page.addInitScript(() => {
        Reflect.deleteProperty(Element.prototype, "requestPointerLock");
      });
      await page.goto("/lab/floorplan");
      await expect(page.locator("iframe")).toHaveCount(0);
      const models = page.getByRole("group", { name: "모델" });
      await models.getByRole("button", { name: "정답" }).click();
      await page.getByRole("button", { name: "3D 로 걸어 보기" }).click();

      const iframe = page.locator("iframe");
      await expect(iframe).toHaveCount(1);
      const frame = page.frameLocator("iframe");
      const body = frame.locator("body");
      await expect(body).toHaveAttribute("data-state", "ready");
      await expect(
        page.getByRole("button", { name: "정답 선" }),
      ).toBeEnabled();
      await iframe.scrollIntoViewIfNeeded();
      const from = await body.getAttribute("data-pose");

      // 누르고 있는 동안 걷는다. 화살표 단추는 터치 기기에만 보인다.
      await frame.locator("canvas").click();
      const forward = frame.locator('#pad [data-key="KeyW"]');
      if (await forward.isVisible()) {
        await forward.hover();
        await page.mouse.down();
      } else {
        await page.keyboard.down("KeyW");
      }
      await expect.poll(() => body.getAttribute("data-pose")).not.toBe(from);
      await page.mouse.up();
      await page.keyboard.up("KeyW");

      await page.getByRole("button", { name: "위에서 보기" }).click();
      await expect(body).toHaveAttribute("data-view", "top");
      expect(await overflow(page)).toBe(0);

      // 모델의 성공 여부에 기대지 않게 다른 도면의 정답으로 바꾼다
      await page
        .getByRole("group", { name: "도면" })
        .getByRole("button", { name: "도면 2" })
        .click();
      await expect(iframe).toHaveCount(1);
      await expect(body).toHaveAttribute("data-state", "ready");
    });
  });
}
