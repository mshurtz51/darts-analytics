-- Back up and run once against the existing dedicated darts database.
ALTER TABLE games
    MODIFY COLUMN game_type ENUM('x01', 'cricket', 'free_practice', '121') NOT NULL,
    MODIFY COLUMN game_status ENUM('submitted', 'corrected', 'voided', 'unfinished') NOT NULL DEFAULT 'submitted',
    ADD COLUMN double_bull BOOLEAN NOT NULL DEFAULT TRUE AFTER double_out;
