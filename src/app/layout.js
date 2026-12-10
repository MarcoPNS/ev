import { Geist } from "next/font/google";
import CssBaseline from "@mui/material/CssBaseline";
import Container from "@mui/material/Container";
import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import Link from "@mui/material/Link";
import AppBar from "@mui/material/AppBar";
import Toolbar from "@mui/material/Toolbar";
import Image from "next/image";
import ThemeProviderClient from "./ThemeProviderClient";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

export const metadata = {
  title: "EV-Ladepreis-Vergleich",
  description: "Ladepreise von EV-Anbietern nach Fahrleistung, AC-/DC-Anteil und Roaming vergleichen.",
};

export const viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#ffffff" },
    { media: "(prefers-color-scheme: dark)", color: "#121212" },
  ],
};

export default function RootLayout({ children }) {
  return (
    <html lang="de">
      <body className={geistSans.variable}>
        <ThemeProviderClient>
          <a href="#main-content" className="skip-link">
            Zum Inhalt springen
          </a>
          <CssBaseline />
          <AppBar position="static" color="default" elevation={0} sx={{ borderBottom: 1, borderColor: "divider", mb: 3 }}>
            <Toolbar sx={{ minHeight: 64, display: "flex", alignItems: "center", justifyContent: "flex-start", gap: 2 }}>
              <Link href="https://camefrom.space" underline="none" sx={{ display: "flex", alignItems: "center" }}>
                <Box className="logo-plate" sx={{ display: "flex", alignItems: "center" }}>
                  <Image src="/camefromspace-logo.svg" alt="camefrom.space" width={93} height={43} priority />
                </Box>
              </Link>
              <Typography component="div" variant="subtitle1" color="text.secondary" sx={{ ml: 2, fontWeight: 500, flexGrow: 1 }}>
                EV-Ladepreise im Vergleich
              </Typography>
            </Toolbar>
          </AppBar>
          <Container component="main" id="main-content" tabIndex={-1} maxWidth="lg" disableGutters>
            {children}
          </Container>
          <Box
            component="footer"
            sx={{ mt: 5, py: 3, textAlign: "center", bgcolor: "action.hover", borderTop: 1, borderColor: "divider" }}
          >
            <Typography variant="body2" color="text.secondary">
              Alle Preise können sich ändern. Es wird keine Gewähr für die Richtigkeit und Aktualität der Angaben übernommen.
            </Typography>
            <Box sx={{ mt: 1 }}>
              <Link href="/imprint" color="text.primary" sx={{ mr: 2 }}>Impressum</Link>
              <Link href="/privacy" color="text.primary">Datenschutz</Link>
            </Box>
          </Box>
        </ThemeProviderClient>
      </body>
    </html>
  );
}
