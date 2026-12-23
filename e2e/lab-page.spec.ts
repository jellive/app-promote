import { test, expect, type Page } from "@playwright/test";

// data/lab/floorplan.json(lab/floorplan/publish.mjs 가 만든다)이 있어야 페이지가 열린다

const overflow = (page: Page) =>
  page.evaluate(
    () =>
      document.documentElement.scrollWidth -
      document.documentElement.clientWidth,
  );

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
