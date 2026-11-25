<?php
declare(strict_types=1);

require_once __DIR__ . '/../validator.php';

function darts_test_expect(bool $condition, string $message): void
{
    if (!$condition) {
        throw new RuntimeException($message);
    }
}

function darts_test_expect_invalid(array $submission): void
{
    try {
        darts_validate_submission($submission);
    } catch (InvalidArgumentException) {
        return;
    }
    throw new RuntimeException('Expected an invalid game to be rejected.');
}

$player = ['id' => 'browser-player-1', 'displayName' => 'Example Player', 'username' => 'example_player'];
$testStartedAt = gmdate('Y-m-d\TH:i:s.000\Z', time() - 600);
$testCompletedAt = gmdate('Y-m-d\TH:i:s.000\Z', time() - 300);
$x01 = [
    'submissionId' => '7c31c2f6-8d61-4d02-9dc1-9c034e324fc9',
    'format' => 'x01',
    'context' => 'practice',
    'locationName' => '',
    'startingScore' => 301,
    'doubleIn' => false,
    'doubleOut' => true,
    'players' => [$player],
    'startedAt' => $testStartedAt,
    'completedAt' => $testCompletedAt,
    'rounds' => [
        [
            'number' => 1,
            'playerId' => $player['id'],
            'throws' => [
                ['dartNumber' => 1, 'targetNumber' => 20, 'ring' => 'triple'],
                ['dartNumber' => 2, 'targetNumber' => 20, 'ring' => 'triple'],
                ['dartNumber' => 3, 'targetNumber' => 20, 'ring' => 'triple'],
            ],
        ],
        [
            'number' => 2,
            'playerId' => $player['id'],
            'throws' => [
                ['dartNumber' => 1, 'targetNumber' => 20, 'ring' => 'triple'],
                ['dartNumber' => 2, 'targetNumber' => 20, 'ring' => 'triple'],
            ],
        ],
        [
            'number' => 3,
            'playerId' => $player['id'],
            'throws' => [
                ['dartNumber' => 1, 'targetNumber' => 20, 'ring' => 'triple'],
                ['dartNumber' => 2, 'targetNumber' => 15, 'ring' => 'triple'],
                ['dartNumber' => 3, 'targetNumber' => 8, 'ring' => 'double'],
            ],
        ],
    ],
];

$validated = darts_validate_submission($x01);
darts_test_expect($validated['winner_client_id'] === $player['id'], 'X01 winner was not calculated.');
darts_test_expect($validated['rounds'][0]['score_after'] === 121, 'X01 remaining score was not recalculated.');
darts_test_expect($validated['rounds'][1]['is_bust'], 'X01 double-out bust was not recalculated.');
darts_test_expect($validated['rounds'][1]['score_after'] === 121, 'An X01 bust did not restore the round score.');
darts_test_expect($validated['rounds'][1]['credited_turn_score'] === 0, 'An X01 bust credited round points.');
darts_test_expect($validated['rounds'][2]['credited_turn_score'] === 121, 'X01 checkout score was not recalculated.');

$forgedRawPoints = $x01;
$forgedRawPoints['rounds'][0]['throws'][0]['rawPoints'] = 999;
$validatedForgedPoints = darts_validate_submission($forgedRawPoints);
darts_test_expect(
    $validatedForgedPoints['rounds'][0]['raw_turn_score'] === 180,
    'Client-supplied dart points were trusted instead of recalculated.',
);

$invalidTarget = $x01;
$invalidTarget['rounds'][0]['throws'][0]['targetNumber'] = 21;
darts_test_expect_invalid($invalidTarget);

$wrongOrder = $x01;
$wrongOrder['rounds'][1]['number'] = 4;
darts_test_expect_invalid($wrongOrder);

$cricketTargets = [20, 19, 18, 17, 16, 15];
$cricketRounds = [];
foreach ($cricketTargets as $roundIndex => $target) {
    $cricketRounds[] = [
        'number' => $roundIndex + 1,
        'playerId' => $player['id'],
        'throws' => [
            ['dartNumber' => 1, 'targetNumber' => $target, 'ring' => 'triple'],
            ['dartNumber' => 2, 'targetNumber' => $target, 'ring' => 'triple'],
            ['dartNumber' => 3, 'targetNumber' => $target, 'ring' => 'triple'],
        ],
    ];
}
$cricketRounds[] = [
    'number' => 7,
    'playerId' => $player['id'],
    'throws' => [
        ['dartNumber' => 1, 'targetNumber' => null, 'ring' => 'inner_bull'],
        ['dartNumber' => 2, 'targetNumber' => null, 'ring' => 'outer_bull'],
    ],
];
$cricket = [
    'submissionId' => 'f10db8b5-48f4-4d72-b53c-6d506f78474c',
    'format' => 'cricket',
    'context' => 'practice',
    'locationName' => '',
    'startingScore' => null,
    'doubleIn' => null,
    'doubleOut' => null,
    'players' => [$player],
    'startedAt' => $testStartedAt,
    'completedAt' => gmdate('Y-m-d\TH:i:s.000\Z', time() - 240),
    'rounds' => $cricketRounds,
];
$validatedCricket = darts_validate_submission($cricket);
darts_test_expect(
    $validatedCricket['winner_client_id'] === $player['id'],
    'Cricket winner was not calculated.',
);

$competitiveFreePractice = $x01;
$competitiveFreePractice['format'] = 'free_practice';
darts_test_expect_invalid($competitiveFreePractice);

echo "Darts submission validation tests passed.\n";
