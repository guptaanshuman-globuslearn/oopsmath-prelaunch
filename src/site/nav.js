/* Marks the current page in the nav. */
import { $$ } from "./dom.js";
export function initNav() {
  const path = location.pathname.replace(/index\.html$/, "");
  $$(".nav nav a").forEach(a => {
    const href = a.getAttribute("href");
    if (!href.includes("#") && path.startsWith(href) && href !== "/") a.setAttribute("aria-current", "page");
  });
  document.documentElement.classList.add("js");
}
