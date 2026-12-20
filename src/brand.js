/*
  One place for everything a rename or a launch changes (brand kit: "name stays swappable").
  Read by the build (vite.config.js fills {{brand.*}} in HTML) and by the browser code.
  The production URL comes from VITE_SITE_URL at build time; see .env.example.
*/
export const brand = {
  name: "OopsMath",
  tagline: "Every SAT® Math question type has a fastest way. Learn it.",
  description: "Trick-first SAT® Math prep: the fastest reliable method for every question type, and a mistake book that fixes you trick by trick.",
  contactEmail: "hello@oopsmath.com", // placeholder until the domain is cleared
  disclaimer: "SAT® is a trademark registered by the College Board, which is not affiliated with, and does not endorse, this website.",
  themeColor: "#2E54F2",
  locale: "en_US",
};

// Waitlist behaviour shared by the page and the API contract (server/ enforces the real rules).
export const waitlist = {
  endpoint: "/api/waitlist",
  showCountFrom: 500,
  tiers: [
    { at: 1, reward: "The trick sheet" },
    { at: 3, reward: "Early access" },
    { at: 5, reward: "A free month" },
  ],
};
