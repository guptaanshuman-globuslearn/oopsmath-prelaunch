/*
  3D colours come from the design tokens (design/tokens.css, --om-*), so changing the palette there
  changes the world too. World-only shades (tiles, road, sides) have their own --om-world-* tokens
  in src/styles/site.css, with fallbacks here.
*/
const read = (css, name, fallback) => (css.getPropertyValue(name).trim() || fallback);

export function readTheme(el = document.documentElement) {
  const css = getComputedStyle(el);
  const t = {
    ink: read(css, "--om-ink-950", "#0A1024"),
    inkSoft: read(css, "--om-ink-800", "#1C2541"),
    brand: read(css, "--om-brand", "#2E54F2"),
    brandHover: read(css, "--om-brand-hover", "#1E3ECF"),
    brandSoft: read(css, "--om-blue-300", "#93ADFF"),
    brandTint: read(css, "--om-blue-100", "#D8E2FF"),
    brandPale: read(css, "--om-blue-50", "#ECF1FF"),
    trick: read(css, "--om-trick-bg", "#F1CF72"),
    trickSoft: read(css, "--om-trick-bg-subtle", "#FBF2DA"),
    correct: read(css, "--om-world-correct", "#1FA67A"),
    wrong: read(css, "--om-world-wrong", "#E2504E"),
    warning: read(css, "--om-world-warning", "#EFA43C"),
    white: "#FFFFFF",
    tile: read(css, "--om-world-tile", "#A9C4FF"),
    road: read(css, "--om-world-road", "#8EDCEF"),
    screen: read(css, "--om-world-screen", "#0D1A4A"),
    stone: read(css, "--om-world-stone", "#C3CCE0"),
    belt: read(css, "--om-world-belt", "#27304F"),
    underBall: read(css, "--om-world-under-ball", "#3A64FF"),
    glow: read(css, "--om-world-glow", "#3D6BFF"),
    glow2: read(css, "--om-world-glow-2", "#38C6FF"),
    skyTop: read(css, "--om-world-sky", "#F2F6FD"),
    ground: read(css, "--om-world-ground", "#B9C8EC"),
    fontDisplay: read(css, "--om-font-display", "Archivo, sans-serif"),
    fontBody: read(css, "--om-font-body", "Inter, sans-serif")
  };
  return t;
}
