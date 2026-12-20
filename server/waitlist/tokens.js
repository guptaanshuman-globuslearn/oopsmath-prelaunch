import { createHash, createHmac, randomBytes, randomInt } from "node:crypto";

// No 0/O, 1/l/I: codes get read aloud and typed.
const CODE_ALPHABET = "23456789abcdefghijkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ";

export function newReferralCode(length = 8) {
  let s = "";
  for (let i = 0; i < length; i++) s += CODE_ALPHABET[randomInt(CODE_ALPHABET.length)];
  return s;
}

/** 32 random bytes, base64url. */
export function newToken() {
  return randomBytes(32).toString("base64url");
}

export function sha256(value) {
  return createHash("sha256").update(String(value)).digest("hex");
}

export function hashIp(ip, salt) {
  if (!ip) return null;
  return createHmac("sha256", salt).update(String(ip)).digest("hex");
}
