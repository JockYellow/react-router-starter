ALTER TABLE trip_guide_duo_todos ADD COLUMN author TEXT CHECK(author IN ('owner','guest') OR author IS NULL);
