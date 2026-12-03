import { defineConfig } from "@pandacss/dev";

export default defineConfig({
  preflight: true,
  include: ["./src/**/*.{ts,tsx,js,jsx}"],
  exclude: [],
  outdir: "src/styled-system",
  importMap: "~/styled-system",
  jsxFramework: "react",
  theme: {
    extend: {
      tokens: {
        fonts: {
          sans: {
            value: '"Noto Sans JP", "Noto Sans", system-ui, -apple-system, sans-serif',
          },
          mono: {
            value: '"Noto Sans Mono", ui-monospace, SFMono-Regular, monospace',
          },
        },
        colors: {
          // ブランドカラー（アプリに合わせて変更する）
          primary: {
            50: { value: "#ecfaf2" },
            100: { value: "#d2f3e0" },
            200: { value: "#a8e6c4" },
            300: { value: "#72d3a1" },
            400: { value: "#3dbb7d" },
            500: { value: "#1ea064" },
            600: { value: "#148552" },
            700: { value: "#116a43" },
            800: { value: "#105537" },
            900: { value: "#0e462f" },
            950: { value: "#06281a" },
          },
          // アクセントカラー（注意喚起などに使う）
          accent: {
            50: { value: "#fff8e6" },
            100: { value: "#ffedbf" },
            300: { value: "#ffd060" },
            500: { value: "#f5a524" },
            700: { value: "#a8620a" },
            900: { value: "#5c3405" },
          },
          neutral: {
            0: { value: "#ffffff" },
            50: { value: "#f6f7f4" },
            100: { value: "#eef0ec" },
            150: { value: "#e7eae5" },
            200: { value: "#dde1db" },
            300: { value: "#c9cec7" },
            400: { value: "#a2a9a4" },
            450: { value: "#8a918c" },
            500: { value: "#666e69" },
            600: { value: "#4d5651" },
            700: { value: "#3a423e" },
            750: { value: "#2c3430" },
            800: { value: "#232a27" },
            850: { value: "#1b211e" },
            900: { value: "#151a18" },
            950: { value: "#0e1210" },
          },
        },
        spacing: {
          "1x": { value: "8px" },
          "2x": { value: "16px" },
          "3x": { value: "24px" },
          "4x": { value: "32px" },
          "5x": { value: "40px" },
          "6x": { value: "48px" },
          "7x": { value: "56px" },
          "8x": { value: "64px" },
          "9x": { value: "72px" },
          "10x": { value: "80px" },
          "11x": { value: "88px" },
          "12x": { value: "96px" },
        },
        radii: {
          none: { value: "0" },
          sm: { value: "8px" },
          md: { value: "12px" },
          lg: { value: "16px" },
          xl: { value: "24px" },
          "2xl": { value: "32px" },
          full: { value: "9999px" },
        },
        shadows: {
          "1": { value: "0 1px 2px 0 rgba(16, 24, 20, 0.05)" },
          "2": {
            value: "0 1px 3px 0 rgba(16, 24, 20, 0.08), 0 1px 2px -1px rgba(16, 24, 20, 0.06)",
          },
          "3": {
            value: "0 4px 12px -2px rgba(16, 24, 20, 0.08), 0 2px 4px -2px rgba(16, 24, 20, 0.06)",
          },
          "4": {
            value: "0 12px 24px -6px rgba(16, 24, 20, 0.14), 0 4px 8px -4px rgba(16, 24, 20, 0.08)",
          },
          "5": {
            value:
              "0 20px 32px -8px rgba(16, 24, 20, 0.16), 0 8px 12px -6px rgba(16, 24, 20, 0.08)",
          },
          "6": { value: "0 25px 50px -12px rgba(16, 24, 20, 0.3)" },
          "7": { value: "0 35px 60px -15px rgba(0, 0, 0, 0.3)" },
          "8": { value: "0 45px 100px -20px rgba(0, 0, 0, 0.35)" },
          overlay: { value: "0 0 0 9999px rgba(0, 0, 0, 0.4)" },
        },
        durations: {
          fast: { value: "120ms" },
          normal: { value: "200ms" },
          slow: { value: "320ms" },
        },
        easings: {
          // iOS のシートに近い、減速の強いカーブ
          emphasized: { value: "cubic-bezier(0.32, 0.72, 0, 1)" },
          standard: { value: "cubic-bezier(0.2, 0, 0, 1)" },
        },
      },
      // 端末のダークモード設定に追従する（_osDark）
      semanticTokens: {
        colors: {
          bg: {
            canvas: { value: { base: "{colors.neutral.50}", _osDark: "{colors.neutral.950}" } },
            surface: { value: { base: "{colors.neutral.0}", _osDark: "{colors.neutral.900}" } },
            raised: { value: { base: "{colors.neutral.0}", _osDark: "{colors.neutral.850}" } },
            subtle: { value: { base: "{colors.neutral.50}", _osDark: "{colors.neutral.850}" } },
            muted: { value: { base: "{colors.neutral.100}", _osDark: "{colors.neutral.800}" } },
            pressed: { value: { base: "{colors.neutral.150}", _osDark: "{colors.neutral.750}" } },
            emphasis: { value: { base: "{colors.neutral.700}", _osDark: "{colors.neutral.300}" } },
            inverse: { value: { base: "{colors.neutral.850}", _osDark: "{colors.neutral.150}" } },
            overlay: { value: { base: "rgba(14, 18, 16, 0.45)", _osDark: "rgba(0, 0, 0, 0.6)" } },
            glass: {
              value: { base: "rgba(246, 247, 244, 0.82)", _osDark: "rgba(14, 18, 16, 0.82)" },
            },
            primary: {
              DEFAULT: { value: "{colors.primary.600}" },
              hover: { value: { base: "{colors.primary.700}", _osDark: "{colors.primary.500}" } },
              subtle: {
                value: { base: "{colors.primary.50}", _osDark: "rgba(30, 160, 100, 0.16)" },
              },
              muted: {
                value: { base: "{colors.primary.100}", _osDark: "rgba(30, 160, 100, 0.26)" },
              },
            },
            accent: {
              DEFAULT: { value: "{colors.accent.500}" },
              subtle: {
                value: { base: "{colors.accent.50}", _osDark: "rgba(245, 165, 36, 0.14)" },
              },
            },
            // ホームの資産カード（アプリの顔になる面）
            hero: { value: { base: "{colors.primary.800}", _osDark: "#0f3a28" } },
          },
          text: {
            primary: { value: { base: "{colors.neutral.900}", _osDark: "{colors.neutral.100}" } },
            secondary: { value: { base: "{colors.neutral.600}", _osDark: "{colors.neutral.300}" } },
            tertiary: { value: { base: "{colors.neutral.500}", _osDark: "{colors.neutral.400}" } },
            disabled: { value: { base: "{colors.neutral.400}", _osDark: "{colors.neutral.600}" } },
            inverse: { value: { base: "{colors.neutral.0}", _osDark: "{colors.neutral.950}" } },
            onPrimary: { value: "{colors.neutral.0}" },
            brand: { value: { base: "{colors.primary.700}", _osDark: "{colors.primary.300}" } },
            accent: { value: { base: "{colors.accent.700}", _osDark: "{colors.accent.300}" } },
            // マイナスの金額。エラーの赤は使わず、落ち着いた色で「気づく」程度に留める
            minus: { value: { base: "#a2501c", _osDark: "#f0a777" } },
            placeholder: {
              value: { base: "{colors.neutral.450}", _osDark: "{colors.neutral.500}" },
            },
            link: {
              DEFAULT: { value: { base: "{colors.primary.700}", _osDark: "{colors.primary.300}" } },
              hover: { value: { base: "{colors.primary.800}", _osDark: "{colors.primary.200}" } },
            },
          },
          border: {
            default: { value: { base: "{colors.neutral.200}", _osDark: "{colors.neutral.750}" } },
            subtle: { value: { base: "{colors.neutral.150}", _osDark: "{colors.neutral.800}" } },
            emphasis: { value: { base: "{colors.neutral.700}", _osDark: "{colors.neutral.300}" } },
            focus: { value: { base: "{colors.primary.500}", _osDark: "{colors.primary.400}" } },
            primary: { value: { base: "{colors.primary.600}", _osDark: "{colors.primary.500}" } },
          },
          success: {
            DEFAULT: { value: "{colors.primary.500}" },
            subtle: { value: { base: "{colors.primary.50}", _osDark: "rgba(30, 160, 100, 0.16)" } },
            text: { value: { base: "{colors.primary.700}", _osDark: "{colors.primary.300}" } },
          },
          error: {
            DEFAULT: { value: { base: "{colors.red.500}", _osDark: "{colors.red.400}" } },
            subtle: { value: { base: "{colors.red.50}", _osDark: "rgba(239, 68, 68, 0.14)" } },
            text: { value: { base: "{colors.red.700}", _osDark: "{colors.red.300}" } },
          },
          warning: {
            DEFAULT: { value: "{colors.accent.500}" },
            subtle: { value: { base: "{colors.accent.50}", _osDark: "rgba(245, 165, 36, 0.14)" } },
            text: { value: { base: "{colors.accent.700}", _osDark: "{colors.accent.300}" } },
          },
        },
      },
      keyframes: {
        fadeIn: { from: { opacity: "0" }, to: { opacity: "1" } },
        sheetIn: { from: { transform: "translateY(100%)" }, to: { transform: "translateY(0)" } },
        toastIn: {
          from: { opacity: "0", transform: "translateY(12px) scale(0.96)" },
          to: { opacity: "1", transform: "translateY(0) scale(1)" },
        },
        riseIn: {
          from: { opacity: "0", transform: "translateY(6px)" },
          to: { opacity: "1", transform: "translateY(0)" },
        },
        progressSlide: {
          "0%": { transform: "translateX(-100%)" },
          "60%": { transform: "translateX(-20%)" },
          "100%": { transform: "translateX(0%)" },
        },
        checkPop: {
          "0%": { transform: "scale(0.6)" },
          "60%": { transform: "scale(1.12)" },
          "100%": { transform: "scale(1)" },
        },
      },
      textStyles: {
        display: {
          lg: {
            value: {
              fontSize: "3.5rem",
              lineHeight: "1.2",
              fontWeight: "700",
              letterSpacing: "-0.02em",
            },
          },
          md: {
            value: {
              fontSize: "2.75rem",
              lineHeight: "1.2",
              fontWeight: "700",
              letterSpacing: "-0.02em",
            },
          },
          sm: {
            value: {
              fontSize: "2.25rem",
              lineHeight: "1.25",
              fontWeight: "700",
              letterSpacing: "-0.02em",
            },
          },
        },
        heading: {
          lg: {
            value: { fontSize: "1.5rem", lineHeight: "1.4", fontWeight: "700" },
          },
          md: {
            value: { fontSize: "1.25rem", lineHeight: "1.4", fontWeight: "700" },
          },
          sm: {
            value: { fontSize: "1.125rem", lineHeight: "1.4", fontWeight: "700" },
          },
        },
        body: {
          lg: {
            value: { fontSize: "1.125rem", lineHeight: "1.75", fontWeight: "400" },
          },
          md: {
            value: { fontSize: "1rem", lineHeight: "1.75", fontWeight: "400" },
          },
          sm: {
            value: { fontSize: "0.875rem", lineHeight: "1.7", fontWeight: "400" },
          },
        },
        dense: {
          md: {
            value: { fontSize: "1rem", lineHeight: "1.5", fontWeight: "400" },
          },
          sm: {
            value: { fontSize: "0.875rem", lineHeight: "1.5", fontWeight: "400" },
          },
        },
        oneline: {
          lg: {
            value: { fontSize: "1.125rem", lineHeight: "1.4", fontWeight: "400" },
          },
          md: {
            value: { fontSize: "1rem", lineHeight: "1.4", fontWeight: "400" },
          },
          sm: {
            value: { fontSize: "0.875rem", lineHeight: "1.4", fontWeight: "400" },
          },
        },
        mono: {
          md: {
            value: { fontSize: "1rem", lineHeight: "1.75", fontWeight: "400", fontFamily: "mono" },
          },
          sm: {
            value: {
              fontSize: "0.875rem",
              lineHeight: "1.7",
              fontWeight: "400",
              fontFamily: "mono",
            },
          },
        },
      },
    },
  },
  globalCss: {
    ":root": {
      colorScheme: "light dark",
    },
    html: {
      lineHeight: "1.5",
      WebkitTextSizeAdjust: "100%",
      WebkitFontSmoothing: "antialiased",
      MozOsxFontSmoothing: "grayscale",
      // タップ時の灰色のハイライトを消し、:active の押下表現に任せる
      WebkitTapHighlightColor: "transparent",
      textRendering: "optimizeLegibility",
    },
    body: {
      fontFamily: "sans",
      color: "text.primary",
      bg: "bg.canvas",
      fontFeatureSettings: '"palt" 1',
    },
    "*, *::before, *::after": {
      borderColor: "border.default",
    },
    "button, a, [role=button]": {
      touchAction: "manipulation",
      WebkitUserSelect: "none",
      userSelect: "none",
    },
    ":focus-visible": {
      outline: "2px solid token(colors.border.focus)",
      outlineOffset: "2px",
    },
    "::selection": {
      bg: "bg.primary.muted",
    },
    a: {
      color: "text.link",
      _hover: {
        color: "text.link.hover",
      },
    },
    "@media (prefers-reduced-motion: reduce)": {
      "*, *::before, *::after": {
        animationDuration: "0.01ms !important",
        animationIterationCount: "1 !important",
        transitionDuration: "0.01ms !important",
      },
    },
  },
});
