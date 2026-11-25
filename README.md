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

Milestone 1 (repository and architecture) is complete. The Milestone 2 schema
and per-dart data contract are drafted but have not been checked against the
hosting database or imported. See the [architecture notes](docs/architecture.md)
and [data dictionary](docs/data-dictionary.md).

## Data and secrets

Git stores application source, documentation, and database schema only. Live
game records belong in the production relational database and must not be
committed. Passwords and database credentials must be stored outside the
repository and supplied through the hosting environment.

## Development

The application is not implemented yet. Local run and test instructions will
be added with the first runnable component.
