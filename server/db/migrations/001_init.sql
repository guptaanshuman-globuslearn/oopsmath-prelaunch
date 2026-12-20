-- Waitlist signups. One row per email.
CREATE TABLE IF NOT EXISTS signups (
  id                   INTEGER PRIMARY KEY AUTOINCREMENT,
  email                TEXT NOT NULL UNIQUE,
  email_canonical      TEXT NOT NULL,
  referral_code        TEXT NOT NULL UNIQUE,
  manage_token_hash    TEXT NOT NULL UNIQUE,
  confirm_token_hash   TEXT UNIQUE,
  unsubscribe_token    TEXT NOT NULL UNIQUE,
  referred_by          INTEGER REFERENCES signups(id),
  confirmed_referrals  INTEGER NOT NULL DEFAULT 0,
  ip_hash              TEXT,
  source               TEXT,
  role                 TEXT,
  grad_year            INTEGER,
  created_at           TEXT NOT NULL,
  confirm_sent_at      TEXT,
  confirmed_at         TEXT,
  referral_credited_at TEXT,
  unsubscribed_at      TEXT
);

CREATE INDEX IF NOT EXISTS signups_referred_by_idx ON signups (referred_by);
CREATE INDEX IF NOT EXISTS signups_email_canonical_idx ON signups (email_canonical);
