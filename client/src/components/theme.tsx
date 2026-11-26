import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { trpc } from "@/_core/trpc";

type Theme = "light" | "dark";

const ThemeContext = createContext<{ theme: Theme; setTheme: (t: Theme) => void; toggle: () => void } | null>(null);

const STORAGE_KEY = "daygrid.theme";

function readInitial(): Theme {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored === "light" || stored === "dark") return stored;
  } catch {
    /* private mode — fall through to the system preference */
  }
  return window.matchMedia?.("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

/**
 * Theme lives in two places on purpose: localStorage so the very first paint is
 * correct before any request resolves, and the user's settings row so the choice
 * follows them to another device. The server value wins once it arrives.
 */
export function ThemeProvider({ children }: { children: ReactNode }) {
  const [theme, setThemeState] = useState<Theme>(readInitial);
  const settings = trpc.settings.get.useQuery(undefined, { retry: false });
  const update = trpc.settings.update.useMutation();
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle("dark", theme === "dark");
    root.style.colorScheme = theme;
    try {
      localStorage.setItem(STORAGE_KEY, theme);
    } catch {
      /* ignore */
    }
  }, [theme]);

  // Adopt the saved preference once, then stop overriding local changes.
  useEffect(() => {
    if (hydrated || !settings.data) return;
    if (settings.data.theme === "light" || settings.data.theme === "dark") {
      setThemeState(settings.data.theme);
    }
    setHydrated(true);
  }, [settings.data, hydrated]);

  const setTheme = useCallback(
    (t: Theme) => {
      setThemeState(t);
      setHydrated(true);
      update.mutate({ theme: t });
    },
    [update],
  );

  const value = useMemo(
    () => ({ theme, setTheme, toggle: () => setTheme(theme === "dark" ? "light" : "dark") }),
    [theme, setTheme],
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme() {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error("useTheme must be used within <ThemeProvider>");
  return ctx;
}
