import { useEffect } from "react";
import { ThemeProvider as NextThemesProvider } from "next-themes";
import type { ThemeProviderProps } from "next-themes";

import { syncThemeColor } from "./theme-color";

function ThemeProvider({ children, ...props }: ThemeProviderProps) {
  // The browser chrome follows the app's theme (theme-color.ts).
  useEffect(syncThemeColor, []);

  return (
    <NextThemesProvider attribute="class" defaultTheme="system" enableSystem {...props}>
      {children}
    </NextThemesProvider>
  );
}

export { ThemeProvider };
