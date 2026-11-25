# Darts Analytics

A browser-based darts recording and analytics project for a small group of
players. The site will provide a public, read-only analytics dashboard and a
password-protected game recorder, without individual player accounts.

## Planned website paths

- `/analytics/darts` — public dashboard, limited to information approved for
  public display.
- `/analytics/darts/input` — game recorder protected by a shared password.
- A private record-management page will be defined before implementation.

Players will enter a display name and unique username when added to a game.
The username is a player identifier, not an account credential; there are no
individual passwords or verified user accounts. The shared recorder password
controls access to the tool but does not verify player identity.

## Initial game-entry scope

- 01 games starting at 301, 501, or 701, with checkout and bust scoring
- Cricket
- Cricket quick entry for targets 15–20, bull, miss, and bounce-out
- Round totals, Cricket marks/points, and a per-game venue
- Explicit Start game / Finish game flow, with completed games grouped in a
  session archive
- Saved player and location selection in the current browser
- No SVG board or throw coordinates
- Review and correction before a game is submitted

## Project status

The Milestone 3 recorder prototype and Milestone 4 local review/persistence are
complete. The recorder applies 01 and Cricket scoring, supports review and
correction of completed games, and saves the active game and finished-game
archive in this browser across reloads. Player and location lists are also
browser-local. Milestone 5's protected recorder route, server-side game
validation, and transactional/idempotent submission are implemented in source.
The host reports PHP 8.2, MariaDB 11.4.13, and enabled PDO/MySQL extensions,
which meet the schema's baseline requirements. Deployment remains blocked:
both public web hostnames pass TLS validation and redirect HTTP to HTTPS, but
cPanel still lists an older expired certificate and the DNS address differs
from the cPanel account's shared IP. Confirm which host serves the live site
before uploading. A dedicated database and its permissions have not been
confirmed. The PHP Selector shows a blank `open_basedir` setting, but PHP file
access and throttle-file write permissions have not been runtime-tested. PHP
is not installed locally, so the PHP validation tests have not run. No darts
project files or data have been uploaded; back up the live front-end files
before replacing them. See the [upload instructions](../UPLOAD-INSTRUCTIONS.md),
[architecture notes](docs/architecture.md), and
[data dictionary](docs/data-dictionary.md).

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
archive. The static development server does not provide the protected login or
submission API. Run `php darts-analytics/server/tests/validation.php` with PHP
8.1+ to exercise the server-side validation cases; database submission tests
require an authorized, dedicated database and are not run against the site's
WordPress database.
