import { defineTheme } from "@hyper-elements/react";

/** ReproPack's report brand: restrained, neutral, one accent. Shared by all four templates. */
export const COLORS = {
  ink: "#14181f",
  body: "#2b323d",
  muted: "#586172",
  rule: "#d9dde4",
  panel: "#f4f6f9",
  page: "#ffffff",
  accent: "#1f4fd8",
  accentSoft: "#e8eefc",
  critical: "#b4231a",
  high: "#c2410c",
  medium: "#8a5a00",
  low: "#245d9f",
  info: "#4a5568",
} as const;

export const SEVERITY_COLOR: Record<string, string> = {
  critical: COLORS.critical,
  high: COLORS.high,
  medium: COLORS.medium,
  low: COLORS.low,
  info: COLORS.info,
};

export const FONT_SANS = "Inter, Arial, sans-serif";
export const FONT_MONO = "JetBrains Mono, Courier New, monospace";

export const brandTheme = defineTheme({
  colors: { background: COLORS.page, foreground: COLORS.body, primary: COLORS.accent, primaryForeground: "#ffffff", border: COLORS.rule, muted: COLORS.muted },
  fonts: { body: FONT_SANS, heading: FONT_SANS },
  fontSizes: { body: 15 },
  lineHeights: { body: 1.55 },
  elements: {
    Heading: {
      color: COLORS.ink,
      fontWeight: 700,
      by: {
        level: {
          1: { fontSize: 26, lineHeight: 1.2, mobile: { fontSize: 22 } },
          2: { fontSize: 18, lineHeight: 1.3 },
          3: { fontSize: 15, lineHeight: 1.35 },
        },
      },
    },
    Button: { borderRadius: 4, fontWeight: 600 },
  },
  styles: {
    // Named styles shared by every root: the same look in the Email, Page, Document and Canvas.
    panel: { backgroundColor: COLORS.panel, border: { width: 1, style: "solid", color: COLORS.rule }, borderRadius: 4 },
    callout: { backgroundColor: COLORS.accentSoft, borderRadius: 4 },
    label: { fontSize: 14, fontWeight: 600, color: COLORS.muted },
  },
});

// Register the theme so every token and named style is type-checked in every template.
declare module "@hyper-elements/react" {
  interface Register {
    theme: typeof brandTheme;
  }
}

export const SEVERITY_LABEL: Record<string, string> = {
  critical: "Critical",
  high: "High",
  medium: "Medium",
  low: "Low",
  info: "Informational",
};
