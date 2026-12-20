import { defineConfig, loadEnv } from "vite";
import { readFileSync, readdirSync, statSync, existsSync } from "node:fs";
import { resolve, relative, join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import katex from "katex";
import { brand } from "./src/brand.js";

const root = dirname(fileURLToPath(import.meta.url));
const SKIP = new Set(["node_modules", "dist", "server", "tools", "src", "public", "design", "docs", "scripts", ".git", ".data"]);

/* Every index.html (plus 404.html) outside the skipped folders is a page. Add a folder with an index.html to add a page. */
function findPages(dir = root, out = {}) {
  for (const name of readdirSync(dir)) {
    if (SKIP.has(name) || name.startsWith(".")) continue;
    const p = join(dir, name);
    if (statSync(p).isDirectory()) findPages(p, out);
    else if (name === "index.html" || (dir === root && name === "404.html")) {
      const rel = relative(root, p).replace(/\\/g, "/");
      out[rel === "index.html" ? "main" : rel.replace(/\/?index\.html$|\.html$/, "").replace(/\//g, "-")] = p;
    }
  }
  return out;
}
const urlOf = file => "/" + relative(root, file).replace(/\\/g, "/").replace(/index\.html$/, "");

/* HTML helpers: <!--@include nav--> pulls src/partials/nav.html; {{brand.x}} and {{site.url}} fill from brand.js / env;
   <span class="tex" data-tex="..."> is rendered with KaTeX at build time, so math is real, indexable text. */
function htmlPlugin(env) {
  const siteUrl = (env.VITE_SITE_URL || "https://oopsmath.com").replace(/\/$/, "");
  const vars = { ...Object.fromEntries(Object.entries(brand).map(([k, v]) => ["brand." + k, v])), "site.url": siteUrl, year: String(new Date().getFullYear()) };
  const fill = s => s.replace(/\{\{\s*([\w.]+)\s*\}\}/g, (m, k) => (k in vars ? vars[k] : m));
  const unescape = s => s.replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"');
  return {
    name: "oopsmath-html",
    transformIndexHtml: {
      order: "pre",
      handler(html, ctx) {
        for (let n = 0; n < 3; n++) html = html.replace(/<!--\s*@include\s+([\w-]+)\s*-->/g, (_, f) => readFileSync(resolve(root, "src/partials", f + ".html"), "utf8"));
        const path = ctx.path.replace(/index\.html$/, "").replace(/\.html$/, "");
        html = html.replace(/\{\{\s*page\.url\s*\}\}/g, siteUrl + path);
        html = fill(html);
        html = html.replace(/<(span|div) class="tex( display)?" data-tex="([^"]*)"><\/\1>/g, (_, tag, disp, tex) =>
          `<${tag} class="tex${disp || ""}">${katex.renderToString(unescape(tex), { displayMode: !!disp, output: "htmlAndMathml", throwOnError: true })}</${tag}>`);
        return html;
      }
    },
    // robots.txt and sitemap.xml come from the page list, so a new page is in the sitemap without extra work.
    generateBundle(_, bundle) {
      const pages = Object.values(findPages()).filter(f => !f.endsWith("404.html") && !/name="robots" content="noindex/.test(readFileSync(f, "utf8")));
      const urls = pages.map(urlOf).sort();
      this.emitFile({ type: "asset", fileName: "sitemap.xml", source: `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map(u => `  <url><loc>${siteUrl}${u}</loc></url>`).join("\n")}\n</urlset>\n` });
      this.emitFile({ type: "asset", fileName: "robots.txt", source: `User-agent: *\nAllow: /\nDisallow: /api/\n\nSitemap: ${siteUrl}/sitemap.xml\n` });
    }
  };
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, root, "");
  return {
    appType: "mpa",
    plugins: [htmlPlugin(env)],
    server: { port: 5173, proxy: { "/api": `http://127.0.0.1:${env.PORT || 8787}` } },
    preview: { proxy: { "/api": `http://127.0.0.1:${env.PORT || 8787}` } },
    build: { rollupOptions: { input: findPages() }, target: "es2020", chunkSizeWarningLimit: 800 }
  };
});
