<?php
declare(strict_types=1);

require_once __DIR__ . '/bootstrap.php';
require_once __DIR__ . '/validator.php';

function darts_dashboard_cutoff(array $config): ?string
{
    $value = $config['public_dashboard_from_utc'] ?? null;
    if ($value === null || $value === '') {
        return null;
    }
    if (!is_string($value)) {
        throw new RuntimeException('The public dashboard cutoff is invalid.');
    }

    try {
        $cutoff = darts_iso_datetime($value);
    } catch (InvalidArgumentException $error) {
        throw new RuntimeException('The public dashboard cutoff is invalid.', 0, $error);
    }

    return $cutoff->format('Y-m-d H:i:s.v');
}

function darts_dashboard_game_filter(): string
{
    return <<<'SQL'
g.game_status IN ('submitted', 'corrected', 'unfinished')
AND g.game_type IN ('x01', 'cricket', '121')
AND g.completed_at >= :dashboard_from
AND EXISTS (
    SELECT 1
    FROM game_players participant
    WHERE participant.game_id = g.game_id
)
SQL;
}

function darts_dashboard_monthly_rows(PDO $pdo, string $cutoff): array
{
    $checkoutOpportunityCondition = "g.game_type = 'x01'
        AND g.double_in = 0
        AND g.double_out = 1
        AND (g.game_status <> 'unfinished' OR player_turn.darts = 3 OR player_turn.is_bust = 1)
        AND player_turn.player_score_before BETWEEN 2 AND 170
        AND player_turn.player_score_before NOT IN (159, 162, 163, 165, 166, 168, 169)";
    $statement = $pdo->prepare(
        'SELECT
            p.player_id,
            p.display_name,
            p.username,
            DATE_FORMAT(g.completed_at, \'%Y-%m\') AS period,
            g.game_type,
            g.game_context,
            COUNT(DISTINCT g.game_id) AS games,
            COUNT(DISTINCT CASE WHEN g.game_status <> \'unfinished\' AND g.game_type <> \'121\' THEN g.game_id END) AS finished_games,
            COUNT(DISTINCT CASE WHEN g.winner_player_id = p.player_id
                OR (gp.team_number IS NOT NULL AND gp.team_number = winner.team_number)
                THEN g.game_id END) AS wins,
            COUNT(DISTINCT player_turn.turn_id) AS rounds,
            COALESCE(SUM(player_turn.darts), 0) AS darts,
            COALESCE(SUM(CASE WHEN g.game_status <> \'unfinished\' AND g.game_type <> \'121\' THEN player_turn.darts ELSE 0 END), 0) AS finished_darts,
            COALESCE(SUM(player_turn.credited_turn_score), 0) AS points,
            COALESCE(SUM(CASE WHEN g.game_type = \'x01\' AND player_turn.credited_turn_score >= 100 THEN 1 ELSE 0 END), 0) AS visits_100,
            COALESCE(SUM(CASE WHEN g.game_type = \'x01\' AND player_turn.credited_turn_score >= 140 THEN 1 ELSE 0 END), 0) AS visits_140,
            COALESCE(SUM(CASE WHEN g.game_type = \'x01\' AND player_turn.credited_turn_score = 180 THEN 1 ELSE 0 END), 0) AS visits_180,
            COUNT(DISTINCT CASE WHEN ' . $checkoutOpportunityCondition . '
                THEN player_turn.turn_id END) AS checkout_opportunities,
            COUNT(DISTINCT CASE WHEN ' . $checkoutOpportunityCondition . '
                AND player_turn.player_score_after = 0
                AND g.winner_player_id = p.player_id
                THEN player_turn.turn_id END) AS checkout_conversions,
            COUNT(DISTINCT CASE WHEN ' . $checkoutOpportunityCondition . '
                AND player_turn.is_bust = 1
                THEN player_turn.turn_id END) AS checkout_bust_visits
         FROM games g
         INNER JOIN game_players gp ON gp.game_id = g.game_id
         LEFT JOIN game_players winner ON winner.game_id = g.game_id AND winner.player_id = g.winner_player_id
         INNER JOIN players p ON p.player_id = gp.player_id
         LEFT JOIN (
            SELECT
                t.turn_id,
                t.game_id,
                t.player_id,
                t.credited_turn_score,
                t.player_score_before,
                t.player_score_after,
                t.is_bust,
                COUNT(th.throw_id) AS darts
            FROM turns t
            INNER JOIN games g ON g.game_id = t.game_id
            LEFT JOIN throws th ON th.turn_id = t.turn_id
            WHERE ' . str_replace(
                ':dashboard_from',
                ':turn_dashboard_from',
                darts_dashboard_game_filter(),
            ) . '
            GROUP BY
                t.turn_id,
                t.game_id,
                t.player_id,
                t.credited_turn_score,
                t.player_score_before,
                t.player_score_after,
                t.is_bust
         ) player_turn
            ON player_turn.game_id = g.game_id
            AND player_turn.player_id = p.player_id
         WHERE ' . darts_dashboard_game_filter() . '
         GROUP BY
            p.player_id,
            p.display_name,
            p.username,
            DATE_FORMAT(g.completed_at, \'%Y-%m\'),
            g.game_type,
            g.game_context
         ORDER BY p.display_name ASC, period ASC, g.game_type ASC, g.game_context ASC',
    );
    $statement->execute([
        'dashboard_from' => $cutoff,
        'turn_dashboard_from' => $cutoff,
    ]);
    $rows = $statement->fetchAll();
    if (!is_array($rows)) {
        throw new RuntimeException('Dashboard time-series statistics could not be read.');
    }

    return $rows;
}

function darts_dashboard_heatmap_rows(PDO $pdo, string $cutoff): array
{
    $statement = $pdo->prepare(
        'SELECT
            p.player_id,
            DATE_FORMAT(g.completed_at, \'%Y-%m\') AS period,
            g.game_type,
            g.game_context,
            th.segment_number,
            th.ring,
            COUNT(th.throw_id) AS darts
         FROM games g
         INNER JOIN game_players gp ON gp.game_id = g.game_id
         INNER JOIN players p ON p.player_id = gp.player_id
         INNER JOIN turns t ON t.game_id = g.game_id AND t.player_id = p.player_id
         INNER JOIN throws th ON th.turn_id = t.turn_id
         WHERE ' . darts_dashboard_game_filter() . '
         GROUP BY
            p.player_id,
            DATE_FORMAT(g.completed_at, \'%Y-%m\'),
            g.game_type,
            g.game_context,
            th.segment_number,
            th.ring
         ORDER BY p.player_id ASC, period ASC, g.game_type ASC, g.game_context ASC',
    );
    $statement->execute(['dashboard_from' => $cutoff]);
    $rows = $statement->fetchAll();
    if (!is_array($rows)) {
        throw new RuntimeException('Dashboard target distribution could not be read.');
    }

    return $rows;
}

function darts_dashboard_game_rows(PDO $pdo, string $cutoff): array
{
    $statement = $pdo->prepare(
        'SELECT
            g.game_id,
            DATE_FORMAT(g.completed_at, \'%Y-%m-%dT%H:%i:%sZ\') AS completed_at,
            DATE_FORMAT(g.completed_at, \'%Y-%m\') AS period,
            g.game_type,
            g.game_context,
            g.location_name,
            g.game_status,
            g.starting_score,
            g.double_in,
            g.double_out,
            g.double_bull,
            g.single_bull_50,
            g.winner_player_id,
            winner.team_number AS winner_team_number,
            gp.player_id,
            gp.player_order,
            gp.team_number,
            p.display_name,
            p.username,
            t.turn_id,
            t.turn_number,
            t.player_score_before,
            t.player_score_after,
            t.raw_turn_score,
            t.credited_turn_score,
            t.is_bust,
            th.throw_id,
            th.dart_number,
            th.segment_number,
            th.ring,
            th.raw_points
         FROM games g
         INNER JOIN game_players gp ON gp.game_id = g.game_id
         LEFT JOIN game_players winner ON winner.game_id = g.game_id AND winner.player_id = g.winner_player_id
         INNER JOIN players p ON p.player_id = gp.player_id
         LEFT JOIN turns t
            ON t.game_id = g.game_id
            AND t.player_id = gp.player_id
         LEFT JOIN throws th ON th.turn_id = t.turn_id
         WHERE ' . darts_dashboard_game_filter() . '
         ORDER BY
            g.completed_at DESC,
            g.game_id ASC,
            t.turn_number ASC,
            th.dart_number ASC,
            gp.player_order ASC',
    );
    $statement->execute(['dashboard_from' => $cutoff]);
    $rows = $statement->fetchAll();
    if (!is_array($rows)) {
        throw new RuntimeException('Dashboard game histories could not be read.');
    }

    return $rows;
}

function darts_dashboard_public_data_from_rows(
    array $monthlyRows,
    array $heatmapRows,
    array $gameRows = [],
): array
{
    $playersById = [];

    foreach ($monthlyRows as $row) {
        if (!is_array($row) || !isset($row['player_id'], $row['display_name'], $row['username'])) {
            throw new RuntimeException('Dashboard player data is invalid.');
        }
        $playersById[(string) $row['player_id']] = [
            'displayName' => (string) $row['display_name'],
            'username' => (string) $row['username'],
        ];
    }

    $playerKeys = [];
    $players = [];
    foreach ($playersById as $playerId => $playerData) {
        $key = 'p' . bin2hex(random_bytes(8));
        $playerKeys[$playerId] = $key;
        $players[] = [
            'key' => $key,
            'displayName' => $playerData['displayName'],
            'username' => $playerData['username'],
        ];
    }
    usort(
        $players,
        static fn (array $left, array $right): int => strcasecmp(
            $left['displayName'] . $left['username'],
            $right['displayName'] . $right['username'],
        ),
    );

    $monthly = [];
    foreach ($monthlyRows as $row) {
        $playerId = (string) $row['player_id'];
        $monthly[] = [
            'playerKey' => $playerKeys[$playerId],
            'month' => (string) $row['period'],
            'format' => (string) $row['game_type'],
            'context' => (string) $row['game_context'],
            'games' => (int) $row['games'],
            'finishedGames' => (int) ($row['finished_games'] ?? $row['games']),
            'wins' => (int) $row['wins'],
            'rounds' => (int) $row['rounds'],
            'darts' => (int) $row['darts'],
            'finishedDarts' => (int) ($row['finished_darts'] ?? $row['darts']),
            'points' => (int) $row['points'],
            'visits100' => (int) $row['visits_100'],
            'visits140' => (int) $row['visits_140'],
            'visits180' => (int) $row['visits_180'],
            'checkoutOpportunities' => (int) ($row['checkout_opportunities'] ?? 0),
            'checkoutConversions' => (int) ($row['checkout_conversions'] ?? 0),
            'checkoutBustVisits' => (int) ($row['checkout_bust_visits'] ?? 0),
        ];
    }

    $heatmap = [];
    foreach ($heatmapRows as $row) {
        $playerId = (string) $row['player_id'];
        if (!isset($playerKeys[$playerId])) {
            throw new RuntimeException('Dashboard target distribution has an unknown player.');
        }
        $heatmap[] = [
            'playerKey' => $playerKeys[$playerId],
            'month' => (string) $row['period'],
            'format' => (string) $row['game_type'],
            'context' => (string) $row['game_context'],
            'target' => $row['segment_number'] === null ? null : (int) $row['segment_number'],
            'ring' => (string) $row['ring'],
            'darts' => (int) $row['darts'],
        ];
    }

    $gamesById = [];
    foreach ($gameRows as $row) {
        if (!is_array($row) || !isset(
            $row['game_id'],
            $row['completed_at'],
            $row['period'],
            $row['game_type'],
            $row['game_context'],
            $row['game_status'],
            $row['player_id'],
            $row['player_order'],
            $row['display_name'],
            $row['username'],
        )) {
            throw new RuntimeException('Dashboard game history data is invalid.');
        }
        foreach ([
            'location_name',
            'starting_score',
            'double_in',
            'double_out',
            'double_bull',
            'single_bull_50',
            'winner_player_id',
            'winner_team_number',
            'team_number',
            'turn_id',
            'turn_number',
            'player_score_before',
            'player_score_after',
            'raw_turn_score',
            'credited_turn_score',
            'is_bust',
            'throw_id',
            'dart_number',
            'segment_number',
            'ring',
            'raw_points',
        ] as $nullableColumn) {
            if (!array_key_exists($nullableColumn, $row)) {
                throw new RuntimeException('Dashboard game history data is invalid.');
            }
        }

        $gameId = (string) $row['game_id'];
        $playerId = (string) $row['player_id'];
        if (!isset($playerKeys[$playerId])) {
            throw new RuntimeException('Dashboard game history has an unknown player.');
        }

        if (!isset($gamesById[$gameId])) {
            $gamesById[$gameId] = [
                'key' => 'g' . bin2hex(random_bytes(8)),
                'month' => (string) $row['period'],
                'completedAt' => (string) $row['completed_at'],
                'format' => (string) $row['game_type'],
                'context' => (string) $row['game_context'],
                'venue' => $row['location_name'] === null ? null : (string) $row['location_name'],
                'status' => (string) $row['game_status'],
                'startingScore' => $row['starting_score'] === null ? null : (int) $row['starting_score'],
                'doubleIn' => $row['double_in'] === null ? null : (bool) $row['double_in'],
                'doubleOut' => $row['double_out'] === null ? null : (bool) $row['double_out'],
                'doubleBull' => (bool) $row['double_bull'],
                'singleBull50' => (bool) $row['single_bull_50'],
                'winnerPlayerId' => $row['winner_player_id'] === null
                    ? null
                    : (string) $row['winner_player_id'],
                'winnerTeamNumber' => $row['winner_team_number'] === null
                    ? null
                    : (int) $row['winner_team_number'],
                'playersById' => [],
                'turnsById' => [],
            ];
        }

        $game = $gamesById[$gameId];
        if (!isset($game['playersById'][$playerId])) {
            $game['playersById'][$playerId] = [
                'playerKey' => $playerKeys[$playerId],
                'displayName' => $playersById[$playerId]['displayName'],
                'username' => $playersById[$playerId]['username'],
                'order' => (int) $row['player_order'],
                'teamNumber' => $row['team_number'] === null ? null : (int) $row['team_number'],
                'isWinner' => $game['winnerPlayerId'] === $playerId
                    || ($game['winnerTeamNumber'] !== null
                        && $game['winnerTeamNumber'] === (int) $row['team_number']),
            ];
        }

        if ($row['turn_id'] !== null) {
            $turnId = (string) $row['turn_id'];
            if (!isset($game['turnsById'][$turnId])) {
                $game['turnsById'][$turnId] = [
                    'turnNumber' => (int) $row['turn_number'],
                    'playerKey' => $playerKeys[$playerId],
                    'displayName' => $playersById[$playerId]['displayName'],
                    'username' => $playersById[$playerId]['username'],
                    'scoreBefore' => $row['player_score_before'] === null
                        ? null
                        : (int) $row['player_score_before'],
                    'scoreAfter' => $row['player_score_after'] === null
                        ? null
                        : (int) $row['player_score_after'],
                    'rawScore' => (int) $row['raw_turn_score'],
                    'creditedScore' => (int) $row['credited_turn_score'],
                    'isBust' => (bool) $row['is_bust'],
                    'throws' => [],
                    'throwIds' => [],
                ];
            }

            if ($row['throw_id'] !== null) {
                $turn = $game['turnsById'][$turnId];
                $throwId = (string) $row['throw_id'];
                if (!isset($turn['throwIds'][$throwId])) {
                    $turn['throws'][] = [
                        'dartNumber' => (int) $row['dart_number'],
                        'segmentNumber' => $row['segment_number'] === null
                            ? null
                            : (int) $row['segment_number'],
                        'ring' => (string) $row['ring'],
                        'rawPoints' => (int) $row['raw_points'],
                    ];
                    $turn['throwIds'][$throwId] = true;
                    $game['turnsById'][$turnId] = $turn;
                }
            }
        }

        $gamesById[$gameId] = $game;
    }

    $games = [];
    foreach ($gamesById as $game) {
        $gamePlayers = array_values($game['playersById']);
        usort(
            $gamePlayers,
            static fn (array $left, array $right): int => $left['order'] <=> $right['order'],
        );
        foreach ($gamePlayers as &$gamePlayer) {
            unset($gamePlayer['order']);
        }
        unset($gamePlayer);

        $winner = null;
        foreach ($gamePlayers as $gamePlayer) {
            if ($gamePlayer['playerKey'] === ($playerKeys[$game['winnerPlayerId']] ?? null)) {
                $winner = [
                    'displayName' => $gamePlayer['displayName'],
                    'username' => $gamePlayer['username'],
                ];
                break;
            }
        }

        $turns = array_values($game['turnsById']);
        foreach ($turns as &$turn) {
            unset($turn['throwIds']);
        }
        unset($turn);

        unset($game['playersById'], $game['turnsById'], $game['winnerPlayerId']);
        $game['players'] = $gamePlayers;
        $game['winner'] = $winner;
        $game['turns'] = $turns;
        $games[] = $game;
    }

    return [
        'players' => $players,
        'monthly' => $monthly,
        'heatmap' => $heatmap,
        'games' => $games,
    ];
}

function darts_dashboard_public_data(PDO $pdo, string $cutoff): array
{
    return darts_dashboard_public_data_from_rows(
        darts_dashboard_monthly_rows($pdo, $cutoff),
        darts_dashboard_heatmap_rows($pdo, $cutoff),
        darts_dashboard_game_rows($pdo, $cutoff),
    );
}

function darts_handle_public_dashboard(): void
{
    darts_require_https();
    if (($_SERVER['REQUEST_METHOD'] ?? 'GET') !== 'GET') {
        header('Allow: GET');
        darts_json_response(405, ['error' => 'Only GET requests are accepted.']);
    }

    try {
        $config = darts_load_config();
        $cutoff = darts_dashboard_cutoff($config);
        if ($cutoff === null) {
            darts_json_response(200, ['available' => false]);
        }

        $pdo = darts_open_database($config);
        $pdo->exec('SET TRANSACTION ISOLATION LEVEL REPEATABLE READ');
        $pdo->beginTransaction();
        try {
            $data = darts_dashboard_public_data($pdo, $cutoff);
            $pdo->commit();
        } catch (Throwable $error) {
            if ($pdo->inTransaction()) {
                $pdo->rollBack();
            }
            throw $error;
        }
        darts_json_response(200, [
            'available' => true,
            ...$data,
        ]);
    } catch (Throwable $error) {
        darts_log_failure($error);
        darts_json_response(503, ['error' => 'Dashboard data is temporarily unavailable.']);
    }
}
