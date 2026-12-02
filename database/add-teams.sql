-- Run on the existing dedicated darts database after making a backup.
-- ADD COLUMN IF NOT EXISTS is MariaDB syntax (host is MariaDB 11.4); on MySQL 8, run only once.
ALTER TABLE game_players
    ADD COLUMN IF NOT EXISTS team_number TINYINT UNSIGNED NULL;
