-- One row per mission per table, keyed by the mission's index in src/shared/missions.ts.
-- The missions themselves are content in the bundle, not rows: there is one student, so
-- nothing here is keyed by a user either.

-- What the student wrote to practise from. Autosaved as they type.
CREATE TABLE drafts (
  mission     INTEGER PRIMARY KEY CHECK (mission >= 0),
  text        TEXT    NOT NULL,
  updated_at  TEXT    NOT NULL
);

-- The audio sent to the teacher. Only the latest is kept: the student may replace it
-- until the teacher gives feedback, and the server refuses after that.
CREATE TABLE submissions (
  mission      INTEGER PRIMARY KEY CHECK (mission >= 0),
  audio        BLOB    NOT NULL,
  mime         TEXT    NOT NULL,
  duration_ms  INTEGER NOT NULL CHECK (duration_ms >= 0),
  sent_at      TEXT    NOT NULL
);

-- The teacher's answer: text, and optionally a spoken reply.
CREATE TABLE feedback (
  mission            INTEGER PRIMARY KEY REFERENCES submissions (mission) ON DELETE CASCADE,
  text               TEXT    NOT NULL DEFAULT '',
  audio              BLOB,
  audio_mime         TEXT,
  audio_duration_ms  INTEGER,
  updated_at         TEXT    NOT NULL,
  -- When the student opened it. Cleared when the teacher changes it, so an edit is new again.
  seen_at            TEXT,
  CHECK ((audio IS NULL) = (audio_mime IS NULL))
);
