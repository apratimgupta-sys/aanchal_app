import type { Config } from "tailwindcss";

export default {
  darkMode: ["class"],
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      // One family across both scripts: Plex Sans for Latin, Plex Sans Devanagari
      // for Hindi, each with a real fallback. Devanagari Plex also carries Latin,
      // so it is the face that renders if only it has loaded.
      fontFamily: {
        sans: [
          '"IBM Plex Sans"',
          '"IBM Plex Sans Devanagari"',
          "ui-sans-serif",
          "system-ui",
          "-apple-system",
          '"Segoe UI"',
          '"Noto Sans Devanagari"',
          "Roboto",
          "sans-serif",
        ],
        // The redesign's faces. None has Devanagari, so Hindi falls to Plex in every stack.
        display: ['"Plus Jakarta Sans"', '"IBM Plex Sans Devanagari"', "ui-sans-serif", "system-ui", '"Noto Sans Devanagari"', "sans-serif"],
        label: ["Inter", '"IBM Plex Sans Devanagari"', "ui-sans-serif", "system-ui", '"Noto Sans Devanagari"', "sans-serif"],
        action: ["Outfit", '"IBM Plex Sans Devanagari"', "ui-sans-serif", "system-ui", '"Noto Sans Devanagari"', "sans-serif"],
        mono: ['"IBM Plex Mono"', "ui-monospace", "SFMono-Regular", "Menlo", "Consolas", "monospace"],
      },
      // Devanagari matras need more room than Latin; the default scale clips them.
      lineHeight: { body: "1.6", help: "1.5", heading: "1.4" },
      colors: {
        border: "hsl(var(--border))",
        input: "hsl(var(--input))",
        ring: "hsl(var(--ring))",
        background: "hsl(var(--background))",
        foreground: "hsl(var(--foreground))",
        primary: {
          DEFAULT: "hsl(var(--primary))",
          foreground: "hsl(var(--primary-foreground))",
        },
        secondary: {
          DEFAULT: "hsl(var(--secondary))",
          foreground: "hsl(var(--secondary-foreground))",
        },
        muted: {
          DEFAULT: "hsl(var(--muted))",
          foreground: "hsl(var(--muted-foreground))",
        },
        accent: {
          DEFAULT: "hsl(var(--accent))",
          foreground: "hsl(var(--accent-foreground))",
        },
        destructive: {
          DEFAULT: "hsl(var(--destructive))",
          foreground: "hsl(var(--destructive-foreground))",
        },
        success: {
          DEFAULT: "hsl(var(--success))",
          foreground: "hsl(var(--success-foreground))",
        },
        warning: {
          DEFAULT: "hsl(var(--warning))",
          foreground: "hsl(var(--warning-foreground))",
        },
        chart: {
          1: "hsl(var(--chart-1))",
          2: "hsl(var(--chart-2))",
        },
        ward: {
          1: "hsl(var(--ward-1))",
          2: "hsl(var(--ward-2))",
          3: "hsl(var(--ward-3))",
        },
        brand: {
          DEFAULT: "hsl(var(--brand))",
          deep: "hsl(var(--brand-deep))",
          panel: "hsl(var(--brand-panel))",
          ink: "hsl(var(--brand-ink))",
          label: "hsl(var(--brand-label))",
          surface: "hsl(var(--brand-surface))",
          field: "hsl(var(--brand-field))",
          line: "hsl(var(--brand-line))",
          bright: "hsl(var(--brand-bright))",
          night: "hsl(var(--brand-night))",
          tide: "hsl(var(--brand-tide))",
          muted: "hsl(var(--brand-muted))",
          box: "hsl(var(--brand-box))",
          rule: "hsl(var(--brand-rule))",
          locked: "hsl(var(--brand-locked))",
          tint: "hsl(var(--brand-tint))",
          sky: "hsl(var(--brand-sky))",
          chip: "hsl(var(--brand-chip))",
          ok: "hsl(var(--brand-ok))",
          "ok-soft": "hsl(var(--brand-ok-soft))",
          wait: "hsl(var(--brand-wait))",
          "wait-soft": "hsl(var(--brand-wait-soft))",
          mark: "hsl(var(--brand-mark))",
        },
        card: {
          DEFAULT: "hsl(var(--card))",
          foreground: "hsl(var(--card-foreground))",
        },
      },
      borderRadius: {
        lg: "var(--radius)",
        md: "calc(var(--radius) - 2px)",
        sm: "calc(var(--radius) - 4px)",
      },
    },
  },
  plugins: [],
} satisfies Config;
