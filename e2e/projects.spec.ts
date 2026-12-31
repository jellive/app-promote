import { test, expect } from "@playwright/test";
import { projectsData } from "../data/projects";
import { getShop } from "../data/shops";

test.describe("프로젝트 상세 화면", () => {
  for (const { id, name } of projectsData) {
    test(`/projects/${id}`, async ({ page }) => {
      const response = await page.goto(`/projects/${id}`);
      expect(response?.status()).toBe(200);
      await expect(page.getByRole("heading", { level: 1 })).toHaveText(
        getShop(id)!.name,
      );
      await expect(page.locator("body")).toContainText(name);
    });
  }

  test("구조 그림이 그려진다", async ({ page }) => {
    await page.goto("/projects/jellhub");
    await expect(
      page.getByRole("group", { name: "구조 그림" }).locator("svg"),
    ).toBeVisible();
  });

  test("없는 프로젝트는 404 이고 건물로 돌아갈 수 있다", async ({ page }) => {
    const response = await page.goto("/projects/nope");
    expect(response?.status()).toBe(404);
    await page
      .getByRole("contentinfo")
      .getByRole("link", { name: "건물로 돌아가기" })
      .click();
    await expect(page).toHaveURL("/#projects");
  });

  test("Jell Arcade 를 열고 닫으면 초점이 단추로 돌아온다", async ({
    page,
  }) => {
    await page.route("https://arcade.jell.kr/**", (route) =>
      route.fulfill({ contentType: "text/html; charset=utf-8", body: "게임" }),
    );
    await page.goto("/projects/jell-arcade");
    const play = page.getByRole("button", { name: "여기서 해 보기" });
    const game = page.getByRole("dialog", { name: "Jell Arcade" });

    await play.click();
    await expect(game.frameLocator("iframe").locator("body")).toHaveText(
      "게임",
    );
    await game.getByRole("button", { name: "닫기" }).click();
    await expect(game).toHaveCount(0);
    await expect(play).toBeFocused();

    await play.click();
    await page.keyboard.press("Escape");
    await expect(game).toHaveCount(0);
  });
});
