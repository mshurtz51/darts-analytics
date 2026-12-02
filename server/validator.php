<?php
declare(strict_types=1);

function darts_team_validation_version(): int
{
    return 1;
}

function darts_invalid(string $message): never
{
    throw new InvalidArgumentException($message);
}

function darts_is_uuid(mixed $value): bool
{
    return is_string($value)
        && preg_match('/\A[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}\z/iD', $value) === 1;
}

function darts_text(mixed $value, int $maximum, bool $allowEmpty = false): string
{
    if (!is_string($value)) {
        darts_invalid('A text field has an invalid value.');
    }
    $value = trim($value);
    if ((!$allowEmpty && $value === '')
        || preg_match('/\A[^\p{C}]{' . ($allowEmpty ? '0' : '1') . ',' . $maximum . '}\z/uD', $value) !== 1) {
        darts_invalid('A text field is empty, too long, or contains unsupported characters.');
    }

    return $value;
}

function darts_username(mixed $value): string
{
    $username = strtolower(darts_text($value, 32));
    if (preg_match('/\A[a-z0-9][a-z0-9_-]{0,31}\z/D', $username) !== 1) {
        darts_invalid('Player usernames must use lowercase letters, numbers, underscores, or hyphens.');
    }

    return $username;
}

function darts_iso_datetime(mixed $value): DateTimeImmutable
{
    if (!is_string($value)
        || preg_match('/\A\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z\z/D', $value) !== 1) {
        darts_invalid('Game timestamps must be ISO 8601 UTC values.');
    }
    $parsed = DateTimeImmutable::createFromFormat(
        '!Y-m-d\TH:i:s.v\Z',
        $value,
        new DateTimeZone('UTC'),
    );
    $errors = DateTimeImmutable::getLastErrors();
    if (!$parsed || ($errors !== false && ($errors['warning_count'] > 0 || $errors['error_count'] > 0))
        || $parsed->format('Y-m-d\TH:i:s.v\Z') !== $value) {
        darts_invalid('A game timestamp is not a valid date and time.');
    }

    return $parsed;
}

function darts_raw_points(string $ring, ?int $target): int
{
    $multipliers = [
        'single_inner' => 1,
        'single_outer' => 1,
        'double' => 2,
        'triple' => 3,
        'outer_bull' => 25,
        'inner_bull' => 50,
        'miss' => 0,
        'bounce_out' => 0,
    ];

    return in_array($ring, ['outer_bull', 'inner_bull', 'miss', 'bounce_out'], true)
        ? $multipliers[$ring]
        : $target * $multipliers[$ring];
}

function darts_normalize_throw(mixed $throw): array
{
    if (!is_array($throw)
        || !isset($throw['dartNumber'])
        || !is_int($throw['dartNumber'])
        || !isset($throw['ring'])
        || !is_string($throw['ring'])) {
        darts_invalid('A dart record is incomplete.');
    }

    $dartNumber = $throw['dartNumber'];
    $ring = $throw['ring'];
    $numberedRings = ['single_inner', 'single_outer', 'double', 'triple'];
    $otherRings = ['outer_bull', 'inner_bull', 'miss', 'bounce_out'];
    $isNumberedRing = in_array($ring, $numberedRings, true);
    if (!$isNumberedRing && !in_array($ring, $otherRings, true)) {
        darts_invalid('A dart uses an unsupported ring or outcome.');
    }

    $target = $throw['targetNumber'] ?? null;
    if ($isNumberedRing) {
        if (!is_int($target) || $target < 1 || $target > 20) {
            darts_invalid('Numbered darts need a target from 1 to 20.');
        }
    } elseif ($target !== null) {
        darts_invalid('Bull, miss, and bounce-out records must not include a numbered target.');
    }

    return [
        'dart_number' => $dartNumber,
        'segment_number' => $target,
        'ring' => $ring,
        'raw_points' => darts_raw_points($ring, $target),
    ];
}

function darts_is_double(string $ring): bool
{
    return $ring === 'double' || $ring === 'inner_bull';
}

function darts_cricket_target(array $throw): ?string
{
    if ($throw['ring'] === 'outer_bull' || $throw['ring'] === 'inner_bull') {
        return 'bull';
    }
    $target = $throw['segment_number'];
    return $target !== null && $target >= 15 && $target <= 20 ? (string) $target : null;
}

function darts_cricket_marks(array $throw): int
{
    return match ($throw['ring']) {
        'double', 'inner_bull' => 2,
        'triple' => 3,
        'single_inner', 'single_outer', 'outer_bull' => 1,
        default => 0,
    };
}

function darts_cricket_won(string $playerId, array $marks, array $scores, array $playerIds): bool
{
    foreach (['20', '19', '18', '17', '16', '15', 'bull'] as $target) {
        if ($marks[$playerId][$target] < 3) {
            return false;
        }
    }
    foreach ($playerIds as $opponentId) {
        if ($opponentId !== $playerId && $scores[$playerId] < $scores[$opponentId]) {
            return false;
        }
    }

    return true;
}

function darts_validate_submission(array $input): array
{
    $unfinished = $input['unfinished'] ?? false;
    if (!is_bool($unfinished)) {
        darts_invalid('The unfinished game flag must be true or false.');
    }
    $submissionId = $input['submissionId'] ?? null;
    if (!darts_is_uuid($submissionId)) {
        darts_invalid('The submission id must be a UUID.');
    }

    $format = $input['format'] ?? null;
    if (!is_string($format) || !in_array($format, ['x01', '121', 'cricket'], true)) {
        darts_invalid('The game format is not supported.');
    }
    $context = $input['context'] ?? null;
    if (!is_string($context) || !in_array($context, ['practice', 'competitive'], true)) {
        darts_invalid('The game context is not supported.');
    }
    $locationValue = $input['locationName'] ?? '';
    $location = darts_text($locationValue, 120, true);
    $location = $location === '' ? null : $location;

    $startingScore = $input['startingScore'] ?? null;
    $doubleIn = $input['doubleIn'] ?? null;
    $doubleOut = $input['doubleOut'] ?? null;
    $doubleBull = array_key_exists('doubleBull', $input) ? $input['doubleBull'] : true;
    $singleBull50 = array_key_exists('singleBull50', $input) ? $input['singleBull50'] : false;
    if (!is_bool($doubleBull)
        || (!$doubleBull && ($format !== 'x01' || $doubleIn !== false || $doubleOut !== false))) {
        darts_invalid('Double bull is required for Cricket, 121, and double-in or double-out games.');
    }
    if (!is_bool($singleBull50) || ($singleBull50 && $doubleBull)) {
        darts_invalid('The single-bull scoring rule is invalid.');
    }
    if ($format === 'x01') {
        if (!is_int($startingScore) || !in_array($startingScore, [301, 501, 701], true)
            || !is_bool($doubleIn) || !is_bool($doubleOut)) {
            darts_invalid('X01 games need a valid starting score and explicit double rules.');
        }
    } elseif ($format === '121') {
        if ($startingScore !== 121 || $doubleIn !== false || $doubleOut !== true || $context !== 'practice') {
            darts_invalid('121 requires practice, straight-in, double-out, and a starting target of 121.');
        }
    } elseif ($startingScore !== null || $doubleIn !== null || $doubleOut !== null) {
        darts_invalid('Cricket games must not include X01 rules.');
    }

    $playersInput = $input['players'] ?? null;
    if (!is_array($playersInput) || !array_is_list($playersInput)
        || count($playersInput) < 1 || count($playersInput) > 32) {
        darts_invalid('A game must have between 1 and 32 players.');
    }
    $players = [];
    $playerIds = [];
    $usernames = [];
    foreach ($playersInput as $player) {
        if (!is_array($player)) {
            darts_invalid('A player record is invalid.');
        }
        $clientId = darts_text($player['id'] ?? null, 128);
        $displayName = darts_text($player['displayName'] ?? null, 80);
        $username = darts_username($player['username'] ?? null);
        if (isset($playerIds[$clientId]) || isset($usernames[$username])) {
            darts_invalid('Player ids and usernames must be unique within a game.');
        }
        $playerIds[$clientId] = true;
        $usernames[$username] = true;
        $players[] = [
            'client_id' => $clientId,
            'display_name' => $displayName,
            'username' => $username,
        ];
    }

    $teams = null;
    $teamByPlayer = [];
    if (array_key_exists('teams', $input)) {
        $teamsInput = $input['teams'];
        if ($format === '121' || !is_array($teamsInput) || !array_is_list($teamsInput)
            || count($teamsInput) < 2 || count($teamsInput) > count($players)) {
            darts_invalid('Team games require at least two nonempty teams and do not support 121.');
        }
        $teams = [];
        $teamNumbers = [];
        foreach ($teamsInput as $team) {
            if (!is_array($team) || !is_int($team['number'] ?? null)
                || $team['number'] < 1 || $team['number'] > count($teamsInput)
                || isset($teamNumbers[$team['number']])
                || !is_array($team['playerIds'] ?? null) || !array_is_list($team['playerIds'])
                || count($team['playerIds']) === 0) {
                darts_invalid('Each team needs a unique number and at least one player.');
            }
            $teamNumbers[$team['number']] = true;
            foreach ($team['playerIds'] as $memberId) {
                if (!is_string($memberId) || !isset($playerIds[$memberId]) || isset($teamByPlayer[$memberId])) {
                    darts_invalid('Every player must be assigned to exactly one team.');
                }
                $teamByPlayer[$memberId] = $team['number'];
            }
            $teams[] = ['number' => $team['number'], 'player_ids' => $team['playerIds']];
        }
        if (count($teamByPlayer) !== count($players)) {
            darts_invalid('Every player must be assigned to exactly one team.');
        }
    }

    $startedAt = darts_iso_datetime($input['startedAt'] ?? null);
    $completedAt = darts_iso_datetime($input['completedAt'] ?? null);
    $now = new DateTimeImmutable('now', new DateTimeZone('UTC'));
    if ($completedAt < $startedAt || $completedAt > $now->modify('+10 minutes')) {
        darts_invalid('The game completion time must follow its start time and cannot be in the future.');
    }

    $roundsInput = $input['rounds'] ?? null;
    if (!is_array($roundsInput) || !array_is_list($roundsInput)
        || (!$unfinished && $format !== '121' && count($roundsInput) < 1) || count($roundsInput) > 10000) {
        darts_invalid('A game must contain a valid list of rounds; finished games require at least one round.');
    }

    $playerClientIds = array_column($players, 'client_id');
    $rounds = [];
    $winnerClientId = null;
    if ($format === 'x01' || $format === '121') {
        $scores = array_fill_keys($playerClientIds, $startingScore);
        $opened = array_fill_keys($playerClientIds, !$doubleIn);
        $ladderTargets = array_fill_keys($playerClientIds, 121);
        $ladderFloors = array_fill_keys($playerClientIds, 121);
        $ladderVisits = array_fill_keys($playerClientIds, 0);
    } else {
        $targets = ['20', '19', '18', '17', '16', '15', 'bull'];
        $marks = [];
        $scores = array_fill_keys($playerClientIds, 0);
        foreach ($playerClientIds as $playerId) {
            $marks[$playerId] = array_fill_keys($targets, 0);
        }
    }

    foreach ($roundsInput as $roundIndex => $roundInput) {
        $roundNumber = $roundIndex + 1;
        if (!is_array($roundInput)
            || ($roundInput['number'] ?? null) !== $roundNumber
            || !is_string($roundInput['playerId'] ?? null)) {
            darts_invalid('Round numbers and player assignments must be chronological.');
        }
        $playerId = $roundInput['playerId'];
        if ($teams !== null) {
            $team = $teams[$roundIndex % count($teams)];
            $teamVisit = intdiv($roundIndex, count($teams));
            $expectedPlayerId = $team['player_ids'][$teamVisit % count($team['player_ids'])];
        } else {
            $expectedPlayerId = $playerClientIds[$roundIndex % count($players)];
        }
        if ($playerId !== $expectedPlayerId) {
            darts_invalid('Players must take turns in their recorded order.');
        }
        $throwsInput = $roundInput['throws'] ?? null;
        if (!is_array($throwsInput) || !array_is_list($throwsInput)
            || count($throwsInput) < 1 || count($throwsInput) > 3) {
            darts_invalid('Each round must contain one to three actual darts.');
        }
        $throws = [];
        foreach ($throwsInput as $throwIndex => $throwInput) {
            $throw = darts_normalize_throw($throwInput);
            if ($throw['dart_number'] !== $throwIndex + 1) {
                darts_invalid('Dart numbers must be chronological within each round.');
            }
            $throws[] = $throw;
        }

        $scoreBefore = $scores[$playerId];
        $rawTurnScore = array_sum(array_column($throws, 'raw_points'));
        $creditedTurnScore = 0;
        $bust = false;
        $won = false;

        if ($format === 'x01' || $format === '121') {
            $remaining = $scoreBefore;
            $throwsPlayed = 0;
            foreach ($throws as $throw) {
                $throwsPlayed++;
                $points = 0;
                if (!$doubleIn || $opened[$playerId] || darts_is_double($throw['ring'])) {
                    $points = !$doubleBull && in_array($throw['ring'], ['inner_bull', 'outer_bull'], true)
                        ? ($singleBull50 ? 50 : 25)
                        : $throw['raw_points'];
                    if (darts_is_double($throw['ring'])) {
                        $opened[$playerId] = true;
                    }
                }
                $nextScore = $remaining - $points;
                if ($nextScore < 0
                    || ($doubleOut && $nextScore === 1)
                    || ($doubleOut && $nextScore === 0 && !darts_is_double($throw['ring']))) {
                    $bust = true;
                    $remaining = $scoreBefore;
                    $creditedTurnScore = 0;
                    break;
                }
                $remaining = $nextScore;
                $creditedTurnScore += $points;
                if ($remaining === 0) {
                    $won = true;
                    break;
                }
            }
            if (($bust || $won) && $throwsPlayed !== count($throws)) {
                darts_invalid('No darts may be recorded after a bust or checkout.');
            }
            $scores[$playerId] = $remaining;
            if ($teams !== null) {
                foreach ($teamByPlayer as $memberId => $teamNumber) {
                    if ($teamNumber === $teamByPlayer[$playerId]) {
                        $scores[$memberId] = $remaining;
                        $opened[$memberId] = $opened[$playerId];
                    }
                }
            }
            $scoreAfter = $remaining;
            if ($won && $format !== '121') {
                $winnerClientId = $playerId;
            }
        } else {
            $soloPractice = $context === 'practice' && count($players) === 1;
            $scoreBefore = $scores[$playerId];
            $marksEarned = 0;
            foreach ($throws as $throwIndex => $throw) {
                $target = darts_cricket_target($throw);
                $hitMarks = darts_cricket_marks($throw);
                if ($target !== null && $hitMarks > 0) {
                    $currentMarks = $marks[$playerId][$target];
                    $opponentsOpen = false;
                    foreach ($playerClientIds as $opponentId) {
                        if ($opponentId !== $playerId
                            && ($teams === null || $teamByPlayer[$opponentId] !== $teamByPlayer[$playerId])
                            && $marks[$opponentId][$target] < 3) {
                            $opponentsOpen = true;
                            break;
                        }
                    }
                    $creditedMarks = min($hitMarks, max(0, 3 - $currentMarks));
                    $excessMarks = $hitMarks - $creditedMarks;
                    $marks[$playerId][$target] = min(3, $currentMarks + $hitMarks);
                    $marksEarned += $creditedMarks;
                    if ($opponentsOpen || $soloPractice) {
                        $targetValue = $target === 'bull' ? 25 : (int) $target;
                        $creditedTurnScore += $excessMarks * $targetValue;
                        $scores[$playerId] += $excessMarks * $targetValue;
                    }
                    if ($teams !== null) {
                        foreach ($teamByPlayer as $memberId => $teamNumber) {
                            if ($teamNumber === $teamByPlayer[$playerId]) {
                                $marks[$memberId] = $marks[$playerId];
                                $scores[$memberId] = $scores[$playerId];
                            }
                        }
                    }
                }
                if (darts_cricket_won($playerId, $marks, $scores, $playerClientIds)) {
                    $won = true;
                    if ($throwIndex !== count($throws) - 1) {
                        darts_invalid('No darts may be recorded after the winning Cricket dart.');
                    }
                    break;
                }
            }
            $scoreAfter = $scores[$playerId];
            if ($won) {
                $winnerClientId = $playerId;
            }
        }

        if ($won && $format !== '121' && $roundIndex !== count($roundsInput) - 1) {
            darts_invalid('A game cannot contain rounds after its winning round.');
        }
        $unfinishedFinalRound = ($unfinished || $format === '121') && $roundIndex === count($roundsInput) - 1;
        if (!$won && !$bust && count($throws) !== 3 && !$unfinishedFinalRound) {
            darts_invalid('A non-winning round must contain three darts.');
        }

        $rounds[] = [
            'number' => $roundNumber,
            'player_client_id' => $playerId,
            'throws' => $throws,
            'score_before' => $scoreBefore,
            'score_after' => $scoreAfter,
            'raw_turn_score' => $rawTurnScore,
            'credited_turn_score' => $creditedTurnScore,
            'is_bust' => $bust,
        ];
        if ($format === '121' && ($won || $bust || count($throws) === 3)) {
            $ladderVisits[$playerId]++;
            if ($won) {
                if ($ladderVisits[$playerId] === 1) {
                    $ladderFloors[$playerId] = $ladderTargets[$playerId];
                }
                if ($ladderTargets[$playerId] === 170) {
                    if ($roundIndex !== count($roundsInput) - 1 || $unfinished) {
                        darts_invalid('A 121 session ends when 170 is checked out.');
                    }
                } else {
                    $ladderTargets[$playerId]++;
                }
                $scores[$playerId] = $ladderTargets[$playerId];
                $ladderVisits[$playerId] = 0;
            } elseif ($ladderVisits[$playerId] === 3) {
                $ladderTargets[$playerId] = max($ladderFloors[$playerId], $ladderTargets[$playerId] - 1);
                $scores[$playerId] = $ladderTargets[$playerId];
                $ladderVisits[$playerId] = 0;
            }
        }
    }

    if (!$unfinished && $format !== '121' && $winnerClientId === null) {
        darts_invalid('The final round must complete a valid game checkout or Cricket win.');
    }
    if ($unfinished && $winnerClientId !== null) {
        darts_invalid('An unfinished game cannot have a winning dart.');
    }

    $game = [
        'submission_id' => strtolower($submissionId),
        'game_type' => $format,
        'game_context' => $context,
        'location_name' => $location,
        'starting_score' => $startingScore,
        'double_in' => $doubleIn,
        'double_out' => $doubleOut,
        'started_at' => $startedAt->format('Y-m-d H:i:s.v'),
        'completed_at' => $completedAt->format('Y-m-d H:i:s.v'),
        'players' => $players,
        'rounds' => $rounds,
        'winner_client_id' => $winnerClientId,
    ];
    if ($unfinished) {
        $game['game_status'] = 'unfinished';
    }
    if (!$doubleBull) {
        $game['double_bull'] = false;
    }
    if ($singleBull50) {
        $game['single_bull_50'] = true;
    }
    if ($teams !== null) {
        $game['teams'] = $teams;
    }
    return $game;
}
