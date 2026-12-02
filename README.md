# Darts Analytics

A darts recorder and stats dashboard for me and my friends. You score games
on your phone or laptop, and the results show up on a public dashboard with
averages, win rates, leaderboards, and heatmaps. It's live at
[madisynshurtz.com/analytics/darts](https://madisynshurtz.com/analytics/darts).

## How it's set up

- `/analytics/darts` is the public, read-only dashboard.
- `/analytics/darts/input` is the recorder. It sits behind one shared
  password, so there are no individual accounts.

Players have a display name and a unique username. The username only
identifies a player in the stats. It isn't a login, and the shared password
doesn't prove who anyone is.

## What the recorder does

- **01 games** (301, 501, 701) with double-in/double-out options and bust
  rules. There's an optional single-bull mode where both bulls score 50.
- **121 practice.** Check out the target in three rounds or fewer. A made
  checkout moves the target up one, a miss drops it back one, and a
  first-round checkout locks that target as the new minimum.
- **Cricket**, with marks and points tracked for you. Hits on 1–14 count as
  misses but still keep their spot on the board for the heatmap.
- **Teams** in 01 and Cricket. Teams take turns and rotate their own players.
  Teammates share the score and marks, but everyone's darts still count
  toward their own stats.
- **One-tap entry.** Tap the number and ring for each dart. After three darts,
  a bust, or a checkout, confirm the round. You can undo the current darts or
  reopen the latest confirmed round to fix it.
- **Shared player and venue lists**, so everyone shows up in the dropdowns on
  any device.
- **Start/Finish Game flow.** Finished games are saved in your browser until
  you review and submit them. Cancelling lets you toss a game or keep it as
  unfinished.

## What the dashboard shows

- Player snapshots, with the option to compare two players
- Trends by game, week, month, or year
- Separate X01 and Cricket leaderboards
- Checkout conversion for 01
- A throw heatmap built from the recorded number and ring for every dart
- Full game histories with round scores and every dart

The dashboard hides voided games and anything from before the private
`public_dashboard_from_utc` date. Unfinished games count toward scoring and
throw stats, but never as wins or losses, and there's a filter to hide them.
Database IDs and exact impact spots are never exposed. The heatmap shows where
darts were recorded, not where someone was aiming.

## Status

Everything above is live, including team mode and the shared directories.
Deploying it means running a couple of database migrations and uploading the
files. The steps are in the [upload instructions](../UPLOAD-INSTRUCTIONS.md).

More detail:
[architecture](docs/architecture.md),
[data dictionary](docs/data-dictionary.md),
[analytics methodology](docs/analytics-methodology.md).

## Secrets

Game data lives in the production database and never goes in Git. The same
goes for passwords and database credentials. Keep them in a PHP config file
outside `public_html` and outside the repo. `server/config.example.php` shows
the format.

## Running it locally

To try the recorder's entry screen from the repo root:

```powershell
python -m http.server 8000 --directory web
```

Then open `http://localhost:8000`. That static server has no login or
submission API, so games stay in your browser's storage. To run the
server-side validation tests, use PHP 8.1 or newer:

```powershell
php server/tests/validation.php
```

The database submission tests need a dedicated test database. Never point
them at the WordPress one.
