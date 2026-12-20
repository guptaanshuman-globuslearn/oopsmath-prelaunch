/* Entry for every page except home: styles, nav, waitlist forms. */
import "./styles/site.css";
import { initNav } from "./site/nav.js";
import { initWaitlist } from "./site/waitlist.js";

initNav();
initWaitlist();
