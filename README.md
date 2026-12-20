# OopsMath prelaunch site

The prelaunch website for OopsMath, a trick-first SAT® Math prep platform. It's one long landing page set in an isometric 3D tile world. A character rolls between ten zones as you scroll, and you can tap objects in the world. Around it sit a few plain pages (tricks, parents, about, legal) and a referral waitlist backed by a small API.

Product, research and brand sources: `docs/` (text copies of the three source documents).

## Run it

Needs Node 22.13 or later (it uses the built-in `node:sqlite`).

```
npm install
npm run dev          # site on http://localhost:5173, API on :8787 (Vite proxies /api)
```

- `npm test`: API tests (`node:test`, in-memory database)
- `npm run build`: static site into `dist/`
- `npm run preview`: build, then serve `dist/` and the API from one process on :8787, as in production
- Dev extras:
  - http://localhost:5173/tools/blueprint/ is the 2D blueprint of the world (not shipped).
  - `?no3d` on any page forces the plain, no-WebGL version.

In dev, signup emails are written to `.data/outbox/` instead of being sent. Open one to click the confirm link. The local database is `.data/oopsmath.db` (SQLite). Copy `.env.example` to `.env` to change settings.

## How it fits together

| Path | What it is |
| --- | --- |
| `index.html` | Home: 10 sections, one per world zone. All text is real HTML, so it reads, ranks and works without 3D. |
| `tricks/`, `parents/`, `about/`, `privacy/`, `terms/`, `waitlist/*/`, `404.html` | Other pages. **A folder with an `index.html` is a page**: the build finds it, adds it to the sitemap (unless it's `noindex`) and gives it a canonical URL. |
| `src/partials/` | Shared HTML (`head`, `nav`, `footer`, `waitlist-form`, ...), pulled in with `<!--@include name-->` |
| `src/brand.js` | Name, tagline, contact, disclaimer, waitlist tiers: the one file a rename touches. `{{brand.*}}` in HTML fills from here. |
| `design/tokens.css` | Design tokens (`--om-*`). Colours, type, spacing. **The 3D world reads its colours from these too.** |
| `src/styles/site.css` | Site styles, built only from tokens |
| `src/main.js`, `src/page.js` | Entry for home / for every other page |
| `src/site/` | Waitlist forms, home-page interactions and scroll mapping, nav |
| `src/world/` | The 3D world (three.js); see `docs/3d-world.md` |
| `server/` | Waitlist API (Hono + SQLite), mailer, production static server |
| `tools/blueprint/` | 2D blueprint of the world, dev only |

Math is written as `<span class="tex" data-tex="2x = 8"></span>` and rendered by KaTeX **at build time**, so equations are real, indexable text.

## Waitlist

- **Form:** email only, plus a hidden honeypot field.
- **Flow:**
  1. `POST /api/waitlist` returns your place in line and a referral link, and sends a confirmation email.
  2. The confirm link (`/api/waitlist/confirm`) marks the email confirmed and redirects to `/waitlist/confirmed/`. A referral only counts once the friend confirms.
  3. On the thank-you panel, the visitor can tap student or parent and pick a grad year (`POST /api/waitlist/profile`, authorised by a one-time manage token).
- **Rewards:** each confirmed referral moves you up 10 places (`REFERRAL_BOOST`). 1 / 3 / 5 referrals unlock the trick sheet, early access and a free month.
- **Fraud rules:**
  - disposable email domains are blocked
  - a referral counts only after the friend confirms
  - at most `MAX_REFERRALS_PER_IP` (3) credited per IP for each referrer
  - self-referrals are ignored, including `+tag` and gmail-dot variants
  - POSTs are rate limited
  - IPs are stored only as an HMAC
- **Data:** all SQL is in `server/db/index.js` behind async functions, with numbered migrations in `server/db/migrations/`. Moving to the production database (for example Postgres on RDS) means rewriting that one module; the service and routes don't change.
- **Email:** `MAIL_PROVIDER=console` (dev, writes to the outbox) or `ses` (Amazon SES; run `npm i @aws-sdk/client-sesv2`, verify the domain and set `MAIL_FROM`). Only the day-0 welcome/confirm email exists so far. The research doc's sequence (week-1 progress, product update, deadline, launch access) is still to write.

All settings are documented in `.env.example`.

## Deploy

The build is a static `dist/` plus one Node process for `/api`. Two ways to host it:

**A. One container (simplest).** `Dockerfile` builds the site and runs `npm start`, which serves `dist/` (clean URLs, immutable cache on `/assets/`, 404 page) and the API on :8787.
- Hosts: AWS App Runner or ECS/Fargate (a US region, matching the product stack), Fly.io or Render.
- Required settings: `NODE_ENV=production`, `IP_HASH_SALT` (startup fails without it), `SITE_URL`, `VITE_SITE_URL` (at build time), and the mail settings.
- Mount a volume at `/app/.data` while SQLite is the database.
- Behind CloudFront + ALB, set `TRUST_PROXY=2`.

**B. Split.** Upload `dist/` to S3 + CloudFront (or Netlify, Vercel, Cloudflare Pages) and run the API separately, routing `/api/*` to it on the same domain. Confirm and unsubscribe links redirect to relative paths, so the site and the API must share one origin.
- Cache headers: `assets/*` → `public, max-age=31536000, immutable`, HTML → `no-cache`.

**Before going live:**
1. Clear the name and domain (the research flags OpMath), then set `VITE_SITE_URL`, `SITE_URL`, `MAIL_FROM` and `src/brand.js`.
2. Add the real founders and reviewer (home Builders section, `/about/`, and the byline on each trick page).
3. Replace the draft privacy policy and terms.
4. Set up SES and a production database. The in-memory rate limiter needs a shared store once you run more than one instance.

## Defaults to confirm

- Headline: "Every SAT® Math question type has a fastest way. Learn it."
- **"SAT®" in titles and meta descriptions:** College Board's guidelines bar SAT in meta tags; the research calls title tags a lawyer's decision. It's used descriptively for now.
- No waitlist count is shown until 500 (`SHOW_COUNT_FROM`).
- The character has no name yet.
