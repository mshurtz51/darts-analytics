-- Safe to re-run after a partial failure. Run on the dedicated darts database after making a backup.
CREATE TABLE IF NOT EXISTS locations (
    location_name VARCHAR(120) NOT NULL,
    PRIMARY KEY (location_name)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

INSERT IGNORE INTO locations (location_name)
SELECT DISTINCT TRIM(location_name) COLLATE utf8mb4_unicode_ci
FROM games
WHERE location_name IS NOT NULL AND TRIM(location_name) <> '';
