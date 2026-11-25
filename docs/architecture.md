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

The dashboard is read-only. Player names, profiles, and other identifiable
information should only be shown publicly with the players' consent. Detailed
record inspection and correction will be a separate, owner-protected function;
its route and access mechanism remain to be finalized.

The shared recorder password is an access gate, not proof of who submitted a
game. The server must protect both the recorder and its submission endpoint.
The password must not be embedded in client-side code or committed to Git.

## Data boundaries

- **Repository:** source code, schema, migrations, tests, and documentation.
- **Production database:** submitted players, games, turns, and throw records.
- **Public dashboard:** read-only, consent-appropriate summaries.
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
  `pdo` and `pdo_mysql` enabled.
- The PHP Selector's account Options page shows a blank `open_basedir` value,
  so no account-level path restriction is shown there. Actual PHP access to the
  app/config files and write access for the throttle file have not been tested.
- Server Information reports MariaDB 11.4.13, newer than the schema minimum.
- Manage My Databases shows only the existing WordPress database/user. No darts
  database exists, and database-creation rights and grants for a dedicated
  application user have not been confirmed.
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
  account's shared IP. This suggests the public site and this cPanel account
  may use different hosts or a proxy; the provider must confirm the actual
  routing before deployment. HTTPS works on the current public endpoint, but
  the certificate configured on this cPanel account remains unverified for the
  live domain. cPanel also reports its installed certificate does not cover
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

Deployment and database import remain blocked until the provider confirms that
this cPanel account serves the live domain (or explains its routing/proxy),
confirms a dedicated database and required user permissions, and PHP read/write
access is verified. Back up the current live front-end files before replacing
them, establish database backup/restore arrangements, run the PHP validation
tests, and obtain the user's explicit deployment authorization. PHP validation
tests have not run because PHP is not installed locally. Do not change cPanel
settings or upload these files before then. Cron is not required for the
initial recorder.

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
   integration are implemented. The host version baseline is compatible;
   deployment remains blocked by unconfirmed routing to the intended cPanel
   host, dedicated database permissions, PHP file access, and pending PHP
   validation tests.
6. **Analytics** — build read-only summaries from collected, consent-approved
   data.

Complete and validate each milestone before moving to the next.
