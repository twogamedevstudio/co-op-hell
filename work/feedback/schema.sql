CREATE TABLE IF NOT EXISTS feedback (
  id TEXT PRIMARY KEY NOT NULL,
  week TEXT NOT NULL,
  createdAt TEXT NOT NULL,
  entry TEXT NOT NULL,
  text TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS feedback_week ON feedback(week, createdAt);
CREATE INDEX IF NOT EXISTS feedback_time ON feedback(createdAt);

CREATE TABLE IF NOT EXISTS decisions (
  week TEXT NOT NULL,
  gameId TEXT NOT NULL,
  action TEXT NOT NULL,
  note TEXT NOT NULL,
  revision INTEGER NOT NULL,
  createdAt TEXT NOT NULL,
  PRIMARY KEY (week, gameId, revision)
);

CREATE TABLE IF NOT EXISTS leaderboard (
  id TEXT PRIMARY KEY NOT NULL,
  mode TEXT NOT NULL CHECK (mode IN ('story', 'endless')),
  team TEXT NOT NULL,
  best INTEGER NOT NULL,
  wins INTEGER NOT NULL,
  losses INTEGER NOT NULL,
  ms INTEGER NOT NULL,
  createdAt TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS leaderboard_mode_time ON leaderboard(mode, createdAt);
CREATE INDEX IF NOT EXISTS leaderboard_time ON leaderboard(createdAt);
