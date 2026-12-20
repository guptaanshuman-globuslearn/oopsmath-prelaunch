/*
  OopsMath prelaunch world: the single source of truth for the layout.
  The 3D world (src/world/) and the 2D blueprint (tools/blueprint/) both read this file.

  Coordinates are tiles on one isometric grid:
    i grows toward the bottom-right of the screen, j toward the bottom-left.
    Each zone is 7 x 7 tiles. "at" and "stop" are local to the zone (0..6).
    Local (0,0) is the zone's back corner (top of the screen), (6,6) its front corner.
  Heights are in blueprint pixels (40 = one tile) and only show how tall an object should read.

  Zone order matches the <section data-zone> order in index.html.
  cam:     framing while the ball is at this zone. zoom < 1 is closer, > 1 wider; pitch is the camera's
           elevation in radians (0.58 is the default isometric look; higher looks more top-down).
  action:  what a click/tap on the object does. "name:arg", handled in src/site/home.js.
  tip:     the label shown when the pointer is over the object.
  Colours: objects use token names (see src/world/theme.js), so a palette change in design/tokens.css
           carries into the 3D world. Brand rule: gold (trick) marks only the trick, the flag and the ball.
*/
export const WORLD = {
  tile: { w: 64, h: 32 },
  zoneSize: 7,

  camera: {
    desktop: { w: 760, h: 428, label: "Desktop camera (16:9)" },
    mobile: { w: 300, h: 560, label: "Phone camera (portrait)" }
  },

  movement: {
    rollSpeedTilesPerSec: 6,
    maxRollSeconds: 1.6,
    scrollSnapsToStops: true
  },

  zones: [
    {
      id: "hero", n: 1, name: "Hero", center: [3, 3], stop: [3, 3], tint: "#2E54F2",
      cam: { zoom: 0.9, pitch: 0.58 },
      content: ["Headline and one-line pitch", "Main call to action: Try a trick", "Waitlist: email field and Join button"],
      elements: [
        { label: "3D wordmark wall", at: [0, 0], size: [1, 6], h: 70, kind: "wall" },
        { label: "Waitlist console", at: [2, 5], size: [2, 1], h: 24, kind: "console", action: "hero.join", tip: "Join the waitlist" },
        { label: "CTA pad: Try a trick", at: [5, 4], size: [1, 1], h: 4, kind: "pad", accent: "trick", action: "hero.try", tip: "Try a trick" },
        { label: "Signpost to Zone 2", at: [6, 2], size: [1, 1], h: 34, kind: "post", text: "Try a trick", action: "goto:trick", tip: "Go to Try a trick" }
      ],
      demo: [[3, 4], [4, 4], [5, 4]],
      ball: "Drops onto the stop tile after the text has loaded, squashes and bounces once, then opens its eyes and idles with them following the cursor. Rolls onto the CTA pad on hover; a click on Try a trick sends it down the road; joining the waitlist sends it to the console, which lights up, and it hops.",
      camera: "Starts close on the ball and the headline, then eases back to show the road leading out.",
      mobile: "Headline and waitlist sit in an HTML card over the top of the world; the ball stays in view under it."
    },
    {
      id: "trick", n: 2, name: "Try a trick", center: [13, 5], stop: [3, 3], tint: "#F1CF72",
      cam: { zoom: 0.85, pitch: 0.62 },
      content: ["One original SAT-style question with a 95-second timer", "Answers A to D", "Long way vs trick way, side by side"],
      elements: [
        { label: "Question board", at: [0, 1], size: [1, 4], h: 60, kind: "board", text: "3x + 2y = 18|x + 2y = 10" },
        { label: "Trick card (flips)", at: [2, 0], size: [2, 1], h: 42, kind: "card", accent: "trick", action: "trick.reveal", tip: "Flip the trick card" },
        { label: "95 s timer tower", at: [1, 5], size: [1, 1], h: 52, kind: "tower", tip: "95 seconds a question" },
        { label: "A", at: [5, 1], size: [1, 1], h: 4, kind: "pad", action: "trick.answer:A", tip: "Answer A: 2" },
        { label: "B", at: [5, 2], size: [1, 1], h: 4, kind: "pad", action: "trick.answer:B", tip: "Answer B: 4" },
        { label: "C", at: [5, 4], size: [1, 1], h: 4, kind: "pad", action: "trick.answer:C", tip: "Answer C: 6" },
        { label: "D", at: [5, 5], size: [1, 1], h: 4, kind: "pad", action: "trick.answer:D", tip: "Answer D: 8" }
      ],
      demo: [[4, 3], [4, 2], [5, 2], [4, 2], [3, 2], [3, 1]],
      ball: "Waits on the stop tile while the timer runs. The visitor picks an answer by tapping a floor tile; the ball rolls onto it. Right answer: the tile lights up and the ball rolls to the trick card, which flips. Wrong answer: the tile shakes, then the card flips to show the trick.",
      camera: "Locks to a fixed angle that shows the board, the four answer tiles and the card together.",
      mobile: "Answer tiles get larger tap targets; the long way and trick way open as a bottom sheet."
    },
    {
      id: "why", n: 3, name: "Why tricks", center: [11, 19], stop: [3, 4], tint: "#0A1024",
      cam: { zoom: 0.9, pitch: 0.55 },
      content: ["44 questions", "70 minutes", "About 95 seconds each", "Only the final answer is scored"],
      elements: [
        { label: "Stopwatch", at: [1, 1], size: [2, 2], h: 56, kind: "stopwatch", action: "why.clock", tip: "Start the stopwatch" },
        { label: "44 questions", at: [5, 1], size: [1, 1], h: 30, kind: "numeral", text: "44", action: "why.stat:0", tip: "44 questions" },
        { label: "70 minutes", at: [5, 3], size: [1, 1], h: 40, kind: "numeral", text: "70", action: "why.stat:1", tip: "70 minutes" },
        { label: "95 seconds", at: [5, 5], size: [1, 1], h: 50, kind: "numeral", text: "95", accent: "brand", action: "why.stat:2", tip: "About 95 seconds each" },
        { label: "Answer-only sign", at: [1, 5], size: [1, 1], h: 34, kind: "post", text: "Answer only", tip: "Only the final answer is scored" }
      ],
      demo: [[4, 4], [4, 3], [4, 2], [4, 1], [4, 2], [4, 3], [4, 4], [4, 5], [3, 5], [3, 4]],
      ball: "Visits the three numbers in order; each one rises. A tap on the stopwatch starts a 95-second sweep.",
      camera: "Slightly lower so the numbers stand tall.",
      mobile: "The three numbers are an HTML row in the panel."
    },
    {
      id: "snap", n: 4, name: "Snap a question", center: [25, 17], stop: [4, 3], tint: "#93ADFF",
      cam: { zoom: 0.95, pitch: 0.6 },
      content: ["What Snap a question does, in 3 steps", "Sample question run through the scanner", "At launch label"],
      elements: [
        { label: "Conveyor", at: [1, 1], size: [1, 4], h: 6, kind: "belt" },
        { label: "Scanner arch (camera)", at: [3, 1], size: [1, 3], h: 54, kind: "arch", action: "snap.run", tip: "Run a sample through" },
        { label: "Tag: question type", at: [5, 1], size: [1, 1], h: 14, kind: "pad", text: "1", action: "snap.step:0", tip: "1. See its type" },
        { label: "Tag: the trick", at: [5, 3], size: [1, 1], h: 14, kind: "pad", text: "2", accent: "trick", action: "snap.step:1", tip: "2. Get the trick" },
        { label: "Tag: similar question", at: [5, 5], size: [1, 1], h: 14, kind: "pad", text: "3", action: "snap.step:2", tip: "3. Try a similar one" },
        { label: "At launch sign", at: [0, 5], size: [1, 1], h: 40, kind: "post", text: "At launch", tip: "Coming at launch" }
      ],
      demo: [[4, 2], [4, 1], [5, 1], [5, 2], [5, 3], [5, 4], [5, 5], [4, 5], [4, 4], [4, 3]],
      ball: "Pushes a question card onto the conveyor, waits while it passes under the scanner, then visits the three tags in order: question type, trick, similar question.",
      camera: "Slow pan along the conveyor, ending on the three tags.",
      mobile: "The three tags become a swipeable row of cards under the world."
    },
    {
      id: "flow", n: 5, name: "How it works", center: [23, 31], stop: [2, 3], tint: "#2E54F2",
      cam: { zoom: 1.1, pitch: 0.72 },
      content: ["Learn the trick", "Practice and mock", "Mistake book", "Fixed: back to practice until it sticks"],
      elements: [
        { label: "1 Learn the trick", at: [1, 1], size: [1, 1], h: 18, kind: "step", action: "flow.step:0", tip: "1. Learn the trick" },
        { label: "2 Practice & mock", at: [1, 5], size: [1, 1], h: 26, kind: "step", action: "flow.step:1", tip: "2. Practice and mock" },
        { label: "3 Mistake book", at: [5, 5], size: [1, 1], h: 30, kind: "book", action: "flow.step:2", tip: "3. Mistake book" },
        { label: "4 Fixed", at: [5, 1], size: [1, 1], h: 36, kind: "step", action: "flow.step:3", tip: "4. Fixed" },
        { label: "Loop sign", at: [3, 3], size: [1, 1], h: 30, kind: "post", text: "The loop", action: "flow.run", tip: "Roll the loop" }
      ],
      demo: [[2, 2], [2, 1], [2, 2], [2, 3], [2, 4], [2, 5], [3, 5], [4, 5], [4, 4], [4, 3], [4, 2], [4, 1], [3, 1], [2, 1], [2, 2], [2, 3]],
      ball: "Rolls the loop once, pausing on each step: a wrong-answer chip drops into the mistake book and comes back out as practice, then the step turns to Fixed.",
      camera: "Rises a little higher so the whole loop is in frame.",
      mobile: "Steps are also listed as a numbered HTML list below the world."
    },
    {
      id: "mistakes", n: 6, name: "Mistake book", center: [37, 29], stop: [3, 3], tint: "#C23A3A",
      cam: { zoom: 0.9, pitch: 0.62 },
      content: ["Missed", "Practicing", "Fixed"],
      elements: [
        { label: "Mistake book", at: [0, 2], size: [2, 2], h: 34, kind: "book", action: "mistakes.run", tip: "Open the mistake book" },
        { label: "Row: missed", at: [5, 1], size: [1, 1], h: 6, kind: "pad", status: "wrong", text: "✕", action: "mistakes.row:0", tip: "Missed" },
        { label: "Row: practicing", at: [5, 3], size: [1, 1], h: 6, kind: "pad", status: "warning", text: "↻", action: "mistakes.row:1", tip: "Practicing" },
        { label: "Row: fixed", at: [5, 5], size: [1, 1], h: 6, kind: "pad", status: "correct", text: "✓", action: "mistakes.row:2", tip: "Fixed" }
      ],
      demo: [[4, 3], [4, 2], [5, 1], [4, 2], [4, 3], [5, 3], [4, 4], [5, 5], [4, 4], [3, 3]],
      ball: "Carries a mistake from Missed to Practicing to Fixed; each row lights as it arrives.",
      camera: "Steady, close enough to read the three rows.",
      mobile: "The rows are an HTML list in the panel."
    },
    {
      id: "parents", n: 7, name: "For parents", center: [35, 43], stop: [3, 4], tint: "#F1CF72",
      cam: { zoom: 1.15, pitch: 0.56 },
      content: ["Clear on price (USD, shown before signup)", "Private by design (no selling data, 13+)", "Practice that targets real gaps"],
      elements: [
        { label: "House", at: [0, 1], size: [3, 3], h: 50, kind: "house", action: "goto-page:/parents/", tip: "Open the parents page" },
        { label: "Pillar: price", at: [5, 1], size: [1, 1], h: 30, kind: "pillar", action: "parents.card:0", tip: "Clear on price" },
        { label: "Pillar: privacy", at: [5, 3], size: [1, 1], h: 30, kind: "pillar", accent: "brand", action: "parents.card:1", tip: "Private by design" },
        { label: "Pillar: targeted practice", at: [5, 5], size: [1, 1], h: 30, kind: "pillar", action: "parents.card:2", tip: "Practice that targets real gaps" }
      ],
      demo: [[4, 4], [4, 3], [4, 2], [4, 1], [4, 2], [4, 3], [4, 4], [4, 5], [3, 5], [3, 4]],
      ball: "Rolls up to the porch, then passes the three pillars; each rises as the ball reaches it and its text appears.",
      camera: "Calm, wider shot; slower movement than the student sections.",
      mobile: "Pillars become three HTML cards; the house stays in the background."
    },
    {
      id: "builders", n: 8, name: "Builders", center: [49, 41], stop: [3, 3], tint: "#93ADFF",
      cam: { zoom: 0.8, pitch: 0.55 },
      content: ["Founder photos and one-line backgrounds", "Math reviewer with credentials", "Real people only"],
      elements: [
        { label: "Founder pedestal", at: [1, 1], size: [1, 1], h: 36, kind: "pedestal", action: "builders.person:0", tip: "Founder" },
        { label: "Co-founder pedestal", at: [1, 4], size: [1, 1], h: 36, kind: "pedestal", action: "builders.person:1", tip: "Co-founder" },
        { label: "Math reviewer pedestal", at: [4, 1], size: [1, 1], h: 36, kind: "pedestal", action: "builders.person:2", tip: "Math reviewer" }
      ],
      demo: [[2, 3], [2, 2], [2, 1], [2, 2], [2, 3], [2, 4], [3, 4], [3, 3], [3, 2], [3, 1]],
      ball: "Stops in front of each pedestal; the person's card turns to face the camera and their bio opens.",
      camera: "Steady, slightly closer, so faces read clearly.",
      mobile: "Cards stack vertically in HTML; the pedestals stay as a backdrop."
    },
    {
      id: "faq", n: 9, name: "FAQ", center: [47, 55], stop: [3, 3], tint: "#2E54F2",
      cam: { zoom: 0.95, pitch: 0.6 },
      content: ["When does it launch?", "How much will it cost?", "Is it affiliated with College Board?", "Which devices?", "What happens to my email?", "GMAT and GRE?"],
      elements: [
        { label: "Q: Launch date", at: [1, 1], size: [1, 1], h: 26, kind: "cube", action: "faq.open:0", tip: "When does it launch?" },
        { label: "Q: Price", at: [1, 3], size: [1, 1], h: 26, kind: "cube", action: "faq.open:1", tip: "How much will it cost?" },
        { label: "Q: College Board", at: [1, 5], size: [1, 1], h: 26, kind: "cube", action: "faq.open:2", tip: "Is this affiliated with College Board?" },
        { label: "Q: Devices", at: [5, 1], size: [1, 1], h: 26, kind: "cube", action: "faq.open:3", tip: "Which devices does it work on?" },
        { label: "Q: Email use", at: [5, 5], size: [1, 1], h: 26, kind: "cube", action: "faq.open:4", tip: "What do you do with my email?" },
        { label: "Q: GMAT and GRE", at: [5, 3], size: [1, 1], h: 26, kind: "cube", action: "faq.open:5", tip: "What about GMAT and GRE?" }
      ],
      demo: [[2, 3], [2, 2], [2, 1], [2, 2], [2, 3], [3, 3], [4, 3], [4, 2], [4, 1]],
      ball: "Bumps a question cube when the visitor taps it; the cube pops open and the answer shows in an HTML panel.",
      camera: "Holds still so the answer panel is easy to read.",
      mobile: "Questions are a plain accordion under the world, so all answers are readable without the 3D."
    },
    {
      id: "footer", n: 10, name: "Footer", center: [57, 57], stop: [3, 3], tint: "#93ADFF",
      cam: { zoom: 1.55, pitch: 0.7 },
      content: ["Last waitlist form", "SAT® disclaimer", "Privacy, Terms, Contact"],
      elements: [
        { label: "Waitlist flag", at: [1, 3], size: [1, 1], h: 76, kind: "flag", accent: "trick", action: "footer.join", tip: "Join the waitlist" },
        { label: "Disclaimer stone", at: [5, 1], size: [1, 3], h: 10, kind: "stone" },
        { label: "Privacy", at: [3, 5], size: [1, 1], h: 30, kind: "post", text: "Privacy", action: "goto-page:/privacy/", tip: "Privacy policy" },
        { label: "Terms", at: [4, 5], size: [1, 1], h: 30, kind: "post", text: "Terms", action: "goto-page:/terms/", tip: "Terms" },
        { label: "Contact", at: [5, 5], size: [1, 1], h: 30, kind: "post", text: "Contact", action: "contact", tip: "Contact us" }
      ],
      demo: [[2, 3], [2, 2], [2, 3], [3, 3]],
      ball: "Parks next to the flag. After a visitor joins, the flag rises and the ball does a small hop. This is the edge of the world.",
      camera: "Pulls back to show the whole road behind the ball, a recap of the journey.",
      mobile: "Same; links and disclaimer are plain HTML text."
    }
  ]
};
