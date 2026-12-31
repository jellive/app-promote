"use client";

import * as React from "react";
import { Moon, Sun } from "lucide-react";
import { useTheme } from "next-themes";
import { Button } from "@/components/ui/button";

const subscribeNothing = () => () => {};

/**
 * Theme toggle button component
 * Toggles between light and dark themes
 */
export function ThemeToggle() {
  const { theme, setTheme, resolvedTheme } = useTheme();
  // 서버는 테마를 모른다. 서버와 첫 그림이 같아야 하므로 브라우저에서 붙은 뒤에만 테마를 읽는다.
  const mounted = React.useSyncExternalStore(
    subscribeNothing,
    () => true,
    () => false,
  );

  const toggleTheme = () => {
    const currentTheme = resolvedTheme || theme;
    setTheme(currentTheme === "dark" ? "light" : "dark");
  };

  if (!mounted) {
    return (
      <Button variant="ghost" size="icon" aria-label="Toggle theme">
        <Sun className="h-5 w-5" />
      </Button>
    );
  }

  const isDark = resolvedTheme === "dark";

  return (
    <Button
      variant="ghost"
      size="icon"
      onClick={toggleTheme}
      aria-label={isDark ? "Switch to light mode" : "Switch to dark mode"}
    >
      {isDark ? (
        <Sun className="h-5 w-5 transition-transform" />
      ) : (
        <Moon className="h-5 w-5 transition-transform" />
      )}
    </Button>
  );
}
