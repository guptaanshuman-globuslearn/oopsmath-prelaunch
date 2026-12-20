// Production static serving for the built site (dist/) with clean URLs.
import { createReadStream } from "node:fs";
import { stat } from "node:fs/promises";
import { extname, join, resolve, sep } from "node:path";
import { Readable } from "node:stream";

const TYPES = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".map": "application/json; charset=utf-8",
  ".webmanifest": "application/manifest+json",
  ".txt": "text/plain; charset=utf-8",
  ".xml": "application/xml; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".gif": "image/gif",
  ".webp": "image/webp",
  ".avif": "image/avif",
  ".ico": "image/x-icon",
  ".woff": "font/woff",
  ".woff2": "font/woff2",
  ".ttf": "font/ttf",
  ".otf": "font/otf",
  ".glb": "model/gltf-binary",
  ".gltf": "model/gltf+json",
  ".bin": "application/octet-stream",
  ".ktx2": "image/ktx2",
  ".hdr": "application/octet-stream",
  ".wasm": "application/wasm",
  ".mp4": "video/mp4",
  ".webm": "video/webm",
  ".mp3": "audio/mpeg",
  ".pdf": "application/pdf",
};

async function fileStat(p) {
  try { return await stat(p); } catch { return null; }
}

function fileResponse(c, filePath, st, { status = 200, urlPath }) {
  const ext = extname(filePath).toLowerCase();
  const headers = new Headers({
    "Content-Type": TYPES[ext] || "application/octet-stream",
    "Content-Length": String(st.size),
    "Last-Modified": st.mtime.toUTCString(),
  });
  if (urlPath.startsWith("/assets/")) headers.set("Cache-Control", "public, max-age=31536000, immutable");
  else if (ext === ".html") headers.set("Cache-Control", "no-cache");
  else headers.set("Cache-Control", "public, max-age=3600");
  const body = c.req.method === "HEAD" ? null : Readable.toWeb(createReadStream(filePath));
  return new Response(body, { status, headers });
}

/** Hono handler serving `root`. Mount after the API routes. */
export function createStaticHandler({ root }) {
  const base = resolve(root);

  async function notFound(c) {
    const p = join(base, "404.html");
    const st = await fileStat(p);
    if (st?.isFile()) return fileResponse(c, p, st, { status: 404, urlPath: "/404.html" });
    return c.text("Not found", 404);
  }

  return async c => {
    if (c.req.method !== "GET" && c.req.method !== "HEAD") return c.text("Method not allowed", 405, { Allow: "GET, HEAD" });
    let urlPath;
    try { urlPath = decodeURIComponent(c.req.path); } catch { return notFound(c); }
    if (urlPath.includes("\0")) return notFound(c);

    const target = resolve(base, "." + urlPath);
    if (target !== base && !target.startsWith(base + sep)) return notFound(c);
    // Hide dotfiles.
    if (urlPath.split("/").some(seg => seg.startsWith("."))) return notFound(c);

    const st = await fileStat(target);
    if (st?.isFile()) return fileResponse(c, target, st, { urlPath });

    if (st?.isDirectory()) {
      const index = join(target, "index.html");
      const ist = await fileStat(index);
      if (ist?.isFile()) {
        if (!urlPath.endsWith("/")) {
          const qs = new URL(c.req.url).search;
          return c.redirect(c.req.path + "/" + qs, 301);
        }
        return fileResponse(c, index, ist, { urlPath });
      }
    }

    // /privacy -> privacy.html
    if (!urlPath.endsWith("/") && !extname(urlPath)) {
      const html = target + ".html";
      const hst = await fileStat(html);
      if (hst?.isFile()) return fileResponse(c, html, hst, { urlPath });
    }

    return notFound(c);
  };
}
