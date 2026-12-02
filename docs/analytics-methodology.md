# Dashboard analytics methodology

## Eligible data

The public dashboard uses submitted, corrected, and unfinished 01, 121, and Cricket games
ended on or after the private UTC publication cutoff. Voided games are
excluded. There is no per-player consent filter in the dashboard. Public
histories include each eligible game's participants' display names and
usernames, venue, winner, round score snapshots, and recorded throws. Internal
game, player, turn, and throw IDs are not returned. Aggregates and histories are
grouped or filtered using each view's selected time period.

## Filters and comparisons

The performance snapshot and leaderboards share format and game-context
filters; the snapshot also has player and comparison selectors. Performance
trends, throw distribution, closeout performance, and Game History each have
their own nearby filters so changing one view does not unexpectedly change
another. The dashboard-wide unfinished-game checkbox defaults to including
unfinished games and applies to all views, including Game History.

Performance trends can be grouped by each player's chronological game number
or by UTC week, month, or year. In game view, players are aligned by their own
game number rather than requiring both players to have played the same match.
Time-bucket views aggregate each player's selected games in that bucket. A
second player may be selected for side-by-side comparison. The trend metrics
are win rate, darts per game, or format-specific scoring rate. The formats'
scoring rates use different units, so the chart requires one format when
displaying scoring rate.

Game History has independent player, format, game-context, and all-time/last
seven days/current month/current year filters. The throw-distribution view has
the same player, format, and context filters, plus all games, a recent time
period, or one specific game. Specific-game choices show the date, format and starting score
when applicable, the player's darts thrown, and venue. The optional board
labels show each hit zone's percentage of mapped hits without on-board counts;
misses and bounce-outs remain separately summarized.

## Scoring metrics

- **01 three-dart average:** total credited points divided by the number of
  recorded darts, multiplied by three. Bust rounds add zero credited points,
  while their actual recorded darts remain in the denominator.
- **121 three-dart average:** calculated the same way, separately from 01.
  121 sessions are practice without a winner and do not enter win/loss or
  finished-game rate calculations. Their throws are included in distribution
  and history, but not the 01 checkout panel or leaderboard.
- **Cricket points per round:** credited Cricket points divided by recorded
  player rounds.
- **Win rate:** wins divided by finished games. Unfinished games are neither
  wins nor losses. In a team game, each member of the winning team gets a win;
  scoring, darts, rounds and finish visits belong only to the actual thrower.
- **Darts per game:** actual darts in finished games divided by finished games.
  The number of games displayed includes unfinished games when selected.
- **Low Tons:** credited 01 rounds scoring 100–139.
- **High Tons:** credited 01 rounds scoring 140 or more, including 180s. These
  bands do not overlap.

## 01 checkout and closeout performance

The closeout panel and 01 leaderboard report **finish-visit conversion**, not
dart-level double accuracy. For straight-in, double-out games, a finishable
visit starts on a possible double-out score (2–170, excluding impossible
totals). For straight-in, straight-out games, a finishable visit starts on a
score from 1–180. Conversion is successful finishes divided by finishable
visits; bust visits from finishable scores are counted separately. The panel
shows double-out and straight-out results separately and reports eligible game
counts as well as finishable visits. Its 3-dart average uses all selected 01
games, not just games with finishable visits.
An unfinished game's last partial visit does not count as a finishable visit
unless it ended in a bust; its actual darts and credited points still contribute
to scoring and distribution statistics.

This separates scoring pace from converting a chance to finish: 3-dart average
still includes the actual darts thrown on bust visits, while the closeout
metrics show how often finishable visits end in a finish. Double-in games are
excluded because the database does not store each player's open/closed state per
turn. Intended checkout targets are not captured, so this is not a double-hit
attempt percentage and must not be described as dart-level accuracy.

The 01 leaderboard includes 3-dart average, finish conversion, finish bust
visits, Low Tons, and High Tons. Cricket has a separate leaderboard with points
per round rather than an 01 scoring rate.

## Target-zone heat map

Each recorded throw stores a segment number and ring category. The heat map
places those categories into their corresponding standard board zones and
colors zones by each player's share of mapped hits in the active filters.
The percentage toggle labels hit zones with their percentage of mapped hits.
Misses and bounce-outs have no recorded segment and are summarized separately.
Cricket hits on 1–14 are scoring misses, but appear in their recorded board
zones rather than the unplaced-miss count. Older misses recorded without a
location remain unplaced.

This is categorical target-zone frequency, not a sensor-derived map of exact
impact coordinates, intended aim, or miss direction. It does not claim
intended-target accuracy.

## Reference dashboards

These are references for darts statistics and data-dense presentation, not
sources of private data or assets:

- [Darts Orakel](https://dartsorakel.com/) presents player statistics, match
  averages, win probabilities, tournament records, and leaderboards.
- [DartConnect](https://www.dartconnect.com/) is a darts scoring platform with
  player-focused scoring and stats products.
- [Baseball Savant](https://baseballsavant.mlb.com/) is a design reference for
  filterable, exploratory sports data. This dashboard uses its own styling
  and does not reuse Baseball Savant branding or artwork.
