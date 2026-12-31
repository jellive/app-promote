import { test, expect } from "@playwright/test";

test.describe("상가 건물", () => {
  test("간판을 누르면 안내문이 열리고, Esc 로 닫으면 초점이 돌아온다", async ({
    page,
  }) => {
    await page.goto("/");
    await expect(page).toHaveTitle(/Jell/);
    const sign = page.locator("#shop-cookting");
    const notice = page.getByRole("region", { name: "쿡팅 안내문" });

    await sign.click();
    await expect(notice).toBeInViewport();
    await expect(sign).toHaveAttribute("aria-expanded", "true");
    await expect(page).toHaveURL("/");

    await page.keyboard.press("Escape");
    await expect(notice).toHaveCount(0);
    await expect(sign).toBeFocused();
  });

  test("안내문에서 상세 화면으로 들어간다", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("link", { name: /^Dev Utils Hub/ }).click();
    await page.getByRole("link", { name: "Dev Utils Hub 자세히 읽기" }).click();
    await expect(page).toHaveURL("/projects/dev-utils-hub");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(
      "Dev Utils Hub",
    );
  });

  test("휴대폰은 1층부터, 넓은 화면은 4층부터 보인다", async ({ page }) => {
    await page.goto("/");
    const top = async (name: RegExp) =>
      (await page.getByRole("link", { name }).boundingBox())!.y;
    const isPhone = page.viewportSize()!.width <= 820;
    const first = await top(/^쿡팅/);
    const fourth = await top(/^빈자리/);
    expect(first < fourth).toBe(isPhone);
  });

  test("낮밤 단추가 화면을 바꾸고 다음 방문에도 남는다", async ({ page }) => {
    await page.emulateMedia({ colorScheme: "light" });
    await page.goto("/");
    await page.getByRole("button", { name: "해 지기" }).click();
    await expect(page.locator("html")).toHaveClass(/dark/);
    await page.goto("/resume");
    await expect(page.getByRole("button", { name: "해 뜨기" })).toBeVisible();
  });

  test("옛 주소 #skills 는 이력서의 기술로 간다", async ({ page }) => {
    await page.goto("/#skills");
    await expect(page).toHaveURL("/resume#skills");
    await expect(page.locator("#skills")).toBeInViewport();
  });

  test("옛 주소 #contact 는 문의 양식으로 간다", async ({ page }) => {
    await page.goto("/#contact");
    await expect(page.locator("#contact")).toBeInViewport();
  });
});

test.describe("자바스크립트 없이", () => {
  test.use({ javaScriptEnabled: false });

  test("간판은 상세 화면으로 가는 링크다", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("link", { name: /^쿡팅/ }).click();
    await expect(page).toHaveURL("/projects/cookting");
  });
});

test("밤에 뽑아도 이력서는 흰 종이에 검은 글씨다", async ({ page }) => {
  await page.emulateMedia({ media: "print", colorScheme: "dark" });
  await page.goto("/resume");
  await expect(page.locator("html")).toHaveClass(/dark/);
  await expect(page.locator("body")).toHaveCSS(
    "background-color",
    "rgb(255, 255, 255)",
  );
  await expect(page.getByTestId("summary-section")).toHaveCSS(
    "color",
    "rgb(21, 25, 28)",
  );
  await expect(page.getByRole("contentinfo")).toBeHidden();
});

for (const path of ["/", "/projects/jellhub", "/resume", "/privacy", "/없음"]) {
  test(`${path} 는 가로로 넘치지 않는다`, async ({ page }) => {
    await page.goto(path);
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth - innerWidth,
      ),
    ).toBeLessThanOrEqual(0);
  });
}
