# Run fleet owner locally

Run commands from the repository root with the root npm lockfile. See
[setup](../../getting-started/setup.md) for supported Node/npm versions and
[environment](../../getting-started/environment.md) for variable names.

```sh
npm ci
npm run dev:fleet
```

`dev:fleet` alone defaults to Next's port 3000. When Vendor is also running,
use `npm run dev --workspace=@vt/fleet-owner -- --port 3001` and open
`http://localhost:3001`; synchronize the API origin allowlist and proxy settings. The
application is under `apps/fleet-owner`; `src/app` is the route tree.

## Connect to the VT API

Configure the VT API
origin as shown in the [environment guide](../../getting-started/environment.md),
and run the API with its server-only credentials. The API and database must be
available. Connected request failures should be investigated. The
[API guide](api-integration.md) describes sessions,
tenant selection, and resource calls.

## Verify a change

```sh
npm run typecheck --workspace=@vt/fleet-owner
npm run lint --workspace=@vt/fleet-owner
npm run test --workspace=@vt/fleet-owner
npm run build:fleet
```

The Vitest suite includes component and API boundary tests. It does
not establish a complete signed-in connected browser journey. Run
`npm run test:e2e:web` for sign-in guard, visual, and accessibility checks, then
follow the [release checklist](../../team/release-checklist.md) for current
connected-target evidence. The [status page](../../status.md) records what
has actually passed.
