/*
  3D colours come from the design tokens (design/tokens.css, --om-*), so changing the palette there
  changes the world too. World-only shades (tiles, road, sides) have their own --om-world-* tokens
  in src/styles/site.css, with fallbacks here.
*/
const read = (css, name, fallback) => (css.getPropertyValue(name).trim() || fallback);

export function readTheme(el = document.documentElement) {
  const css = getComputedStyle(el);
  const t = {
    ink: read(css, "--om-ink-950", "#0F1020"),
    inkSoft: read(css, "--om-ink-800", "#2B2D42"),
    brand: read(css, "--om-brand", "#5B3DF5"),
    brandHover: read(css, "--om-brand-hover", "#4A2FD6"),
    brandSoft: read(css, "--om-violet-300", "#A898FF"),
    brandTint: read(css, "--om-violet-100", "#E2DCFF"),
    brandPale: read(css, "--om-violet-50", "#F1EEFF"),
    trick: read(css, "--om-trick-bg", "#D4F55A"),
    trickSoft: read(css, "--om-trick-bg-subtle", "#F3FCD0"),
    correct: read(css, "--om-world-correct", "#2FA36B"),
    wrong: read(css, "--om-world-wrong", "#E0554A"),
    warning: read(css, "--om-world-warning", "#F0A53A"),
    white: "#FFFFFF",
    tile: read(css, "--om-world-tile", "#FDFCFF"),
    road: read(css, "--om-world-road", "#F3FCD0"),
    screen: read(css, "--om-world-screen", "#211A4D"),
    stone: read(css, "--om-world-stone", "#C9C6D6"),
    belt: read(css, "--om-world-belt", "#3A3550"),
    skyTop: read(css, "--om-world-sky", "#F6F5FA"),
    ground: read(css, "--om-world-ground", "#CAC5DE"),
    fontDisplay: read(css, "--om-font-display", "Archivo, sans-serif"),
    fontBody: read(css, "--om-font-body", "Inter, sans-serif")
  };
  return t;
}
