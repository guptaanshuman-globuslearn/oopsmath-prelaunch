export const TIERS = [
  { at: 1, reward: "The trick sheet" },
  { at: 3, reward: "Early access" },
  { at: 5, reward: "A free month" },
];

export function tiersFor(confirmedReferrals) {
  return TIERS.map(t => ({ ...t, unlocked: confirmedReferrals >= t.at }));
}
