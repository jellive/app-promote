import { render, screen } from "@testing-library/react";
import { userEvent } from "@testing-library/user-event";
import { NightSwitch } from "@/components/building/night-switch";
import { ThemeProvider } from "@/providers/theme-provider";

const show = (isDark: boolean) => {
  jest.mocked(window.matchMedia).mockImplementation(
    (query) =>
      ({
        matches: isDark && query.includes("dark"),
        media: query,
        addListener: jest.fn(),
        removeListener: jest.fn(),
        addEventListener: jest.fn(),
        removeEventListener: jest.fn(),
      }) as never,
  );
  render(
    <ThemeProvider>
      <NightSwitch />
    </ThemeProvider>,
  );
};

const html = document.documentElement;

beforeEach(() => {
  localStorage.clear();
  html.className = "";
});

describe("해 지기 단추", () => {
  it.each([
    [false, "light", "dark"],
    [true, "dark", "light"],
  ])(
    "처음은 기기 설정(어두움 %s)을 따르고, 누르면 바뀐다",
    async (isDark, from, to) => {
      show(isDark);
      expect(html).toHaveClass(from);
      await userEvent.click(screen.getByRole("button"));
      expect(html).toHaveClass(to);
      expect(localStorage.getItem("theme")).toBe(to);
    },
  );
});
