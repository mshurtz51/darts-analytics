<?php
declare(strict_types=1);

require_once __DIR__ . '/../dashboard.php';

function darts_dashboard_test_expect(bool $condition, string $message): void
{
    if (!$condition) {
        throw new RuntimeException($message);
    }
}

darts_dashboard_test_expect(
    darts_dashboard_cutoff([]) === null,
    'An unset public dashboard cutoff should keep data unpublished.',
);
darts_dashboard_test_expect(
    darts_dashboard_cutoff(['public_dashboard_from_utc' => null]) === null,
    'A null public dashboard cutoff should keep data unpublished.',
);
darts_dashboard_test_expect(
    darts_dashboard_cutoff(['public_dashboard_from_utc' => '2026-11-25T06:00:00.000Z'])
        === '2026-11-25 06:00:00.000',
    'A UTC public dashboard cutoff was not normalized for the database.',
);
darts_dashboard_test_expect(
    strpos(darts_dashboard_game_filter(), 'public_profile_') === false
        && strpos(darts_dashboard_game_filter(), 'completed_at >= :dashboard_from') !== false
        && strpos(darts_dashboard_game_filter(), "game_status IN ('submitted', 'corrected', 'unfinished')") !== false,
    'Public history should keep the cutoff/status filters without a consent gate.',
);

$publicData = darts_dashboard_public_data_from_rows(
    $monthlyRows = [[
        'player_id' => 'private-player-id',
        'display_name' => 'Sample Player',
        'username' => 'private-username',
        'period' => '2026-01',
        'game_type' => 'x01',
        'game_context' => 'competitive',
        'games' => '2',
        'wins' => '1',
        'rounds' => '8',
        'darts' => '24',
        'points' => '720',
        'visits_100' => '2',
        'visits_140' => '1',
        'visits_180' => '0',
        'checkout_opportunities' => '7',
        'checkout_conversions' => '2',
        'checkout_bust_visits' => '3',
    ]],
    [[
        'player_id' => 'private-player-id',
        'period' => '2026-01',
        'game_type' => 'x01',
        'game_context' => 'competitive',
        'segment_number' => null,
        'ring' => 'miss',
        'darts' => '3',
    ]],
    $gameRows = [
        [
            'game_id' => 'private-game-id',
            'completed_at' => '2026-01-15T20:00:00Z',
            'period' => '2026-01',
            'game_type' => 'x01',
            'game_context' => 'competitive',
            'location_name' => 'Sample Venue',
            'game_status' => 'corrected',
            'starting_score' => '501',
            'double_in' => '0',
            'double_out' => '1',
            'double_bull' => '1',
            'single_bull_50' => '0',
            'winner_player_id' => 'private-player-id',
            'winner_team_number' => null,
            'player_id' => 'private-player-id',
            'player_order' => '1',
            'team_number' => null,
            'display_name' => 'Sample Player',
            'username' => 'private-username',
            'turn_id' => 'private-turn-id',
            'turn_number' => '1',
            'player_score_before' => '501',
            'player_score_after' => '441',
            'raw_turn_score' => '60',
            'credited_turn_score' => '60',
            'is_bust' => '0',
            'throw_id' => 'private-throw-id-1',
            'dart_number' => '1',
            'segment_number' => '20',
            'ring' => 'triple',
            'raw_points' => '60',
        ],
        [
            'game_id' => 'private-game-id',
            'completed_at' => '2026-01-15T20:00:00Z',
            'period' => '2026-01',
            'game_type' => 'x01',
            'game_context' => 'competitive',
            'location_name' => 'Sample Venue',
            'game_status' => 'corrected',
            'starting_score' => '501',
            'double_in' => '0',
            'double_out' => '1',
            'double_bull' => '1',
            'single_bull_50' => '0',
            'winner_player_id' => 'private-player-id',
            'winner_team_number' => null,
            'player_id' => 'private-player-id',
            'player_order' => '1',
            'team_number' => null,
            'display_name' => 'Sample Player',
            'username' => 'private-username',
            'turn_id' => 'private-turn-id',
            'turn_number' => '1',
            'player_score_before' => '501',
            'player_score_after' => '441',
            'raw_turn_score' => '60',
            'credited_turn_score' => '60',
            'is_bust' => '0',
            'throw_id' => 'private-throw-id-2',
            'dart_number' => '2',
            'segment_number' => '20',
            'ring' => 'single_outer',
            'raw_points' => '20',
        ],
    ],
);
$publicJson = json_encode($publicData, JSON_THROW_ON_ERROR);
darts_dashboard_test_expect(
    $publicData['players'][0]['displayName'] === 'Sample Player'
        && $publicData['players'][0]['username'] === 'private-username'
        && $publicData['monthly'][0]['format'] === 'x01'
        && $publicData['monthly'][0]['games'] === 2
        && $publicData['monthly'][0]['checkoutOpportunities'] === 7
        && $publicData['monthly'][0]['checkoutConversions'] === 2
        && $publicData['monthly'][0]['checkoutBustVisits'] === 3,
    'Dashboard player aggregates were not normalized for public output.',
);
darts_dashboard_test_expect(
    $publicData['games'][0]['venue'] === 'Sample Venue'
        && $publicData['games'][0]['status'] === 'corrected'
        && $publicData['games'][0]['singleBull50'] === false
        && $publicData['games'][0]['players'][0]['username'] === 'private-username'
        && $publicData['games'][0]['winner']['username'] === 'private-username'
        && count($publicData['games'][0]['turns'][0]['throws']) === 2
        && $publicData['games'][0]['turns'][0]['throws'][0]['ring'] === 'triple',
    'Public game history did not include venue, participants, winner, rounds, and throws.',
);
$gameRows[0]['double_bull'] = $gameRows[1]['double_bull'] = '0';
$gameRows[0]['single_bull_50'] = $gameRows[1]['single_bull_50'] = '1';
$singleBullData = darts_dashboard_public_data_from_rows($monthlyRows, [], $gameRows);
darts_dashboard_test_expect(
    $singleBullData['games'][0]['doubleBull'] === false
        && $singleBullData['games'][0]['singleBull50'] === true,
    'Public game history did not preserve the new single-bull rule.',
);
$teamMonthlyRows = $monthlyRows;
$teamMonthlyRows[] = array_merge($monthlyRows[0], [
    'player_id' => 'teammate-id', 'display_name' => 'Teammate', 'username' => 'teammate',
]);
$teamMonthlyRows[] = array_merge($monthlyRows[0], [
    'player_id' => 'opponent-id', 'display_name' => 'Opponent', 'username' => 'opponent',
]);
$teamGameRows = $gameRows;
foreach ($teamGameRows as &$row) {
    $row['team_number'] = '1';
    $row['winner_team_number'] = '1';
}
unset($row);
$teamGameRows[] = array_merge($teamGameRows[0], [
    'player_id' => 'teammate-id', 'display_name' => 'Teammate', 'username' => 'teammate',
    'player_order' => '2', 'turn_id' => null, 'throw_id' => null,
]);
$teamGameRows[] = array_merge($teamGameRows[0], [
    'player_id' => 'opponent-id', 'display_name' => 'Opponent', 'username' => 'opponent',
    'player_order' => '3', 'team_number' => '2', 'turn_id' => null, 'throw_id' => null,
]);
$teamData = darts_dashboard_public_data_from_rows($teamMonthlyRows, [], $teamGameRows);
darts_dashboard_test_expect(
    $teamData['games'][0]['winnerTeamNumber'] === 1
        && $teamData['games'][0]['winner']['username'] === 'private-username'
        && $teamData['games'][0]['players'][0]['isWinner']
        && $teamData['games'][0]['players'][1]['isWinner']
        && !$teamData['games'][0]['players'][2]['isWinner'],
    'Team history must identify every winning teammate without changing the checkout thrower.',
);
darts_dashboard_test_expect(
    $publicData['monthly'][0]['playerKey'] === $publicData['players'][0]['key']
        && $publicData['heatmap'][0]['playerKey'] === $publicData['players'][0]['key'],
    'Dashboard aggregates do not share the same per-response player selector.',
);
darts_dashboard_test_expect(
    strpos($publicJson, 'private-player-id') === false
        && strpos($publicJson, 'private-game-id') === false
        && strpos($publicJson, 'private-turn-id') === false
        && strpos($publicJson, 'private-throw-id') === false
        && strpos($publicJson, 'private-username') !== false
        && $publicData['heatmap'][0]['target'] === null
        && $publicData['heatmap'][0]['darts'] === 3,
    'Dashboard output exposed internal IDs or changed public username/unplaced-throw data.',
);

try {
    darts_dashboard_cutoff(['public_dashboard_from_utc' => 'not-a-date']);
} catch (RuntimeException) {
    echo "Darts dashboard tests passed.\n";
    exit;
}

throw new RuntimeException('An invalid dashboard cutoff was accepted.');
