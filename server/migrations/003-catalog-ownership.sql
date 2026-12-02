ALTER TABLE games ADD COLUMN ownership TEXT NOT NULL DEFAULT 'external' CHECK(ownership IN ('external','first_party'));
PRAGMA user_version=3;
