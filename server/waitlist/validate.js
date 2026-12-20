import { isDisposableDomain } from "./disposable-domains.js";

const EMAIL_RE = /^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+@(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/;
export const REF_RE = /^[A-Za-z0-9_-]{1,32}$/;
export const ROLES = new Set(["student", "parent"]);
export const GRAD_YEAR_MIN = 2025;
export const GRAD_YEAR_MAX = 2035;

export function normalizeEmail(raw) {
  return typeof raw === "string" ? raw.trim().toLowerCase() : "";
}

/** @returns {null | "invalid_email" | "disposable_email"} */
export function checkEmail(email) {
  if (!email || email.length > 254) return "invalid_email";
  if (!EMAIL_RE.test(email)) return "invalid_email";
  const [local, domain] = [email.slice(0, email.lastIndexOf("@")), email.slice(email.lastIndexOf("@") + 1)];
  if (local.length > 64 || local.startsWith(".") || local.endsWith(".") || local.includes("..")) return "invalid_email";
  if (isDisposableDomain(domain)) return "disposable_email";
  return null;
}

/**
 * Canonical form used to spot self-referral through aliases:
 * drops "+tag" everywhere, and dots for Gmail.
 */
export function canonicalEmail(email) {
  let [local, domain] = [email.slice(0, email.lastIndexOf("@")), email.slice(email.lastIndexOf("@") + 1)];
  if (domain === "googlemail.com") domain = "gmail.com";
  local = local.split("+")[0];
  if (domain === "gmail.com") local = local.replace(/\./g, "");
  return `${local}@${domain}`;
}

export function cleanRef(ref) {
  return typeof ref === "string" && REF_RE.test(ref) ? ref : null;
}

export function cleanSource(source) {
  if (typeof source !== "string") return null;
  const s = source.replace(/[^\w .:/#?&=-]/g, "").trim().slice(0, 64);
  return s || null;
}
