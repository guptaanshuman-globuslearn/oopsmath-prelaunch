/*
  OpsMath prelaunch world: the single source of truth for the layout.
  The 2D blueprint reads this file now; the 3D build will read the same data later.

  Coordinates are tiles on one isometric grid:
    i grows toward the bottom-right of the screen, j toward the bottom-left.
    Each zone is 7 x 7 tiles. "at" and "stop" are local to the zone (0..6).
    Local (0,0) is the zone's back corner (top of the screen), (6,6) its front corner.
  Heights are in blueprint pixels and only show how tall an object should read.
*/
window.WORLD = {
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
      id: "hero", n: 1, name: "Hero", center: [3, 3], stop: [3, 3], tint: "#5B3DF5",
      content: ["Headline and one-line pitch", "Main call to action: Try a trick", "Waitlist: email field and Join button"],
      elements: [
        { label: "3D wordmark wall", at: [0, 0], size: [1, 6], h: 70, kind: "wall" },
        { label: "Waitlist console", at: [2, 5], size: [2, 1], h: 24, kind: "console" },
        { label: "CTA pad: Try a trick", at: [5, 4], size: [1, 1], h: 4, kind: "pad", accent: true },
        { label: "Signpost to Zone 2", at: [6, 2], size: [1, 1], h: 34, kind: "post" }
      ],
      demo: [[3, 4], [4, 4], [5, 4]],
      ball: "Drops onto the stop tile after the text has loaded, squashes and bounces once, then opens its eyes and idles with them following the cursor. Rolls onto the CTA pad on hover; a click on Try a trick sends it down the road; joining the waitlist sends it to the console, which lights up, and it hops.",
      camera: "Starts close on the ball and the headline, then eases back to show the road leading out.",
      mobile: "Headline and waitlist sit in an HTML card over the top of the world; the ball stays in view under it."
    },
    {
      id: "trick", n: 2, name: "Try a trick", center: [13, 5], stop: [3, 3], tint: "#D4F55A",
      content: ["One original SAT-style question with a 95-second timer", "Answers A to D", "Long way vs trick way, side by side"],
      elements: [
        { label: "Question board", at: [0, 1], size: [1, 4], h: 60, kind: "wall" },
        { label: "Trick card (flips)", at: [2, 0], size: [2, 1], h: 42, kind: "card", accent: true },
        { label: "95 s timer tower", at: [1, 5], size: [1, 1], h: 52, kind: "tower" },
        { label: "A", at: [5, 1], size: [1, 1], h: 4, kind: "pad" },
        { label: "B", at: [5, 2], size: [1, 1], h: 4, kind: "pad", accent: true },
        { label: "C", at: [5, 4], size: [1, 1], h: 4, kind: "pad" },
        { label: "D", at: [5, 5], size: [1, 1], h: 4, kind: "pad" }
      ],
      demo: [[4, 3], [4, 2], [5, 2], [4, 2], [3, 2], [3, 1]],
      ball: "Waits on the stop tile while the timer runs. The visitor picks an answer by tapping a floor tile; the ball rolls onto it. Right answer: the tile lights up and the ball rolls to the trick card, which flips. Wrong answer: the tile shakes, then the card flips to show the trick.",
      camera: "Locks to a fixed angle that shows the board, the four answer tiles and the card together.",
      mobile: "Answer tiles get larger tap targets; the long way and trick way open as a bottom sheet."
    },
    {
      id: "snap", n: 3, name: "Snap a question", center: [11, 19], stop: [4, 3], tint: "#A898FF",
      content: ["What Snap a question does, in 3 steps", "Sample question run through the scanner", "At launch label"],
      elements: [
        { label: "Conveyor", at: [1, 1], size: [1, 4], h: 6, kind: "belt" },
        { label: "Scanner arch (camera)", at: [3, 1], size: [1, 3], h: 54, kind: "arch" },
        { label: "Tag: question type", at: [5, 1], size: [1, 1], h: 14, kind: "pad" },
        { label: "Tag: the trick", at: [5, 3], size: [1, 1], h: 14, kind: "pad", accent: true },
        { label: "Tag: similar question", at: [5, 5], size: [1, 1], h: 14, kind: "pad" },
        { label: "At launch sign", at: [0, 5], size: [1, 1], h: 40, kind: "post" }
      ],
      demo: [[4, 2], [4, 1], [5, 1], [5, 2], [5, 3], [5, 4], [5, 5], [4, 5], [4, 4], [4, 3]],
      ball: "Pushes a question card onto the conveyor, waits while it passes under the scanner, then visits the three tags in order: question type, trick, similar question.",
      camera: "Slow pan along the conveyor, ending on the three tags.",
      mobile: "The three tags become a swipeable row of cards under the world."
    },
    {
      id: "flow", n: 4, name: "Flow of learning", center: [25, 17], stop: [2, 3], tint: "#5B3DF5",
      content: ["Learn the trick", "Practise and mock", "Mistake book", "Fixed: back to practice until it sticks"],
      elements: [
        { label: "1 Learn the trick", at: [1, 1], size: [1, 1], h: 18, kind: "step" },
        { label: "2 Practise & mock", at: [1, 5], size: [1, 1], h: 26, kind: "step" },
        { label: "3 Mistake book", at: [5, 5], size: [1, 1], h: 30, kind: "book", accent: true },
        { label: "4 Fixed", at: [5, 1], size: [1, 1], h: 36, kind: "step" },
        { label: "Loop sign", at: [3, 3], size: [1, 1], h: 30, kind: "post" }
      ],
      demo: [[2, 2], [2, 1], [2, 2], [2, 3], [2, 4], [2, 5], [3, 5], [4, 5], [4, 4], [4, 3], [4, 2], [4, 1], [3, 1], [2, 1], [2, 2], [2, 3]],
      ball: "Rolls the loop once, pausing on each step: a wrong-answer chip drops into the mistake book and comes back out as practice, then the step turns to Fixed.",
      camera: "Rises a little higher so the whole loop is in frame.",
      mobile: "Steps are also listed as a numbered HTML list below the world."
    },
    {
      id: "builders", n: 5, name: "Builders", center: [23, 31], stop: [3, 3], tint: "#A898FF",
      content: ["Founder photos and one-line backgrounds", "Math reviewer with credentials", "Real people only"],
      elements: [
        { label: "Founder pedestal", at: [1, 1], size: [1, 1], h: 36, kind: "pedestal" },
        { label: "Co-founder pedestal", at: [1, 4], size: [1, 1], h: 36, kind: "pedestal" },
        { label: "Math reviewer pedestal", at: [4, 1], size: [1, 1], h: 36, kind: "pedestal" }
      ],
      demo: [[2, 3], [2, 2], [2, 1], [2, 2], [2, 3], [2, 4], [3, 4], [3, 3], [3, 2], [3, 1]],
      ball: "Stops in front of each pedestal; the person's card turns to face the camera and their bio opens.",
      camera: "Steady, slightly closer, so faces read clearly.",
      mobile: "Cards stack vertically in HTML; the pedestals stay as a backdrop."
    },
    {
      id: "parents", n: 6, name: "For parents", center: [37, 29], stop: [3, 4], tint: "#D4F55A",
      content: ["Clear on price (USD, shown before signup)", "Private by design (no selling data, 13+)", "Practice that targets real gaps"],
      elements: [
        { label: "House", at: [0, 1], size: [3, 3], h: 50, kind: "house" },
        { label: "Pillar: price", at: [5, 1], size: [1, 1], h: 30, kind: "pillar" },
        { label: "Pillar: privacy", at: [5, 3], size: [1, 1], h: 30, kind: "pillar", accent: true },
        { label: "Pillar: targeted practice", at: [5, 5], size: [1, 1], h: 30, kind: "pillar" }
      ],
      demo: [[4, 4], [4, 3], [4, 2], [4, 1], [4, 2], [4, 3], [4, 4], [4, 5], [3, 5], [3, 4]],
      ball: "Rolls up to the porch, then passes the three pillars; each rises as the ball reaches it and its text appears.",
      camera: "Calm, wider shot; slower movement than the student sections.",
      mobile: "Pillars become three HTML cards; the house stays in the background."
    },
    {
      id: "faq", n: 7, name: "FAQ", center: [35, 43], stop: [3, 3], tint: "#5B3DF5",
      content: ["When does it launch?", "How much will it cost?", "Is it affiliated with College Board?", "Which devices?", "What happens to my email?"],
      elements: [
        { label: "Q: Launch date", at: [1, 1], size: [1, 1], h: 26, kind: "cube" },
        { label: "Q: Price", at: [1, 3], size: [1, 1], h: 26, kind: "cube" },
        { label: "Q: College Board", at: [1, 5], size: [1, 1], h: 26, kind: "cube", accent: true },
        { label: "Q: Devices", at: [5, 1], size: [1, 1], h: 26, kind: "cube" },
        { label: "Q: Email use", at: [5, 5], size: [1, 1], h: 26, kind: "cube" }
      ],
      demo: [[2, 3], [2, 2], [2, 1], [2, 2], [2, 3], [3, 3], [4, 3], [4, 2], [4, 1]],
      ball: "Bumps a question cube when the visitor taps it; the cube pops open and the answer shows in an HTML panel.",
      camera: "Holds still so the answer panel is easy to read.",
      mobile: "Questions are a plain accordion under the world, so all answers are readable without the 3D."
    },
    {
      id: "footer", n: 8, name: "Footer", center: [45, 45], stop: [3, 3], tint: "#A898FF",
      content: ["Last waitlist form", "SAT® disclaimer", "Privacy, Terms, Contact"],
      elements: [
        { label: "Waitlist flag", at: [1, 3], size: [1, 1], h: 76, kind: "flag", accent: true },
        { label: "Disclaimer stone", at: [5, 1], size: [1, 3], h: 10, kind: "stone" },
        { label: "Privacy", at: [3, 5], size: [1, 1], h: 30, kind: "post" },
        { label: "Terms", at: [4, 5], size: [1, 1], h: 30, kind: "post" },
        { label: "Contact", at: [5, 5], size: [1, 1], h: 30, kind: "post" }
      ],
      demo: [[2, 3], [2, 2], [2, 3], [3, 3]],
      ball: "Parks next to the flag. After a visitor joins, the flag rises and the ball does a small hop. This is the edge of the world.",
      camera: "Pulls back to show the whole road behind the ball, a recap of the journey.",
      mobile: "Same; links and disclaimer are plain HTML text."
    }
  ]
};
