-- Run only against the existing dedicated darts database, after backing it up.
ALTER TABLE games
    MODIFY COLUMN game_status ENUM('submitted', 'corrected', 'voided', 'unfinished')
        NOT NULL DEFAULT 'submitted';
