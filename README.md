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

- 01 games, beginning with 501
- Cricket
- Individual dart outcomes recorded by target and result, with inner and outer
  singles distinguished
- No SVG board or throw coordinates
- Review and correction before a game is submitted

## Project status

Milestone 1 (repository and architecture) is complete. Milestone 2's schema
and data contract are drafted but not checked against the hosting database or
imported. The Milestone 3 throw-entry prototype is available, but does not
save data, apply game scoring, or enforce the shared password. Do not deploy it
publicly yet. See the [architecture notes](docs/architecture.md) and
[data dictionary](docs/data-dictionary.md).

## Data and secrets

Git stores application source, documentation, and database schema only. Live
game records belong in the production relational database and must not be
committed. Passwords and database credentials must be stored outside the
repository and supplied through the hosting environment.

## Development

Run the current static throw-entry prototype from the repository root:

```powershell
python -m http.server 8000 --directory web
```

Then open `http://localhost:8000`. The prototype is in-memory only; refreshing
the page loses its entries. Local persistence, game scoring, protected
submission, and the production database are later milestones.
