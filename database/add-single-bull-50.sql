-- Back up and run once against the existing dedicated darts database.
-- Existing single-bull games retain their original 25/25 scoring.
ALTER TABLE games
    ADD COLUMN single_bull_50 BOOLEAN NOT NULL DEFAULT FALSE AFTER double_bull;
