CREATE TABLE daily_learning_counts (
  day_utc TEXT NOT NULL,
  event TEXT NOT NULL,
  landing_path TEXT NOT NULL,
  destination_path TEXT NOT NULL,
  referral TEXT NOT NULL,
  event_count INTEGER NOT NULL DEFAULT 1 CHECK (event_count > 0),
  PRIMARY KEY (day_utc, event, landing_path, destination_path, referral)
) WITHOUT ROWID;
