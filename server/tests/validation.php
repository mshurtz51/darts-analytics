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

darts_test_expect(darts_username(' Example_Player ') === 'example_player', 'Usernames must normalize consistently.');
try {
    darts_username('not a username');
    throw new RuntimeException('An invalid directory username was accepted.');
} catch (InvalidArgumentException) {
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
darts_test_expect(!array_key_exists('game_status', $validated), 'Completed-game normalization changed the submission hash.');
$explicitFinished = $x01;
$explicitFinished['unfinished'] = false;
darts_test_expect(
    darts_validate_submission($explicitFinished) === $validated,
    'An explicit finished flag changed completed-game normalization.',
);
$standardBull = $x01;
$standardBull['doubleBull'] = true;
darts_test_expect(
    darts_validate_submission($standardBull) === $validated,
    'Default double-bull scoring changed the completed-game submission hash.',
);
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

$unfinished = $x01;
$unfinished['unfinished'] = true;
$unfinished['rounds'] = [$x01['rounds'][0]];
$unfinished['rounds'][0]['throws'] = [$x01['rounds'][0]['throws'][0]];
$validatedUnfinished = darts_validate_submission($unfinished);
darts_test_expect(
    $validatedUnfinished['game_status'] === 'unfinished'
        && $validatedUnfinished['winner_client_id'] === null
        && $validatedUnfinished['rounds'][0]['score_after'] === 241,
    'A partial unfinished round was not preserved and recalculated.',
);
$emptyUnfinished = $unfinished;
$emptyUnfinished['rounds'] = [];
darts_test_expect(count(darts_validate_submission($emptyUnfinished)['rounds']) === 0, 'An empty unfinished game was rejected.');
$unfinishedCricket = $cricket;
$unfinishedCricket['unfinished'] = true;
$unfinishedCricket['rounds'] = [$cricket['rounds'][0]];
$unfinishedCricket['rounds'][0]['throws'] = [$cricket['rounds'][0]['throws'][0]];
$validatedUnfinishedCricket = darts_validate_submission($unfinishedCricket);
darts_test_expect(
    $validatedUnfinishedCricket['game_status'] === 'unfinished'
        && $validatedUnfinishedCricket['winner_client_id'] === null
        && count($validatedUnfinishedCricket['rounds'][0]['throws']) === 1,
    'A partial unfinished Cricket game was not preserved.',
);
$offTargetCricket = $unfinishedCricket;
$offTargetCricket['rounds'][0]['throws'] = [
    ['dartNumber' => 1, 'targetNumber' => 3, 'ring' => 'triple'],
    ['dartNumber' => 2, 'targetNumber' => 14, 'ring' => 'double'],
    ['dartNumber' => 3, 'targetNumber' => 20, 'ring' => 'triple'],
];
$validatedOffTarget = darts_validate_submission($offTargetCricket);
darts_test_expect(
    $validatedOffTarget['rounds'][0]['throws'][0]['segment_number'] === 3
        && $validatedOffTarget['rounds'][0]['throws'][0]['ring'] === 'triple'
        && $validatedOffTarget['rounds'][0]['raw_turn_score'] === 97
        && $validatedOffTarget['rounds'][0]['credited_turn_score'] === 0
        && $validatedOffTarget['rounds'][0]['score_after'] === 0,
    'Off-target Cricket hits must retain their board location but earn no marks or points.',
);
$offTargetSolo = $unfinishedCricket;
$offTargetSolo['rounds'][0]['throws'] = [
    ['dartNumber' => 1, 'targetNumber' => 1, 'ring' => 'single_outer'],
    ['dartNumber' => 2, 'targetNumber' => null, 'ring' => 'inner_bull'],
];
$validatedOffTargetSolo = darts_validate_submission($offTargetSolo);
darts_test_expect(
    $validatedOffTargetSolo['rounds'][0]['raw_turn_score'] === 51
        && $validatedOffTargetSolo['rounds'][0]['credited_turn_score'] === 0
        && $validatedOffTargetSolo['rounds'][0]['throws'][0]['segment_number'] === 1,
    'An off-target Cricket single or bull was not recorded correctly.',
);
$winnerMarkedUnfinished = $x01;
$winnerMarkedUnfinished['unfinished'] = true;
darts_test_expect_invalid($winnerMarkedUnfinished);
$nonFinalPartial = $unfinished;
$nonFinalPartial['rounds'][] = $x01['rounds'][1];
darts_test_expect_invalid($nonFinalPartial);
$missingWinner = $unfinished;
unset($missingWinner['unfinished']);
darts_test_expect_invalid($missingWinner);
$invalidUnfinished = $unfinished;
$invalidUnfinished['unfinished'] = 'true';
darts_test_expect_invalid($invalidUnfinished);

$singleBull = $unfinished;
$singleBull['doubleIn'] = false;
$singleBull['doubleOut'] = false;
$singleBull['doubleBull'] = false;
$singleBull['rounds'][0]['throws'][0] = ['dartNumber' => 1, 'targetNumber' => null, 'ring' => 'inner_bull'];
$validatedSingleBull = darts_validate_submission($singleBull);
$explicitLegacyBull = $singleBull;
$explicitLegacyBull['singleBull50'] = false;
darts_test_expect(
    darts_validate_submission($explicitLegacyBull) === $validatedSingleBull
        && !array_key_exists('single_bull_50', $validatedSingleBull),
    'Previous single-bull normalization must not change retry hashes.',
);
darts_test_expect(
    $validatedSingleBull['double_bull'] === false
        && $validatedSingleBull['rounds'][0]['score_after'] === 276
        && $validatedSingleBull['rounds'][0]['throws'][0]['raw_points'] === 50,
    'Previous single-bull scoring did not preserve the physical hit and credit 25.',
);
$newSingleBull = $singleBull;
$newSingleBull['singleBull50'] = true;
$newSingleBull['rounds'][0]['throws'] = [
    ['dartNumber' => 1, 'targetNumber' => null, 'ring' => 'inner_bull'],
    ['dartNumber' => 2, 'targetNumber' => null, 'ring' => 'outer_bull'],
];
$previousBulls = $newSingleBull;
unset($previousBulls['singleBull50']);
darts_test_expect(
    darts_validate_submission($previousBulls)['rounds'][0]['score_after'] === 251,
    'Previous single-bull games must continue to credit 25 for each bull.',
);
$validatedNewSingleBull = darts_validate_submission($newSingleBull);
darts_test_expect(
    $validatedNewSingleBull['single_bull_50'] === true
        && $validatedNewSingleBull['rounds'][0]['credited_turn_score'] === 100
        && $validatedNewSingleBull['rounds'][0]['score_after'] === 201
        && $validatedNewSingleBull['rounds'][0]['throws'][0]['raw_points'] === 50
        && $validatedNewSingleBull['rounds'][0]['throws'][1]['raw_points'] === 25,
    'New single-bull scoring must credit both physical bull areas as 50.',
);
$singleBullCheckout = $newSingleBull;
unset($singleBullCheckout['unfinished']);
$singleBullCheckout['rounds'] = [
    [
        'number' => 1,
        'playerId' => $player['id'],
        'throws' => [
            ['dartNumber' => 1, 'targetNumber' => null, 'ring' => 'outer_bull'],
            ['dartNumber' => 2, 'targetNumber' => null, 'ring' => 'inner_bull'],
            ['dartNumber' => 3, 'targetNumber' => null, 'ring' => 'outer_bull'],
        ],
    ],
    [
        'number' => 2,
        'playerId' => $player['id'],
        'throws' => [
            ['dartNumber' => 1, 'targetNumber' => null, 'ring' => 'inner_bull'],
            ['dartNumber' => 2, 'targetNumber' => null, 'ring' => 'outer_bull'],
            ['dartNumber' => 3, 'targetNumber' => null, 'ring' => 'inner_bull'],
        ],
    ],
    [
        'number' => 3,
        'playerId' => $player['id'],
        'throws' => [['dartNumber' => 1, 'targetNumber' => 1, 'ring' => 'single_outer']],
    ],
];
darts_test_expect(
    darts_validate_submission($singleBullCheckout)['winner_client_id'] === $player['id'],
    'A straight-out game must finish using the new single-bull scores.',
);
$doubleBullGame = $newSingleBull;
$doubleBullGame['doubleBull'] = true;
unset($doubleBullGame['singleBull50']);
$validatedDoubleBull = darts_validate_submission($doubleBullGame);
darts_test_expect(
    $validatedDoubleBull['rounds'][0]['credited_turn_score'] === 75
        && $validatedDoubleBull['rounds'][0]['score_after'] === 226,
    'Double bull must credit inner 50 and outer 25.',
);
$invalidSingleBull = $doubleBullGame;
$invalidSingleBull['singleBull50'] = true;
darts_test_expect_invalid($invalidSingleBull);
$invalidSingleBull = $newSingleBull;
$invalidSingleBull['singleBull50'] = 'true';
darts_test_expect_invalid($invalidSingleBull);
$invalidBull = $singleBull;
$invalidBull['doubleOut'] = true;
darts_test_expect_invalid($invalidBull);

$ladder = $x01;
$ladder['format'] = '121';
$ladder['startingScore'] = 121;
$ladder['context'] = 'practice';
$ladder['rounds'] = [];
$makeLadderRound = static function (int $number, array $darts) use ($player): array {
    return ['number' => $number, 'playerId' => $player['id'], 'throws' => $darts];
};
$makeDart = static function (int $number, ?int $target, string $ring): array {
    return ['dartNumber' => $number, 'targetNumber' => $target, 'ring' => $ring];
};
$misses = [$makeDart(1, null, 'miss'), $makeDart(2, null, 'miss'), $makeDart(3, null, 'miss')];
$teamPlayers = [
    $player,
    ['id' => 'team-player-2', 'displayName' => 'Teammate', 'username' => 'teammate'],
    ['id' => 'team-player-3', 'displayName' => 'Opponent', 'username' => 'opponent'],
    ['id' => 'team-player-4', 'displayName' => 'Opponent Two', 'username' => 'opponent_two'],
];
$teams = [
    ['number' => 1, 'playerIds' => [$teamPlayers[0]['id'], $teamPlayers[1]['id']]],
    ['number' => 2, 'playerIds' => [$teamPlayers[2]['id']]],
    ['number' => 3, 'playerIds' => [$teamPlayers[3]['id']]],
];
$teamRound = static fn (int $number, int $playerIndex, array $darts): array => [
    'number' => $number, 'playerId' => $teamPlayers[$playerIndex]['id'], 'throws' => $darts,
];
$teamGame = $x01;
$teamGame['players'] = $teamPlayers;
$teamGame['teams'] = $teams;
$teamGame['doubleIn'] = true;
$teamGame['unfinished'] = true;
$teamGame['rounds'] = [
    $teamRound(1, 0, [$makeDart(1, 20, 'double'), $makeDart(2, 20, 'triple'), $makeDart(3, null, 'miss')]),
    $teamRound(2, 2, $misses),
    $teamRound(3, 3, $misses),
    $teamRound(4, 1, [$makeDart(1, 20, 'triple'), $makeDart(2, 20, 'double'), $makeDart(3, null, 'miss')]),
    $teamRound(5, 2, [$makeDart(1, 20, 'double'), $makeDart(2, 20, 'triple'), $makeDart(3, 20, 'triple')]),
    $teamRound(6, 3, $misses),
    $teamRound(7, 0, [$makeDart(1, 20, 'triple'), $makeDart(2, 20, 'triple')]),
];
$validatedTeams = darts_validate_submission($teamGame);
darts_test_expect(
    $validatedTeams['rounds'][3]['score_before'] === 201
        && $validatedTeams['rounds'][3]['score_after'] === 101
        && $validatedTeams['rounds'][3]['credited_turn_score'] === 100
        && $validatedTeams['rounds'][4]['score_before'] === 301
        && $validatedTeams['rounds'][6]['score_before'] === 101
        && $validatedTeams['rounds'][6]['score_after'] === 101
        && $validatedTeams['rounds'][6]['is_bust'],
    'Unequal teams must alternate, share double-in and scores, and reset team busts.',
);
$teamCheckout = $teamGame;
unset($teamCheckout['unfinished']);
$teamCheckout['rounds'][6] = $teamRound(7, 0, [
    $makeDart(1, 20, 'triple'), $makeDart(2, 9, 'single_outer'), $makeDart(3, 16, 'double'),
]);
darts_test_expect(
    darts_validate_submission($teamCheckout)['winner_client_id'] === $teamPlayers[0]['id'],
    'A team checkout must identify the player who threw the winning dart.',
);
$badTeams = $teamGame;
$badTeams['rounds'][3]['playerId'] = $teamPlayers[0]['id'];
darts_test_expect_invalid($badTeams);
$badTeams = $teamGame;
$badTeams['teams'][1]['playerIds'][] = $teamPlayers[0]['id'];
darts_test_expect_invalid($badTeams);
$badTeams = $teamGame;
$badTeams['teams'][1]['playerIds'] = [];
darts_test_expect_invalid($badTeams);
$badTeams = $teamGame;
array_pop($badTeams['teams'][0]['playerIds']);
darts_test_expect_invalid($badTeams);
$badTeams = $ladder;
$badTeams['players'] = $teamPlayers;
$badTeams['teams'] = $teams;
darts_test_expect_invalid($badTeams);

$teamCricket = $teamGame;
$teamCricket['format'] = 'cricket';
$teamCricket['startingScore'] = $teamCricket['doubleIn'] = $teamCricket['doubleOut'] = null;
$teamCricket['rounds'] = [
    $teamRound(1, 0, [$makeDart(1, 20, 'triple'), $makeDart(2, 20, 'triple'), $makeDart(3, null, 'miss')]),
    $teamRound(2, 2, [$makeDart(1, 20, 'triple'), $makeDart(2, null, 'miss'), $makeDart(3, null, 'miss')]),
    $teamRound(3, 3, [$makeDart(1, 20, 'triple'), $makeDart(2, null, 'miss'), $makeDart(3, null, 'miss')]),
    $teamRound(4, 1, [$makeDart(1, 20, 'triple'), $makeDart(2, 19, 'triple'), $makeDart(3, null, 'miss')]),
];
$validatedCricketTeams = darts_validate_submission($teamCricket);
darts_test_expect(
    $validatedCricketTeams['rounds'][0]['credited_turn_score'] === 60
        && $validatedCricketTeams['rounds'][3]['score_before'] === 60
        && $validatedCricketTeams['rounds'][3]['credited_turn_score'] === 0,
    'Cricket teams must share marks and stop scoring when all opposing teams close a target.',
);
$teamCricketWin = $teamCricket;
unset($teamCricketWin['unfinished']);
$teamCricketWin['rounds'] = [
    $teamRound(1, 0, [$makeDart(1, 20, 'triple'), $makeDart(2, 19, 'triple'), $makeDart(3, 18, 'triple')]),
    $teamRound(2, 2, $misses),
    $teamRound(3, 3, $misses),
    $teamRound(4, 1, [$makeDart(1, 17, 'triple'), $makeDart(2, 16, 'triple'), $makeDart(3, 15, 'triple')]),
    $teamRound(5, 2, $misses),
    $teamRound(6, 3, $misses),
    $teamRound(7, 0, [$makeDart(1, null, 'inner_bull'), $makeDart(2, null, 'outer_bull')]),
];
darts_test_expect(
    darts_validate_submission($teamCricketWin)['winner_client_id'] === $teamPlayers[0]['id'],
    'Cricket teammates must combine marks for the winning checkout.',
);

$ladder['rounds'][] = $makeLadderRound(1, [$makeDart(1, 20, 'triple'), $makeDart(2, 11, 'triple'), $makeDart(3, 14, 'double')]);
$ladder['rounds'][] = $makeLadderRound(2, [$makeDart(1, 20, 'triple'), $makeDart(2, 10, 'triple'), $makeDart(3, 16, 'double')]);
for ($i = 3; $i <= 8; $i++) {
    $ladder['rounds'][] = $makeLadderRound($i, $misses);
}
$validatedLadder = darts_validate_submission($ladder);
darts_test_expect(
    $validatedLadder['winner_client_id'] === null
        && $validatedLadder['rounds'][1]['score_before'] === 122
        && $validatedLadder['rounds'][2]['score_before'] === 123
        && $validatedLadder['rounds'][5]['score_before'] === 122
        && $validatedLadder['rounds'][7]['score_after'] === 122,
    '121 progression, nine-dart failure, or locked floor was incorrect.',
);
$partialLadder = $ladder;
$partialLadder['rounds'] = [$makeLadderRound(1, [$makeDart(1, 20, 'triple')])];
darts_test_expect(darts_validate_submission($partialLadder)['rounds'][0]['score_after'] === 61, 'A partial finished 121 session was rejected.');
$emptyLadder = $ladder;
$emptyLadder['rounds'] = [];
darts_test_expect(darts_validate_submission($emptyLadder)['rounds'] === [], 'An empty finished 121 session was rejected.');
$nonFinalPartialLadder = $partialLadder;
$nonFinalPartialLadder['rounds'][] = $makeLadderRound(2, $misses);
darts_test_expect_invalid($nonFinalPartialLadder);
$secondPlayer = ['id' => 'browser-player-2', 'displayName' => 'Second Player', 'username' => 'second_player'];
$multiLadder = $ladder;
$multiLadder['players'][] = $secondPlayer;
$multiLadder['rounds'] = [
    $ladder['rounds'][0],
    ['number' => 2, 'playerId' => $secondPlayer['id'], 'throws' => $misses],
    $makeLadderRound(3, [$makeDart(1, 20, 'triple'), $makeDart(2, 10, 'triple'), $makeDart(3, 16, 'double')]),
    ['number' => 4, 'playerId' => $secondPlayer['id'], 'throws' => $misses],
];
$validatedMultiLadder = darts_validate_submission($multiLadder);
darts_test_expect(
    $validatedMultiLadder['rounds'][2]['score_before'] === 122
        && $validatedMultiLadder['rounds'][3]['score_before'] === 121,
    '121 player progress was not independent.',
);
$to170 = $emptyLadder;
$scoringDarts = [['target' => null, 'ring' => 'miss', 'points' => 0]];
$finishingDarts = [];
for ($n = 1; $n <= 20; $n++) {
    foreach (['single_inner' => 1, 'double' => 2, 'triple' => 3] as $ring => $multiplier) {
        $dart = ['target' => $n, 'ring' => $ring, 'points' => $n * $multiplier];
        $scoringDarts[] = $dart;
        if ($ring === 'double') $finishingDarts[] = $dart;
    }
}
$scoringDarts[] = ['target' => null, 'ring' => 'outer_bull', 'points' => 25];
$scoringDarts[] = ['target' => null, 'ring' => 'inner_bull', 'points' => 50];
$finishingDarts[] = ['target' => null, 'ring' => 'inner_bull', 'points' => 50];
for ($target = 121; $target <= 170; $target++) {
    $to170['rounds'][] = $makeLadderRound(count($to170['rounds']) + 1, [
        $makeDart(1, 20, 'triple'), $makeDart(2, null, 'miss'), $makeDart(3, null, 'miss'),
    ]);
    $checkout = null;
    foreach ($scoringDarts as $first) {
        foreach ($scoringDarts as $second) {
            foreach ($finishingDarts as $last) {
                if ($first['points'] + $second['points'] + $last['points'] === $target - 60) {
                    $checkout = [$first, $second, $last];
                    break 3;
                }
            }
        }
    }
    darts_test_expect($checkout !== null, 'Test fixture could not construct a 121 checkout.');
    $to170['rounds'][] = $makeLadderRound(count($to170['rounds']) + 1, array_map(
        static fn (array $dart, int $index): array => $makeDart($index + 1, $dart['target'], $dart['ring']),
        $checkout,
        array_keys($checkout),
    ));
}
$validated170 = darts_validate_submission($to170);
darts_test_expect(end($validated170['rounds'])['score_before'] === 110, 'The 170 checkout was not reached.');
$after170 = $to170;
$after170['rounds'][] = $makeLadderRound(count($after170['rounds']) + 1, $misses);
darts_test_expect_invalid($after170);
$unfinished170 = $to170;
$unfinished170['unfinished'] = true;
darts_test_expect_invalid($unfinished170);

echo "Darts submission validation tests passed.\n";
