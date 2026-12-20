# OpsMath prelaunch website

The whole site is one isometric 3D tile world. Each section is a zone, a road joins them, and a glossy ball rolls along the road as the visitor scrolls. All text is real HTML on top of the world, so the site reads, ranks and works without 3D.

It's a plain static site: no build step, no framework, no server code. Any static host serves it as is.

## Run it locally

```
cd opsmath-prelaunch
python3 -m http.server 8080
```

Then open http://localhost:8080. (Opening index.html straight from the disk also works in most browsers.)

## Host it

Upload the folder as it is. Any of these work:

- **AWS** (matches the product stack): an S3 bucket behind CloudFront, in a US region. Set `index.html` as the default root object.
- **Netlify, Vercel or Cloudflare Pages:** drag the folder in, or point them at a Git repo with no build command and `/` as the output folder.
- **GitHub Pages:** push the folder to a repo and turn on Pages.

Before going live:

1. Set the real domain in `js/config.js`, `robots.txt` and `sitemap.xml`.
2. Connect the waitlist (below).
3. Replace the placeholders: team names and photos in the Builders section, and the draft `privacy.html` and `terms.html`.
4. Decide whether to keep `blueprint/` online; `robots.txt` already keeps it out of search.

## Connect the waitlist

Set `waitlistEndpoint` in `js/config.js` to a URL that saves signups. Until then the form says plainly that nothing was saved.

The site sends `POST` with JSON `{ email, ref, source }`, and later `{ email, role }` when the visitor taps Student or Parent. It expects:

- `200` or `201` with `{ position, referralCode }` for a new signup
- `409` with `{ position, referralCode }` if the email is already on the list

A small AWS Lambda with a database table, or any form service that returns JSON, fits. A visitor who arrives with `?ref=CODE` sends that code with their signup.

## What's in the folder

| Path | What it is |
| --- | --- |
| `index.html` | The site: eight sections, all content in HTML |
| `css/site.css` | Site styles |
| `js/config.js` | Name, domain, contact email, waitlist endpoint, disclaimer |
| `js/world.js` | **The layout data**: zones, tiles, objects, stop tiles, the ball's moves. Edit this to change the world. |
| `js/world-model.js` | Turns the layout into tiles, objects and roads; shared with the blueprint |
| `js/world3d.js` | The 3D world: tiles, objects, the ball, camera and movement (three.js) |
| `js/site.js` | Waitlist forms, scroll-to-road mapping, and each zone's interactions |
| `vendor/three.min.js` | three.js r128, served from the site itself (MIT licence alongside) |
| `privacy.html`, `terms.html` | Draft placeholders, marked as drafts |
| `robots.txt`, `sitemap.xml`, `favicon.svg` | Search and browser basics |
| `blueprint/` | The 2D blueprint: world map and the hero close-up |
| `design/` | Brand tokens: `tokens.json`, `tokens.css`, `brand.config.ts` |

## How the ball moves

- Page scroll maps to distance along the road; the camera follows the ball.
- Each section is a stop. Scrolling within a section holds the ball there; between sections it rolls.
- In a section, interactions move it: answer pads in Try a trick, the scanner in Snap a question, the loop in Flow of learning, pedestals in Builders, question cubes in FAQ, the console and the flag when someone joins.
- When the visitor scrolls away mid-move, it rolls back the way it came, then carries on down the road.
- Reduce motion: the ball and camera jump instead of rolling, and the intro doesn't play.
- No WebGL: the world is skipped and the page is a plain, readable site.

## Sections

1. Hero: headline, Try a trick, waitlist
2. Try a trick: one original question, 95-second timer, long way vs trick way
3. Snap a question (marked "At launch")
4. Flow of learning
5. Builders (placeholders)
6. For parents
7. FAQ
8. Footer: final waitlist, links, College Board disclaimer

## Defaults to confirm

- Headline: "Every SAT® Math question type has a fastest way."
- The ball has no name yet.
- No waitlist count is shown; `showWaitlistCountFrom` in `js/config.js` is there for when one is wired up.
