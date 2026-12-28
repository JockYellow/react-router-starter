-- Isolated travel guide tables. No existing app data is modified.
CREATE TABLE IF NOT EXISTS trip_guide_meta (key TEXT PRIMARY KEY, value TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS trip_guide_places (
 price_min REAL,
 price_max REAL,
 duration_min REAL,
 duration_max REAL,
 waiting_minutes INTEGER,
 opening_hours TEXT NOT NULL DEFAULT '',
 last_order TEXT NOT NULL DEFAULT '',
 meal_types TEXT NOT NULL DEFAULT '[]',
 tags TEXT NOT NULL DEFAULT '[]',
 indoor_type TEXT NOT NULL DEFAULT '',
 weather_tags TEXT NOT NULL DEFAULT '[]',
 reservation_required INTEGER,
 verified_at TEXT NOT NULL DEFAULT '',
 id TEXT PRIMARY KEY, day INTEGER NOT NULL CHECK(day BETWEEN 0 AND 3), name TEXT NOT NULL,
 category TEXT NOT NULL, area TEXT NOT NULL DEFAULT '', description TEXT NOT NULL DEFAULT '',
 duration TEXT NOT NULL DEFAULT '', price TEXT NOT NULL DEFAULT '', status TEXT NOT NULL DEFAULT '待確認',
 notes TEXT NOT NULL DEFAULT '', address TEXT NOT NULL DEFAULT '', lat REAL, lng REAL,
 source_url TEXT NOT NULL DEFAULT '', booking_url TEXT NOT NULL DEFAULT '', photo_url TEXT NOT NULL DEFAULT '',
 photo_credit TEXT NOT NULL DEFAULT '', rank TEXT NOT NULL DEFAULT '', updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS trip_guide_slots (
 time_mode TEXT CHECK(time_mode IN ('fixed','preferred','flexible')),
 period TEXT NOT NULL DEFAULT '',
 sort_order INTEGER NOT NULL DEFAULT 0,
 estimated_minutes INTEGER,
 buffer_minutes INTEGER,
 travel_minutes INTEGER,
 is_required INTEGER NOT NULL DEFAULT 0,
 participant TEXT NOT NULL DEFAULT 'both',
 completed_at TEXT,
 booking_status TEXT NOT NULL DEFAULT '',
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
CREATE TABLE IF NOT EXISTS trip_guide_visits (slot_id TEXT NOT NULL REFERENCES trip_guide_slots(id) ON DELETE CASCADE, place_id TEXT NOT NULL REFERENCES trip_guide_places(id), position INTEGER NOT NULL DEFAULT 0, completed_at TEXT, PRIMARY KEY(slot_id,place_id));
