-- Isolated travel guide tables. No existing app data is modified.
CREATE TABLE IF NOT EXISTS trip_guide_meta (key TEXT PRIMARY KEY, value TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS trip_guide_places (
 id TEXT PRIMARY KEY, day INTEGER NOT NULL CHECK(day BETWEEN 0 AND 3), name TEXT NOT NULL,
 category TEXT NOT NULL, area TEXT NOT NULL DEFAULT '', description TEXT NOT NULL DEFAULT '',
 duration TEXT NOT NULL DEFAULT '', price TEXT NOT NULL DEFAULT '', status TEXT NOT NULL DEFAULT '待確認',
 notes TEXT NOT NULL DEFAULT '', address TEXT NOT NULL DEFAULT '', lat REAL, lng REAL,
 source_url TEXT NOT NULL DEFAULT '', booking_url TEXT NOT NULL DEFAULT '', photo_url TEXT NOT NULL DEFAULT '',
 photo_credit TEXT NOT NULL DEFAULT '', rank TEXT NOT NULL DEFAULT '', updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS trip_guide_slots (
 id TEXT PRIMARY KEY, day INTEGER NOT NULL CHECK(day BETWEEN 1 AND 3), start_time TEXT NOT NULL, end_time TEXT NOT NULL,
 title TEXT NOT NULL, kind TEXT NOT NULL CHECK(kind IN ('fixed','main','flex')), notes TEXT NOT NULL DEFAULT '',
 selected_place_id TEXT REFERENCES trip_guide_places(id), skipped INTEGER NOT NULL DEFAULT 0 CHECK(skipped IN (0,1)),
 updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS trip_guide_options (
 slot_id TEXT NOT NULL REFERENCES trip_guide_slots(id), place_id TEXT NOT NULL REFERENCES trip_guide_places(id),
 position INTEGER NOT NULL DEFAULT 0, PRIMARY KEY(slot_id,place_id)
);
CREATE TABLE IF NOT EXISTS trip_guide_reactions (
 role TEXT NOT NULL CHECK(role IN ('owner','guest')), place_id TEXT NOT NULL REFERENCES trip_guide_places(id),
 favorite INTEGER NOT NULL DEFAULT 0 CHECK(favorite IN (0,1)), vote INTEGER NOT NULL DEFAULT 0 CHECK(vote IN (0,1)),
 PRIMARY KEY(role,place_id)
);
CREATE TABLE IF NOT EXISTS trip_guide_checklist (
 id TEXT PRIMARY KEY, title TEXT NOT NULL, notes TEXT NOT NULL DEFAULT '', done INTEGER NOT NULL DEFAULT 0 CHECK(done IN (0,1)),
 position INTEGER NOT NULL DEFAULT 0, updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS trip_guide_places_day ON trip_guide_places(day,category);
CREATE INDEX IF NOT EXISTS trip_guide_slots_day ON trip_guide_slots(day,start_time);
