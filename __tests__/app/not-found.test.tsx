import { render, screen } from "@testing-library/react";
import NotFound from "@/app/not-found";

it("없는 주소에서도 건물과 대표작으로 갈 수 있다", () => {
  render(<NotFound />);
  expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(
    "빈 가게",
  );
  const hrefs = screen
    .getAllByRole("link")
    .map((link) => link.getAttribute("href"));
  expect(hrefs).toEqual(
    expect.arrayContaining([
      "/#projects",
      "/projects/cookting",
      "/projects/model-lab",
      "/projects/last-boss",
    ]),
  );
});
