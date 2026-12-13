# Shared shadcn UI

The [shared Vendor advance dialog](../architecture/vendor-shared-advance.md) composes the existing Dialog, Button, Checkbox and Field primitives with a labeled native method select. Checkout and Order Details keep separate adapters; price/method consent, cancellation focus, exact amounts and mobile action wrapping are shared. [Controlled verification](../testing/vendor-shared-advance-2026-12-12.md) is distinct from independent QA.

The Vendor, Fleet and Admin Next.js apps use shadcn's monorepo configuration. Each has a
`components.json` file; their `ui` and `utils` aliases point to the
`@vt/ui` workspace. New shared primitives are generated into
`packages/ui/src/components` with the shadcn CLI from either app workspace.
The package exports source files directly; Next.js transpiles the package.

All three apps import the shared token bridge from `@vt/ui/globals.css`.
Each app still supplies its own brand values in its existing CSS. This allows
shared semantic components without replacing the vendor or fleet visual
identity. Existing application-specific components stay local while they are
migrated one at a time. The Expo driver app uses React Native components and
does not import this web UI package.

For a new shared component, run `npx shadcn@latest info` in an app workspace,
read the component documentation, then run `npx shadcn@latest add <name>`.
Inspect the generated files and run both web typechecks and builds. Do not
overwrite an existing local component without reviewing its behavior and
branding first.

## Vendor contact, freight and fulfilment adoption

The [selected Vendor migration](https://trello.com/c/QgzCIK5p) uses the existing shared `Button`, `Input` and `Alert` components directly in:

| Slice                                                               | Shared controls                                                                                                 | Preserved app behavior                                                                                                             |
| ------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| Business defaults, booking contact correction and checkout receiver | Button, Input, Alert, FieldGroup/Field/FieldLabel/FieldDescription/FieldError and receiver FieldSet/FieldLegend | Exact optimistic timestamp/version, explicit confirmation, owner/capability controls, contact provenance and old booking snapshots |
| Buyer order freight                                                 | Button and Alert, alongside existing shared Checkbox/Field                                                      | Current-price consent, server price IDs, stale-write prevention, fixed tariff and historical accepted prices                       |
| Seller/Buyer consignment fulfilment                                 | Button, Input and common write-feedback Alert                                                                   | Packing/staging, expiring pickup PIN, receipt, seller delivery and exact actor/business/order/cargo guards                         |

Contact name/phone errors set `aria-invalid` and link the actual error/help IDs through `aria-describedby`. React Hook Form retains registration/ref behavior under React 19; no shadow input state or new validation schema is introduced. Shared variants and existing Vendor semantic tokens supply styles; no component source, package version, lockfile or global theme is replaced. Other legacy Vendor controls remain for separately scoped migrations; importing the package does not mean the whole app has been converted.

The [verification record](../testing/vendor-shared-ui-2026-12-12.md) covers controlled Buyer/Seller journeys, failed reads/saves, current business switching, keyboard/pointer recovery and reviewed desktop/mobile baselines. Snapshot viewports are explicitly 1280×800 and 390×844; scroll the contact section into view so the fixed mobile navigation does not cover the actions. Refresh baselines only after inspecting an intended visual change. Independent [Rohan QA](https://trello.com/c/0dJ7CdZa) remains separate from mocked browser acceptance.

Component references: [Field](https://ui.shadcn.com/docs/components/radix/field), [Input](https://ui.shadcn.com/docs/components/radix/input). Generate new source only when it is absent; this migration reuses already-installed primitives.
