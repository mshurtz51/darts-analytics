# Darts Analytics

A browser-based darts recording and analytics project for a small group of
players. The site will provide a public, read-only analytics dashboard and a
password-protected game recorder, without individual player accounts.

## Planned website paths

- `/analytics/darts` — read-only dashboard with public player summaries,
  aggregate statistics, and individual game histories.
- `/analytics/darts/input` — game recorder protected by a shared password.
- The Analytics page links to the dashboard and recorder.
- A private record-management page will be defined before implementation.

Players will enter a display name and unique username when added to a game.
The username is a player identifier, not an account credential; there are no
individual passwords or verified user accounts. The shared recorder password
controls access to the tool but does not verify player identity.

## Initial game-entry scope

- 01 games starting at 301, 501, or 701, with checkout and bust scoring
- 121 practice: up to three rounds per checkout target, starting at 121;
  successful checkouts advance one, failures fall back one, and a first-round
  checkout locks that target as the minimum. Finish manually or by checking out 170.
- Optional single-bull scoring (both bulls 50) for new straight-in/straight-out
  01 games; double bull (inner 50, outer 25) is required for Cricket, 121, and
  double-in or double-out games. Older single-bull games retain 25 for both.
- Cricket
- Optional teams in 01 and Cricket: choose the number of teams and assign
  every player. Teams alternate rounds and rotate their own players; teammates
  share the score and Cricket marks while each player's darts remain individual.
- One-tap target/ring entry for all games, including inner/outer singles and
  bulls, with grouped numbers and a compact active-game scoreboard. Cricket
  hits on 1–14 score as misses but retain their board location.
- Confirm each round after three darts, a bust, or a checkout. Undo current darts
  or reopen the most recent confirmed round; replacing current darts requires
  confirmation. Completed games open a recap for review and secure submission.
- Round totals, Cricket marks/points, and a per-game venue
- Explicit Start game / Finish game flow, with completed games grouped in a
  session archive; Cancel game can discard a game or keep it as unfinished
- Shared player and location selection in the protected recorder, with
  individually selected imports from older browser-only lists
- No SVG throw-entry board or throw coordinates
- Review and correction before a game is submitted

## Project status

Milestones 3 and 4 are complete. The recorder applies 01, 121, and Cricket scoring,
supports review and correction of completed games, and saves the active game
and finished-game archive in this browser across reloads. The protected
recorder's shared player and location directory and team mode are implemented
locally but require the documented migrations and database integration tests
before deployment. Milestone 5's protected route, server-side game
validation, and transactional/idempotent submission are implemented in source;
the user reports that live test games submitted successfully. The read-only
dashboard supports independent visual filters, game/time trends, scoring
summaries, separate 01 and Cricket leaderboards, finish-visit conversion, and
a board-zone heat map from recorded target/ring categories. Closeout metrics
include straight-in games with either finish rule and are not intended double
attempts. The dashboard excludes games before the private
`public_dashboard_from_utc` cutoff and excludes voided games. After the cutoff,
public histories show player display names and usernames, venue, winner,
round-level scores, and recorded darts. Internal database IDs and precise
impact coordinates are not exposed. The heat map shows recorded zone frequency,
not intended aim or exact landing position.
These latest dashboard changes are local and have not been uploaded or verified
on the live site.
See the [upload instructions](../UPLOAD-INSTRUCTIONS.md), [architecture notes](docs/architecture.md),
[data dictionary](docs/data-dictionary.md), and
[analytics methodology](docs/analytics-methodology.md).

## Data and secrets

Git stores application source, documentation, and database schema only. Live
game records belong in the production relational database and must not be
committed. Passwords and database credentials must be stored outside the
repository. Configure the recorder with a PHP file outside `public_html` and
outside Git; see the example in `server/config.example.php`.

## Development

Run the current static throw-entry prototype from the repository root:

```powershell
python -m http.server 8000 --directory web
```

Then open `http://localhost:8000`. Player and location lists are saved in
browser storage on that device, along with the active game and completed-game
archive. Kept unfinished games can also be explicitly submitted to the protected API;
the dashboard includes their scoring and throw data by default, excludes them
from wins/losses, and provides a filter to hide them. The static development server does not provide the protected login or
submission API. Run `php darts-analytics/server/tests/validation.php` with PHP
8.1+ to exercise the server-side validation cases; database submission tests
require an authorized, dedicated database and are not run against the site's
WordPress database.
