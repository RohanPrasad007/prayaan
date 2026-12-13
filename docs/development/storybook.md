# Shared component review

The source for shared shadcn components is `packages/ui`. Storybook runs from
that workspace and previews the same components under the fleet-owner and
vendor stylesheets. It is a review tool, not a second application or a place
for project documentation.

From the repository root:

```sh
npm run storybook
npm run storybook:build
```

Open the local URL printed by Storybook. Use the **VT app** toolbar to switch
between Fleet owner and Vendor. The `Shared/Button` stories include primary,
secondary, keyboard focus, and a 320 px mobile-width layout. `Shared/Loading`
shows the spinner and skeleton used by the apps. Review both themes before
adopting a shared component in an app screen, then verify the real app at
desktop and mobile widths. The static build is written to ignored
`packages/ui/storybook-static/` and is not deployed.

The preview imports both app stylesheets as compiled CSS strings and inserts
only the selected one into the story iframe. Brand tokens remain in each app's
own CSS; the shared package does not copy them.

The first adoption removed fleet's duplicate loading SVG in favor of the
shared Spinner and vendor's local Skeleton implementation in favor of the
shared Skeleton. Vendor cart operation errors now use the shared Sonner
toaster; field errors and persistent operation state remain in their screens.
