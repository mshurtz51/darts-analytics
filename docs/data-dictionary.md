# Initial Data Dictionary

The schema in [`../database/schema.sql`](../database/schema.sql) stores
submitted games, including those explicitly saved as unfinished.
Each row in `throws` represents one dart that was actually thrown; a round
ending early does not get padded with artificial darts.

## Tables and grain

| Table | Grain | Purpose |
| --- | --- | --- |
| `players` | One row per player | Stable player identity, display name, unique username, and active state |
| `locations` | One row per shared venue name | Recorder venue directory, independent of a particular browser |
| `games` | One row per submitted game or practice session | Format, context, location, rules, submission idempotency, completion, winner, and status |
| `game_players` | One row per participant in a game | Player order and optional team membership |
| `turns` | One row per player's round | Round order, score snapshots, raw/credited round totals, and bust status |
| `throws` | One row per actual dart | Dart order, observed segment/ring, raw points, and entry method |
| `throw_corrections` | One row per correction to a throw | Previous throw state, correction reason, and revision order |

`game_players` uses `(game_id, player_id)` as its primary key. Players are
referenced by stable UUIDs rather than names. `display_name` may be shared;
`username` is a unique, case-insensitive ASCII handle. It is only a
selection/record identifier, not a login: there is no per-player password or
identity verification. The server should normalize usernames to lowercase and
validate their allowed characters before insertion. The current interface
accepts 1–32 lowercase letters, numbers, underscores, and hyphens.
The protected recorder loads active players and locations from a shared,
authenticated directory. Older browser-only entries remain on their device and
may be individually shared; they are not automatically imported. The
recorded-game archive remains in browser storage, including submitted games.
The location migration seeds the directory from submitted games, and future
game submissions add their venue transactionally.

`game_players.team_number` is `NULL` for individual games and a positive
per-game team number for team games. `games.winner_player_id` remains the
person who threw the winning dart; every participant with that player's team
number receives a win. 01 score snapshots and Cricket score snapshots reflect
the shared team score, while round and throw records remain owned by the
individual thrower. The additive `add-teams.sql` migration preserves old rows.

## Game formats and rules

- `x01` supports starting scores of 301, 501, or 701.
  `starting_score`, `double_in`, and `double_out` are required for this format.
- `121` is a straight-in, double-out practice ladder starting at 121, with
  three rounds per target. Checkout advances the target by one; failure drops
  it by one, not below the locked floor. A checkout in the first round locks
  that target. The session ends manually or upon checking out 170. Players
  alternate rounds and have independent targets. Sessions have no winner.
- `cricket` uses the standard 15–20 and bull targets. The format-specific
  double-in/out and starting-score fields are not applicable and should be
  `NULL`.
- `x01` and `cricket` support two or more teams, including teams with unequal
  numbers of players. Teams alternate turns and rotate their own players;
  teammates share 01 score and double-in state or Cricket marks and points.
  Team mode is not available in `121`.
- `free_practice` records throws without a game score state. Its rule fields
  are also `NULL`.
- `game_context` distinguishes practice from competitive play.
- `location_name` is an optional free-text venue for the game, not a player's
  home or profile location. It is limited to 120 characters.
  - A finished game or deliberately kept unfinished game is the submission unit.
    It contains its participants, chronological rounds, and actual throws.
    The browser keeps a local archive and sends a game only after the recorder
    user explicitly submits it. An unfinished game has no winner and may have
    no rounds or a partial final round.
- One game row represents one game/leg. Multi-leg matches and sets are deferred.

The server rejects invalid combinations, including an X01 game without a
starting score, Cricket games with X01 rules, invalid 121 settings, a winner
who is not a participant, or a competitive free-practice session.

The X01 starting-score and double-in/double-out values must be explicit in
each submitted game. The prototype offers 301/501/701 and defaults to
straight-in/double-out.
`double_bull` defaults to true for existing games. It can be false only for
straight-in, straight-out 01. New single-bull games set `single_bull_50` to
true and credit 50 for either bull. This flag defaults to false for previous
games, preserving their 25/25 rule. Double bull credits inner 50 and outer 25;
Cricket and 121 require it on. Physical ring and raw board-face value remain
unchanged by these rules.

## Throw outcome

`segment_number` is 1–20 for a recorded numbered wedge and `NULL` for bulls,
misses, or bounce-outs. `ring` identifies inner single, outer single, double,
triple, outer bull, inner bull, miss, or bounce-out. Thus an inner single and
outer single remain distinguishable without storing board coordinates.

`raw_points` is the board-face value for that throw: number × multiplier,
25/50 for outer/inner bull, or zero for a miss/bounce-out. In Cricket, a hit
on 1–14 retains its number, ring, and raw board-face value, but scores no
Cricket marks or points. Values are validated against `segment_number` and
`ring` by the server.

`dart_number` is 1–3 within a round. A round's actual dart count is derived
from its throw rows rather than stored separately. `turn_number` is
chronological within the game.

For Cricket, inner and outer singles count as one mark, doubles as two, triples
as three, outer bull as one, and inner bull as two. Only 15–20 and bull can
close Cricket targets. Numbered hits on 1–14 are Cricket misses and earn no
marks or points, but remain mapped hits in the heatmap. A physical miss or
bounce-out has no numbered location. Previously recorded Cricket misses have
no recoverable location. The scoreboard shows mark progress as `/`, `X`, then a
circled `X` when the target is closed. A target takes three marks to close.
In multiplayer Cricket, marks beyond the third score the target value for
each extra mark while at least one opponent still has that target open.
Single-player Practice also scores extra marks on a target already closed by
that player, since there is no opponent to keep it open. A player wins after
closing every target and reaching at least the score of every opponent.

Intended targets and coordinates are not captured in this version. A
board-shaped heat map may show the frequency of the recorded segment/ring
categories, because those categories are stored per dart. This is a
target-zone frequency view, not a map of exact impact points or intended aim.
Misses and bounce-outs have no segment target and must be shown separately.
Analytics must not infer a player's intended target from the actual hit or
claim intended-target accuracy.

## Scoring and derived values

- `raw_turn_score` is the sum of recorded dart face values for that round.
- For X01, `credited_turn_score` is the points applied under that game's
  double-in/double-out rules and is zero on a bust. `player_score_before` and
  `player_score_after` are remaining scores; on a bust they are equal.
- For Cricket, `credited_turn_score` is the points earned under the game rules.
  Player score snapshots are cumulative points. `raw_turn_score` remains the
  sum of face values, not the points credited by Cricket.
- For free practice, score snapshots are `NULL`; credited and raw round totals
  both equal the sum of throw points.
- An 01 three-dart average is credited points divided by actual darts thrown,
  multiplied by three; bust rounds contribute zero credited points while their
  recorded darts remain in the denominator. Cricket scoring rate is credited
  points per recorded round. The dashboard reports Low Tons (100–139) and High
  Tons (140+, including 180) as non-overlapping 01 scoring bands.
- Finish-visit conversion counts turns that start on a finishable score and
  finish the game, divided by all such turns. Straight-in double-out games use
  possible double-out scores (2–170, excluding impossible totals); straight-in
  straight-out games use scores of 1–180. The dashboard shows these finish
  types separately and excludes double-in games because per-turn double-in
  state is not stored. Bust visits starting on a finishable score are counted
  separately. The incomplete final round of an unfinished game is excluded
  unless it ended in a bust. This is not dart-level double accuracy because
  intended checkout targets are not recorded.
- Performance trends can group games by each player's chronological game
  number or by UTC week, month, and year.
  Public heat-map data is aggregated by player, month, game format/context,
  target segment, and ring. Public game histories also expose game metadata,
  usernames, venue, round score snapshots, and recorded throws, but not internal
  database IDs or precise impact coordinates.
- In double-out X01, a throw busts if it takes the score below zero, leaves
  exactly one, or reaches zero without a double (including inner bull). A bust
  scores zero for the round and restores the score from before that round.
- `is_bust` applies to the round, not to an individual dart. Actual throws are
  retained even when a round busts.

These round totals and score snapshots are derived by the game engine. The
server must recalculate and validate them from the throw rows and rules during
submission and correction; they must never be trusted as client-supplied
values.

## Integrity and corrections

The browser prototype saves the active game and finished-game archive in
versioned browser storage. Editing a finished game replays its throws in order
and recalculates round totals, score snapshots, and the winner. Corrections
that would leave the archived game incomplete or invalid are rejected.

- `submission_id` is a client-generated UUID with a unique database constraint,
  making retries idempotent. `submission_hash` is a server-computed SHA-256 hash
  of the normalized game payload. A retry with the same id and same normalized
  data returns the original game; reusing the id for different game data is
  rejected.
- Foreign keys prevent orphaned games, participants, turns, throws, and
  corrections. Unique constraints prevent duplicate participants, turn
  numbers, and dart positions.
- The server must validate target/ring combinations, dart order, score
  transitions, player membership, game completion, and winner eligibility.
  These cross-field rules are intentionally enforced by server validation so
  the initial DDL remains compatible with the hosting database version.
- Local corrections are available before submission. A post-submission
  correction workflow is deferred; when implemented, it must update the
  current `throws` row and insert its previous values as JSON in
  `throw_corrections` in the same transaction, require a reason, recalculate
  the affected turn and game, and set `game_status` to `corrected`.
- A game is voided rather than deleted. Set `game_status` to `voided` and
  record `voided_at` and `void_reason`; exclude voided games from analytics.
- Public analytics require `public_dashboard_from_utc` in the private
  application config. It is an ISO 8601 UTC timestamp; games completed before
  it are excluded, which keeps historical test submissions out of public
  statistics.
- All submitted or corrected 01 and Cricket games on or after the cutoff are
  public unless voided; the dashboard does not use a per-player consent gate.
  Public output includes player names/usernames and individual game histories.
  Existing deployments may retain legacy `public_profile_enabled` and
  `public_profile_consent_at` columns; the dashboard does not read them.

The schema uses UUID strings and JSON correction snapshots. The observed host
database is MariaDB 11.4.13, which meets the schema's MariaDB 10.2.7+ baseline.
The user reports that the dedicated database, user grants, schema import, and
live test submissions are complete. The public dashboard remains disabled
until its private cutoff is configured.
