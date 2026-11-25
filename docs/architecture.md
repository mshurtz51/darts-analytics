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
10.2.7+ pending confirmation of the hosting version. Do not put database
dumps, player records, or credentials in the repository.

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

The existing website has a PHP front controller and a clean-route rewrite
configuration. Its CTA dashboard is a separate project and currently uses
public static data snapshots. This confirms the site already serves PHP and
static assets, but it does not establish which PHP version or database
capabilities are available to this project.

Before database integration or deployment, verify in the hosting control
panel:

- PHP version and required extensions
- MySQL or MariaDB availability, version, and database-user permissions
- HTTPS availability
- Whether a physical `/analytics/darts/` directory can be served without
  conflicting with existing routes or cache rules
- Whether cron jobs are available (not required for the initial recorder)
- Backup and restore options for the new database

The current website's upload notes describe manual deployment. Keep darts
application source in this repository, outside the public web root, and deploy
only the required runtime files to the website after the route and hosting
checks are complete.

## Milestones

1. **Repository and architecture** — this document and the repository
   foundation.
2. **Database and throw contract** — draft the relational schema, scoring
   observations, correction history, and validation rules; verify it against
   the production hosting database before deployment.
3. **Throw-entry interface** — the responsive 01 and Cricket entry prototype
   is in `web/`; validate its interaction before adding game state or
   persistence.
4. **Game logic and review** — calculate game state, persist unfinished games
   locally, and support review and correction.
5. **Submission and deployment** — add server-side validation, protected
   transactional submission, and hosting integration.
6. **Analytics** — build read-only summaries from collected, consent-approved
   data.

Complete and validate each milestone before moving to the next.
