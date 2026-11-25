# Initial Data Dictionary

The schema in [`../database/schema.sql`](../database/schema.sql) stores
submitted games. Unfinished games remain in the browser until submission.
Each row in `throws` represents one dart that was actually thrown; a round
ending early does not get padded with artificial darts.

## Tables and grain

| Table | Grain | Purpose |
| --- | --- | --- |
| `players` | One row per player | Stable player identity, display name, unique username, active/public-consent state |
| `games` | One row per submitted game or practice session | Format, context, location, rules, submission idempotency, completion, winner, and status |
| `game_players` | One row per participant in a game | Player order and participant membership |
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
In the local prototype, the player directory is stored in this browser's
local storage; submitted game records are not persisted there.

## Game formats and rules

- `x01` supports starting scores of 301, 501, or 701.
  `starting_score`, `double_in`, and `double_out` are required for this format.
- `cricket` uses the standard 15–20 and bull targets. The format-specific
  double-in/out and starting-score fields are not applicable and should be
  `NULL`.
- `free_practice` records throws without a game score state. Its rule fields
  are also `NULL`.
- `game_context` distinguishes practice from competitive play.
- `location_name` is an optional free-text venue for the game, not a player's
  home or profile location. It is limited to 120 characters.
  - A completed game is the submission unit. It contains its participants,
    chronological rounds, and actual throws; the current prototype only keeps
    completed games in the open page session and does not upload them.
- One game row represents one game/leg. Multi-leg matches and sets are deferred.

The server must reject invalid combinations, including an X01 game without a
starting score, non-X01 games with X01 rules, a winner who is not a participant,
or a competitive free-practice session.

The X01 starting-score and double-in/double-out values must be explicit in
each submitted game. The prototype offers 301/501/701 and defaults to
straight-in/double-out.

## Throw outcome

`segment_number` is 1–20 for a recorded numbered wedge and `NULL` for bulls,
misses, or bounce-outs. `ring` identifies inner single, outer single, double,
triple, outer bull, inner bull, miss, or bounce-out. Thus an inner single and
outer single remain distinguishable without storing board coordinates.

`raw_points` is the board-face value for that throw: number × multiplier,
25/50 for outer/inner bull, or zero for a miss/bounce-out. In Cricket, a hit
outside 15–20 is entered as a miss, so its exact number and board-face value
are not captured. Values are validated against `segment_number` and `ring` by
the server.

`dart_number` is 1–3 within a round. A round's actual dart count is derived
from its throw rows rather than stored separately. `turn_number` is
chronological within the game.

For Cricket, inner and outer singles count as one mark, doubles as two, triples
as three, outer bull as one, and inner bull as two. Only 15–20 and bull can
close Cricket targets. The interface offers only 15–20 and quick-entry
controls; any other numbered hit is recorded as a miss and earns no Cricket
marks or points. The scoreboard shows mark progress as `/`, `X`, then a
circled `X` when the target is closed. A target takes three marks to close.
In multiplayer Cricket, marks beyond the third score the target value for
each extra mark while at least one opponent still has that target open.
Single-player Practice also scores extra marks on a target already closed by
that player, since there is no opponent to keep it open. A player wins after
closing every target and reaching at least the score of every opponent.

Intended targets and coordinates are not captured in this version. Analytics
must not infer a player's intended target from the actual hit. Spatial
visualizations and intended-target accuracy are therefore out of scope until
those observations are deliberately added.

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
- Public profiles are disabled by default. Enable them only after recording
  player consent.

The schema uses UUID strings and JSON correction snapshots. The observed host
database is MariaDB 11.4.13, which meets the schema's MariaDB 10.2.7+ baseline.
This does not confirm database creation rights, dedicated-user grants, or
production connectivity; do not deploy until these are verified.
