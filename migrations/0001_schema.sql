
CREATE TABLE drafts (
  mission     INTEGER PRIMARY KEY CHECK (mission >= 0),
  text        TEXT    NOT NULL,
  updated_at  TEXT    NOT NULL
);

CREATE TABLE submissions (
  mission      INTEGER PRIMARY KEY CHECK (mission >= 0),
  audio        BLOB    NOT NULL,
  mime         TEXT    NOT NULL,
  duration_ms  INTEGER NOT NULL CHECK (duration_ms >= 0),
  sent_at      TEXT    NOT NULL
);

CREATE TABLE feedback (
  mission            INTEGER PRIMARY KEY REFERENCES submissions (mission) ON DELETE CASCADE,
  text               TEXT    NOT NULL DEFAULT '',
  audio              BLOB,
  audio_mime         TEXT,
  audio_duration_ms  INTEGER,
  updated_at         TEXT    NOT NULL,
  seen_at            TEXT,
  CHECK ((audio IS NULL) = (audio_mime IS NULL))
);
