-- Shared private trip card decks and preparation tasks.
CREATE TABLE IF NOT EXISTS trip_guide_duo_cards (
 id TEXT PRIMARY KEY,
 deck TEXT NOT NULL CHECK(deck IN ('photo','talk','flirt','intimacy')),
 kind TEXT NOT NULL CHECK(kind IN ('photo','video','talk','disclosure','activity','intimacy')),
 sort_order INTEGER NOT NULL CHECK(sort_order >= 0),
 title TEXT NOT NULL,
 text TEXT NOT NULL,
 depths TEXT,
 subtitle TEXT,
 quote TEXT,
 UNIQUE(deck,sort_order)
);
CREATE TABLE IF NOT EXISTS trip_guide_duo_decks (
 deck TEXT PRIMARY KEY CHECK(deck IN ('photo','talk','flirt','intimacy')),
 state_json TEXT NOT NULL,
 revision INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS trip_guide_duo_todos (
 id TEXT PRIMARY KEY,
 text TEXT NOT NULL CHECK(length(text) BETWEEN 1 AND 500),
 done INTEGER NOT NULL DEFAULT 0 CHECK(done IN (0,1)),
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS trip_guide_duo_setup (key TEXT PRIMARY KEY);
INSERT INTO trip_guide_duo_todos(id,text)
SELECT 'duo-initial-photobooth','找拍貼機'
WHERE NOT EXISTS (SELECT 1 FROM trip_guide_duo_setup WHERE key='initial-todo');
INSERT OR IGNORE INTO trip_guide_duo_setup(key) VALUES ('initial-todo');
