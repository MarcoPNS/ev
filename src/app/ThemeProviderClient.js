"use client";

import { useMemo } from "react";
import { createTheme, ThemeProvider, useMediaQuery } from "@mui/material";

export default function ThemeProviderClient({ children }) {
  const prefersDark = useMediaQuery("(prefers-color-scheme: dark)");
  const theme = useMemo(
    () =>
      createTheme({
        palette: {
          mode: prefersDark ? "dark" : "light",
        },
        typography: {
          fontFamily: "var(--font-geist-sans), Arial, Helvetica, sans-serif",
          button: {
            textTransform: "none",
          },
        },
      }),
    [prefersDark],
  );

  return <ThemeProvider theme={theme}>{children}</ThemeProvider>;
}
