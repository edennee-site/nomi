CREATE TABLE IF NOT EXISTS users (
  uid INTEGER PRIMARY KEY,
  name TEXT,
  tz INTEGER DEFAULT 300,
  summary TEXT DEFAULT '{}',
  updated INTEGER,
  sent TEXT,
  muted INTEGER DEFAULT 0
);
CREATE TABLE IF NOT EXISTS usage (
  uid INTEGER,
  day TEXT,
  n INTEGER DEFAULT 0,
  PRIMARY KEY (uid, day)
);

CREATE TABLE IF NOT EXISTS diary (uid INTEGER PRIMARY KEY, rev INTEGER NOT NULL, at INTEGER, data TEXT NOT NULL);

-- запасные копии дневника (одна на день, 14 дней), см. diaryBackup в worker.js
CREATE TABLE IF NOT EXISTS diary_bak (uid INTEGER NOT NULL, day TEXT NOT NULL, rev INTEGER, data TEXT NOT NULL, PRIMARY KEY (uid, day));
