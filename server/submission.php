<?php
declare(strict_types=1);

final class DartsIdempotencyConflict extends RuntimeException
{
}

function darts_new_uuid(): string
{
    $bytes = random_bytes(16);
    $bytes[6] = chr((ord($bytes[6]) & 0x0f) | 0x40);
    $bytes[8] = chr((ord($bytes[8]) & 0x3f) | 0x80);
    $hex = bin2hex($bytes);

    return substr($hex, 0, 8) . '-' . substr($hex, 8, 4) . '-'
        . substr($hex, 12, 4) . '-' . substr($hex, 16, 4) . '-' . substr($hex, 20);
}

function darts_duplicate_submission(PDO $pdo, string $submissionId, string $submissionHash): ?array
{
    $statement = $pdo->prepare(
        'SELECT game_id, submitted_at, submission_hash FROM games WHERE submission_id = ?',
    );
    $statement->execute([$submissionId]);
    $row = $statement->fetch();
    if (is_array($row) && !hash_equals($submissionHash, (string) $row['submission_hash'])) {
        throw new DartsIdempotencyConflict('This submission id was already used for different game data.');
    }

    return is_array($row) ? $row : null;
}

function darts_resolve_player(PDO $pdo, array $player): string
{
    $lookup = $pdo->prepare('SELECT player_id FROM players WHERE username = ? FOR UPDATE');
    $lookup->execute([$player['username']]);
    $existingId = $lookup->fetchColumn();
    if (is_string($existingId)) {
        return $existingId;
    }

    $playerId = darts_new_uuid();
    try {
        $insert = $pdo->prepare(
            'INSERT INTO players (player_id, display_name, username) VALUES (?, ?, ?)',
        );
        $insert->execute([$playerId, $player['display_name'], $player['username']]);
        return $playerId;
    } catch (PDOException $error) {
        if ((int) ($error->errorInfo[1] ?? 0) !== 1062) {
            throw $error;
        }

        $lookup->execute([$player['username']]);
        $existingId = $lookup->fetchColumn();
        if (is_string($existingId)) {
            return $existingId;
        }
        throw $error;
    }
}

function darts_store_submission(PDO $pdo, array $game): array
{
    $submissionHash = hash(
        'sha256',
        json_encode($game, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_THROW_ON_ERROR),
    );
    try {
        $pdo->beginTransaction();
        $existing = darts_duplicate_submission($pdo, $game['submission_id'], $submissionHash);
        if ($existing !== null) {
            $pdo->commit();
            return [
                'duplicate' => true,
                'game_id' => $existing['game_id'],
                'submitted_at' => $existing['submitted_at'],
            ];
        }

        $playerIdMap = [];
        foreach ($game['players'] as $player) {
            $playerIdMap[$player['client_id']] = darts_resolve_player($pdo, $player);
        }
        $winnerId = $playerIdMap[$game['winner_client_id']];
        $gameId = darts_new_uuid();
        $gameInsert = $pdo->prepare(
            'INSERT INTO games (
                game_id, submission_id, submission_hash, game_type, game_context, location_name,
                starting_score, double_in, double_out, winner_player_id,
                started_at, completed_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
        );
        $gameInsert->execute([
            $gameId,
            $game['submission_id'],
            $submissionHash,
            $game['game_type'],
            $game['game_context'],
            $game['location_name'],
            $game['starting_score'],
            $game['double_in'] === null ? null : (int) $game['double_in'],
            $game['double_out'] === null ? null : (int) $game['double_out'],
            $winnerId,
            $game['started_at'],
            $game['completed_at'],
        ]);

        $gamePlayerInsert = $pdo->prepare(
            'INSERT INTO game_players (game_id, player_id, player_order) VALUES (?, ?, ?)',
        );
        foreach ($game['players'] as $index => $player) {
            $gamePlayerInsert->execute([$gameId, $playerIdMap[$player['client_id']], $index + 1]);
        }

        $turnInsert = $pdo->prepare(
            'INSERT INTO turns (
                turn_id, game_id, player_id, turn_number, player_score_before,
                player_score_after, raw_turn_score, credited_turn_score, is_bust
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
        );
        $throwInsert = $pdo->prepare(
            'INSERT INTO throws (
                throw_id, turn_id, dart_number, segment_number, ring, raw_points, entry_method
            ) VALUES (?, ?, ?, ?, ?, ?, ?)',
        );
        foreach ($game['rounds'] as $round) {
            $turnId = darts_new_uuid();
            $turnInsert->execute([
                $turnId,
                $gameId,
                $playerIdMap[$round['player_client_id']],
                $round['number'],
                $round['score_before'],
                $round['score_after'],
                $round['raw_turn_score'],
                $round['credited_turn_score'],
                (int) $round['is_bust'],
            ]);
            foreach ($round['throws'] as $throw) {
                $throwInsert->execute([
                    darts_new_uuid(),
                    $turnId,
                    $throw['dart_number'],
                    $throw['segment_number'],
                    $throw['ring'],
                    $throw['raw_points'],
                    'manual_ui',
                ]);
            }
        }

        $pdo->commit();
        return [
            'duplicate' => false,
            'game_id' => $gameId,
            'submitted_at' => gmdate('Y-m-d H:i:s'),
        ];
    } catch (Throwable $error) {
        if ($pdo->inTransaction()) {
            $pdo->rollBack();
        }
        if ($error instanceof PDOException && (int) ($error->errorInfo[1] ?? 0) === 1062) {
            $existing = darts_duplicate_submission($pdo, $game['submission_id'], $submissionHash);
            if ($existing !== null) {
                return [
                    'duplicate' => true,
                    'game_id' => $existing['game_id'],
                    'submitted_at' => $existing['submitted_at'],
                ];
            }
        }
        throw $error;
    }
}
