-- Initial schema for MySQL 8+ or MariaDB 10.2.7+.
-- Import once into a database created for this application.

CREATE TABLE players (
    player_id CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
    display_name VARCHAR(80) NOT NULL,
    username VARCHAR(32) CHARACTER SET ascii COLLATE ascii_general_ci NOT NULL,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3)
        ON UPDATE CURRENT_TIMESTAMP(3),
    PRIMARY KEY (player_id),
    UNIQUE KEY uq_players_username (username)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE locations (
    location_name VARCHAR(120) NOT NULL,
    PRIMARY KEY (location_name)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE games (
    game_id CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
    submission_id CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
    submission_hash CHAR(64) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
    game_type ENUM('x01', 'cricket', 'free_practice', '121') NOT NULL,
    game_context ENUM('practice', 'competitive') NOT NULL,
    location_name VARCHAR(120) NULL,
    game_status ENUM('submitted', 'corrected', 'voided', 'unfinished')
        NOT NULL DEFAULT 'submitted',
    starting_score SMALLINT UNSIGNED NULL,
    double_in BOOLEAN NULL,
    double_out BOOLEAN NULL,
    double_bull BOOLEAN NOT NULL DEFAULT TRUE,
    single_bull_50 BOOLEAN NOT NULL DEFAULT FALSE,
    winner_player_id CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NULL,
    started_at DATETIME(3) NOT NULL,
    completed_at DATETIME(3) NOT NULL,
    submitted_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3)
        ON UPDATE CURRENT_TIMESTAMP(3),
    voided_at DATETIME(3) NULL,
    void_reason VARCHAR(255) NULL,
    PRIMARY KEY (game_id),
    UNIQUE KEY uq_games_submission_id (submission_id),
    KEY ix_games_completed_at (completed_at),
    KEY ix_games_winner_player_id (winner_player_id),
    CONSTRAINT fk_games_winner
        FOREIGN KEY (winner_player_id) REFERENCES players (player_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE game_players (
    game_id CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
    player_id CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
    player_order SMALLINT UNSIGNED NOT NULL,
    team_number TINYINT UNSIGNED NULL,
    PRIMARY KEY (game_id, player_id),
    UNIQUE KEY uq_game_players_order (game_id, player_order),
    CONSTRAINT fk_game_players_game
        FOREIGN KEY (game_id) REFERENCES games (game_id),
    CONSTRAINT fk_game_players_player
        FOREIGN KEY (player_id) REFERENCES players (player_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE turns (
    turn_id CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
    game_id CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
    player_id CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
    turn_number INT UNSIGNED NOT NULL,
    player_score_before INT UNSIGNED NULL,
    player_score_after INT UNSIGNED NULL,
    raw_turn_score SMALLINT UNSIGNED NOT NULL,
    credited_turn_score SMALLINT UNSIGNED NOT NULL,
    is_bust BOOLEAN NOT NULL DEFAULT FALSE,
    PRIMARY KEY (turn_id),
    UNIQUE KEY uq_turns_game_number (game_id, turn_number),
    KEY ix_turns_game_player (game_id, player_id),
    CONSTRAINT fk_turns_game_player
        FOREIGN KEY (game_id, player_id)
        REFERENCES game_players (game_id, player_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE throws (
    throw_id CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
    turn_id CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
    dart_number TINYINT UNSIGNED NOT NULL,
    segment_number TINYINT UNSIGNED NULL,
    ring ENUM(
        'single_inner',
        'single_outer',
        'double',
        'triple',
        'outer_bull',
        'inner_bull',
        'miss',
        'bounce_out'
    ) NOT NULL,
    raw_points SMALLINT UNSIGNED NOT NULL,
    entry_method VARCHAR(32) NOT NULL DEFAULT 'manual_ui',
    recorded_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    PRIMARY KEY (throw_id),
    UNIQUE KEY uq_throws_turn_dart (turn_id, dart_number),
    CONSTRAINT fk_throws_turn
        FOREIGN KEY (turn_id) REFERENCES turns (turn_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE throw_corrections (
    correction_id CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
    throw_id CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
    correction_number SMALLINT UNSIGNED NOT NULL,
    reason VARCHAR(255) NOT NULL,
    previous_state JSON NOT NULL,
    corrected_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    PRIMARY KEY (correction_id),
    UNIQUE KEY uq_throw_corrections_revision (throw_id, correction_number),
    CONSTRAINT fk_throw_corrections_throw
        FOREIGN KEY (throw_id) REFERENCES throws (throw_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
