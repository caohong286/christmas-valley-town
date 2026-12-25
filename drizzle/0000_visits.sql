CREATE TABLE tour_sessions (
  day TEXT NOT NULL,
  session_id TEXT NOT NULL,
  PRIMARY KEY (day, session_id)
) WITHOUT ROWID;
--> statement-breakpoint
CREATE TABLE tour_counts (
  day TEXT PRIMARY KEY NOT NULL,
  visits INTEGER NOT NULL CHECK (visits >= 0)
);
--> statement-breakpoint
CREATE TRIGGER count_new_tour AFTER INSERT ON tour_sessions
BEGIN
  INSERT INTO tour_counts (day, visits) VALUES (NEW.day, 1)
    ON CONFLICT (day) DO UPDATE SET visits = visits + 1;
  DELETE FROM tour_sessions WHERE day < date(NEW.day, '-1 day');
END;
