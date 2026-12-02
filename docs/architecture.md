# Initial Architecture

## Goals

- Keep the public analytics pages separate from game entry and record
  management.
- Record one categorical observation per dart so historical results remain
  useful for analysis.
- Keep the application deployable on the existing website if its hosting
  supports the required PHP and relational-database features.
- Avoid individual accounts, unnecessary infrastructure, and storing live
  records or secrets in source control.

## Website boundaries

The current portfolio website uses a PHP front controller for clean routes.
The target public dashboard path is `/analytics/darts`. The game recorder is
planned for `/analytics/darts/input`; it must require a shared password but
not individual user accounts. Players have a display name and unique username
for selecting and identifying records; the username is not a credential.

The dashboard is read-only. It includes submitted, corrected, and unfinished 01,
121, and Cricket games ended on or after the private `public_dashboard_from_utc` cutoff;
voided games are excluded. There is no per-player consent filter. It supports
player, format, context, unfinished-game, and time filters; two-player comparisons;
game, weekly, monthly, and yearly performance trends; and a target-zone frequency heat map from
recorded segment/ring categories. Public game histories include display names,
usernames, venues, winners, round scores, and recorded darts, but not internal
database IDs or precise impact positions. The heat map does not claim intended
aim or physical landing coordinates. Detailed record correction remains a
separate, owner-protected function.

The 121 recorder maintains an independent nine-dart checkout ladder per player,
replaying actual rounds to calculate targets and locked floors. It records
practice sessions without winners. The optional single-bull 01 rule changes
credited points to 50 for either bull, not the recorded physical ring or
board-face raw points. Previously recorded single-bull games retain 25 for
either bull; their stored rule is used for corrections and retries.
The recorder uses a compact one-tap board-location grid for every game, with
grouped numbers and explicit inner/outer single choices. The active view shows
the current score and darts; rounds are confirmed after three darts, a bust, or
a checkout. The most recent confirmed round can be reopened for corrections;
discarding darts already entered in the next round requires confirmation.
A finished game opens its recap for review and submission.
Cricket hits on 1–14 retain their physical location
while earning no marks or points. A canceled game may be discarded or retained
locally as unfinished and explicitly submitted. A retained partial final round
contains only actual darts. The server validates that no unfinished game has a
winner. Unfinished games contribute scoring and throw data by default but never
win/loss or darts-per-finished-game statistics; a global filter excludes them.

For 01 and Cricket, the recorder can assign players to two or more teams.
Teams take turns in order, rotating their own members independently even when
team sizes differ. 01 teammates share remaining score and double-in state;
Cricket teammates share marks and points. Replay, correction and latest-round
undo use the same team rules. Throws and round statistics remain attributed to
the player who threw them; all members of the winning team receive a win.
Team submissions are withheld unless the protected directory confirms that
the installed validator and submission code support the team payload.

The shared recorder password is an access gate, not proof of who submitted a
game. The server must protect both the recorder and its submission endpoint.
The password must not be embedded in client-side code or committed to Git.
The protected directory endpoint lists all active players and shared locations,
independently of the public dashboard cutoff. It requires the recorder session;
writes additionally require the same origin and CSRF checks as game submission.
Existing local player and location lists are retained and can be imported one
entry at a time, so deleted test entries are not silently recreated.

## Data boundaries

- **Repository:** source code, schema, migrations, tests, and documentation.
- **Production database:** submitted players, games, turns, and throw records.
- **Public dashboard:** read-only aggregates and game histories after the
  configured publication cutoff.
- **Private management:** detailed records and correction controls.

The initial relational schema is in `database/schema.sql`, with field
definitions in `docs/data-dictionary.md`. It targets MySQL 8+ or MariaDB
10.2.7+. The hosting Server Information page reports MariaDB 11.4.13, which
meets that version baseline. Do not put database dumps, player records, or
credentials in the repository.

## Throw-entry direction

Do not capture board coordinates. Each throw should retain its actual target
and result as categorical data:

- Numbered target and single/double/triple result
- Inner single versus outer single
- Outer bull and inner bull
- Miss or bounce-out
- Game, turn, player, and dart order

The 01 recorder will calculate points from the recorded result. Cricket will
calculate marks and scoring from the recorded target and result. If intended
targets are not captured, intended-target accuracy must not be reported as
observed fact. Without coordinates, spatial heatmaps and miss-direction
analysis are out of scope.

## Hosting findings and checks

Read-only cPanel inspection found:

- The domain uses account-default PHP 8.2. The account-level PHP Selector shows
  `pdo` and `pdo_mysql` enabled. The user has since confirmed that the live
  recorder accepts the shared password, verifying the protected login route.
- The PHP Selector's account Options page shows a blank `open_basedir` value,
  so no account-level path restriction is shown there. Live login confirms
  access to the recorder source and private config; throttle-file write access
  has not been independently verified.
- Server Information reports MariaDB 11.4.13, newer than the schema minimum.
- The user reports creating a dedicated darts database and user, granting
  permissions, importing the schema, and successfully submitting live test
  games. The public dashboard still requires a read-only query test after
  deployment.
- Namecheap lists a newer PositiveSSL certificate for the domain as installed,
  valid through March 17, 2027. Live TLS validation succeeds for both the apex
  and `www` hostnames; the served Sectigo certificate expires March 18, 2027
  (local time). HTTP requests to both hostnames redirect to HTTPS. The
  certificate/order expiry dates differ by a day, and auto-renewal was not
  confirmed.
- cPanel's SSL/TLS Status and Manage SSL Hosts pages still list an older
  certificate for `public_html`, expired October 2/3, 2026 (the two pages show
  different dates), and say it will not renew via AutoSSL. The DNS A records
  for the apex and `www` resolve to an address different from the cPanel
  account's shared IP. This initially raised a routing question, but the user
  has since reached and signed into the recorder at the public HTTPS route,
  confirming that route currently reaches the protected PHP application. The
  cPanel certificate display still differs from the certificate served by the
  public site; do not change SSL or DNS settings solely to resolve that
  discrepancy. cPanel also reports its installed certificate does not cover
  service subdomains such as `mail` and `webmail`; confirm those separately if
  they are in use.

The site has a PHP front controller and clean-route rewrite rules. `index.php`
now routes `/analytics/darts/input` and
`/analytics/darts/api/games` to the server code outside the web root. The
recorder uses a secure, HTTP-only, SameSite session cookie, a shared-password
hash, same-origin and CSRF checks, and no-store security headers. The API
recalculates scoring and winner eligibility and writes each game in one
transaction. A unique submission id plus a server-computed payload hash makes
retries safe and rejects a reused id with changed data.

Runtime PHP source remains outside `public_html`. Only `styles.css` and
`app.js` are served as public recorder assets; the recorder HTML and PHP config
are loaded from outside the document root. Keep database credentials and the
password hash in the private `darts-analytics-config.php` file outside
`public_html` and Git, with file permissions restricted to the hosting
account. The same private directory must be writable by PHP for the hashed-IP
login-throttling state file. The database must be dedicated to this project;
never use or modify the WordPress database or `wp-config.php`.

The live protected login and test-game submissions have been confirmed by the
user. These test records remain in the database; the public dashboard excludes
them by requiring a private UTC cutoff set after the final test game. With the
cutoff unset, the API publishes no statistics. There is no per-player consent
gate; all eligible non-voided games after the cutoff are public. Preserve the
user's browser storage and in-progress game. Local PHP validation tests have
passed, but the local PHP CLI has no PDO database driver, so the dashboard
query cannot be tested against a database here. Do not change cPanel settings
or modify `wp-config.php`. Cron is not required for the initial recorder.

## Milestones

1. **Repository and architecture** — this document and the repository
   foundation.
2. **Database and throw contract** — draft the relational schema, scoring
   observations, correction history, and validation rules; verify it against
   the production hosting database before deployment.
3. **Throw-entry interface** — the responsive 01 and Cricket prototype in
   `web/` includes scoring, an explicit start/finish flow, and a current-page
   archive of completed games. Validate the interaction before persistence.
4. **Game review and local persistence** — support review/correction and
   preserve unfinished games and completed-game records across reloads. The
   prototype stores a versioned active-game snapshot and archive in browser
   storage; corrections replay throws and recalculate scores before saving.
5. **Submission and deployment** — protected submission, server-side scoring
   validation, transactional persistence, retry idempotency, and local route
   integration are implemented. The user reports that live test submissions
   succeeded; production API behavior is verified by that report.
6. **Analytics** — the read-only dashboard, public game histories, and cutoff
   filter are implemented locally. Configure the private UTC start date;
   deploy and verify the live read-only query only when authorized.

Complete and validate each milestone before moving to the next.
