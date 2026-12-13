# Document decision feedback verification — 11 December 2026

Implementation: [architecture and contract](../architecture/document-decision-feedback.md). Trello: [Lakshay implementation](https://trello.com/c/9t8EYKyR). Implementation completion and independent QA remain separate; the implementation card stays In Progress until Lakshay requests closure. [Rohan's independent QA](https://trello.com/c/f4CkOSfJ) is in Review and assigned to him.

## Automated evidence

- Canonical migration 178 applied successfully, without modifying existing documents, decisions, approval state or migration history.
- `apps/api/src/document-review-state-db.test.ts`: synthetic vehicle/documents/reviews are created inside one owner transaction and rolled back. Passing documents with parent PENDING do not imply approval; all current passes plus parent VERIFIED become ready; rejection, forgery, expiry and a pending replacement revoke currency/readiness. Old submissions become historical. Separate restricted-runtime reads of existing data allow an entitled owner and deny unrelated accounts/unknown actors. The owner transaction tests projection logic; it does not simulate a genuine staff sign-in or claim runtime write acceptance.
- Fleet `documentDecisionFlow.test.tsx`: actual decision/reason and pending entity UI, latest replacement over historical pass, forgery versus expiry, focus refresh preserving upload draft, retired session result suppression and bounded/coalesced polling. Full Fleet regression: 492 tests across 74 files.
- API unit regression: 386 tests across 70 files, including five HTTP projection/privacy/Storage-failure regressions. This suite is separate from connected database checks.
- All 47 Admin production Chromium checks passed. Document-review coverage includes success wording, current-state/historical restrictions and signed-preview renewal preserving drafts, alongside existing lost-response replay, actor denial, private preview, self-review and independent forgery guards. These browser tests use controlled API/Storage responses, not real staff cookies or issuer verification.

- Nine Fleet production Chromium identity journeys passed, including the new decision/rejection/replacement journey with draft preservation and business-scoped requests. Matching Fleet/Vendor production builds were exercised by the runner.
- API build, relevant typechecks/lints, generated contract and all 276 documentation files pass their checks. Migration status is current through 178; prior reviewed external-source exception remains unchanged.

## Rohan acceptance

1. Use two authorized accounts and two businesses. Have an independent Admin review controlled evidence; confirm only the owner/entitled Fleet can see the decision and reason. Confirm the other account receives denial and no prior private state after account switch.
2. A passing PUC while another required document/vehicle approval is pending must say Manually reviewed and separately show entity requirements. Complete current independent reviews and final entity approval; re-read current state.
3. Reject a controlled document with a clear owner-facing reason. Confirm the reason, replacement action and separate vehicle state without signing out. Suspected forgery must remain distinctly labelled and require another Admin to resolve it.
4. Upload a replacement. Confirm its pending/incomplete state does not inherit the old pass or rejection; old history remains labelled historical. Verify expired review/document validity cannot count as current.
5. While editing an upload draft, switch tab/app/DevTools repeatedly. The status may refresh, but draft fields/file selection must survive and full application initialization must not restart. Check bounded polling and manual retry after exhaustion.
6. Let a signed preview expire or interrupt Storage. The decision stays recorded, preview recovery is explicit, renewal preserves unsent text, and approval stays disabled until evidence loads and is reconfirmed. Never copy a signed URL into evidence.
7. Test network denial/recovery and a late response after switching actor/page. No previous private record may reappear.

Hosted verification is deferred to **13 December 2026**, consistent with the current Vercel account gate. No real document is to be rejected/approved merely to populate a screenshot. Driver native/Fleet Driver per-document UI remains a separately documented follow-up; vehicle-only browser evidence does not close it.
