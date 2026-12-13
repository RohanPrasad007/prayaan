# Fleet test fixture reset

The fleet application no longer exposes a data reset button or local data
mode to users. There are no seeded Fleet repositories or `resetAllApplicationData()` helper in the current source. Isolated Vitest cases arrange their own mocks and storage state; use each test's setup and teardown. Clearing browser storage does not reset connected API/database records.

For connected data, use authorized API workflows and the
[database operations guidance](../../database/README.md). The
[local development guide](local-development.md) explains API setup.
