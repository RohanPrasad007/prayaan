# Pooling: account creation to final delivery

This manual acceptance procedure describes the current two-order pilot introduced
in PR #420, including later Admin review and scoped Fleet identity changes. It is not
a certificate for your current deployment. Use [status](../status.md) for dated
evidence and [the domain contract](../domain/pooled-freight.md) for implementation
limits. Record PASS, FAIL or NOT RUN at each checkpoint. Do not bypass business
gates or repair live data to make a demonstration pass.

## 1. Prepare the environment

Use one revision across API, Vendor, Fleet and the matching installed Driver
APK. Follow [setup](../getting-started/setup.md) and
[environment configuration](../getting-started/environment.md). An operator
checks the canonical `vt-staging` database in `tester` under
`akshaytester5280@gmail.com` (project `aqziacloliklfqxvtzjj`) and all current migration
status; the 11December rerun uses installed schema through `20261211017400`.
Applying reviewed migrations is separate from a build.
Routing credentials stay in the API's ignored environment file.

Run each command in a separate terminal at the repository root:

```sh
npm run dev:api
npm run dev:vendor
npm run dev --workspace=@vt/fleet-owner -- --port 3001
npm run dev:admin
```

For Android, with the matching development APK installed:

```sh
adb reverse tcp:4000 tcp:4000
npm run dev:driver
```

Vendor defaults to 3000; this Fleet command uses 3001; Admin uses 3003; API uses 4000. Reapply `adb reverse` after reconnecting the emulator. Android localhost
needs that reverse mapping; remote devices need a reachable API origin. Missing
native modules require a matching native rebuild, not a JavaScript reload.

Record Git SHA, origins, APK build, database target, routing mode and test time.
Keep order A/B, consignment A/B, request B, trip/assignment IDs, accepted freight
and route revisions in your evidence sheet. Exclude passwords, OTPs, keys and
real identity documents from repository evidence.

## 2. Create six distinct people

Use six inbox addresses you control. Aliases work only if they receive email.
If no inbox is available, mark real login and email sign-off NOT RUN; automated
actor fixtures do not certify them.

| Person label   | Role/business                             |
| -------------- | ----------------------------------------- |
| QA Seller A    | Vendor seller: QA Bhiwandi Foods          |
| QA Seller B    | Vendor seller: QA Surat Grains            |
| QA Buyer A     | Vendor buyer: QA Ahmedabad Stores         |
| QA Buyer B     | Vendor buyer: QA Vadodara Stores          |
| QA Fleet Owner | Fleet: QA Western Corridor Logistics      |
| QA Driver      | Driver registered/invited into that Fleet |

Create each through its app's sign-in/onboarding forms, receive its own email
code and check the displayed identity/business/capability. Use separate browser
profiles/isolated contexts; two private tabs can share a session. Record business
IDs. Separate app URLs alone do not prove every account-isolation case works.

Create/invite the Driver through the supported Fleet flow. Complete required
test identity-front and commercial-licence uploads; identity-back is optional
where labelled. An independently authorized member of VT's fixed Admin roster
reviews the synthetic documents and explicitly approves the entity in VT Admin.
Vehicle approval also requires its current RC/fitness/insurance/PUC review.
Verify server approval survives Driver app reload. Human review is not official
government verification; retired demo/self-approval cannot unlock the journey.
A missing review action is a blocker,
not permission to change a database status.

## 3. Confirm four gates

These are synthetic test points, not verified facilities or promises of truck
access. Confirm gates on the map and inspect the provider route.

| Role                   | Test gate                       |  Latitude | Longitude |
| ---------------------- | ------------------------------- | --------: | --------: |
| Seller A pickup        | QA Bhiwandi gate, Mumbai region | 19.281254 | 73.048291 |
| Seller B pickup        | QA Sachin gate, Surat           |   21.1645 |   72.8613 |
| Buyer B drop           | QA Vadodara gate                |   22.3039 |   73.1812 |
| Buyer A drop           | QA Ahmedabad gate               |   22.9569 |   72.6431 |
| Driver between pickups | Vapi simulation                 |   20.3893 |   72.9106 |

Use the listing-origin and checkout-destination pin pickers. Save a confirmed
selection with its real location ID/version. Typing a city alone is insufficient.
Changing address/business requires reconfirmation. Use validated test-address
fields for your gate; do not invent a postcode. Other legacy address surfaces
are not all migrated. Stop if this path cannot save a confirmed gate.

## 4. Prepare Fleet eligibility

Register a unique synthetic vehicle in Fleet → Vehicles with a compatible dry
closed body and an available capacity class. Set actual payload and usable
volume independently: use at least **5 tonnes and 10 m³** for this scenario.
The two illustrative loads together occupy 2.04 tonnes and 4 m³. Class names
alone do not establish capacity; optional package limits do not replace volume.
Complete registration/compliance review, Driver membership/approval/duty state
and required demo subscription. Label simulation honestly. Keep the truck
accepting more loads. Opt-out/expired documents must explain their blockers.

## 5. Seller A publishes Rice

Choose Rice under the current physical-goods category/subcategory/commodity
hierarchy; do not reuse a commodity from an unrelated category. Services are
excluded; custom products remain when deliberately selected.

| Field                  | Value                                                |
| ---------------------- | ---------------------------------------------------- |
| Title                  | QA Pool A Rice                                       |
| Unit                   | KG                                                   |
| Available quantity     | 2000                                                 |
| Minimum order quantity | 50                                                   |
| Asking price           | ₹10 per KG                                           |
| Description            | Synthetic dry rice cargo for pooled-route acceptance |
| Origin                 | Confirmed QA Bhiwandi gate                           |

Publish and reopen. Buyer A must see the same seller, unit, price and origin.
Do not buy from Seller A's own business.

## 6. Buyer A negotiates and books

Buyer A requests **1000 KG** and agrees the goods offer with Seller A. Both
accept the same version. At checkout confirm Ahmedabad destination and convert
once. As a separate recovery case, reload during conversion: the UI should
recover the existing order without duplicating it or trapping you at checkout.

At ₹10/KG, goods subtotal is ₹10,000 and a 20% goods advance is ₹2,000 before
separately displayed charges/taxes. Follow the server breakdown. Complete the
configured advance/confirmation flow: demo bookkeeping is simulation;
direct-bank records are attestations with their required confirmations, not
verified bank settlement. Use synthetic records, not real money. Record A's
order and consignment IDs.

## 7. Seller A saves packing/readiness; Buyer A accepts freight

Save versioned packing before staging. A consistent illustrative profile is:

| Declaration               | Value              |
| ------------------------- | ------------------ |
| Sale quantity per package | 50 KG              |
| Packages                  | 20                 |
| Outer dimensions          | 500 × 400 × 500 mm |
| Gross mass per package    | 51,000 g (51 KG)   |
| Planning totals           | 2 m³ and 1,020 KG  |

Convert units if the form requests metres/kilograms. These are physical planning
declarations, not an actual scale reading. Confirm compatibility and final
readiness/staging. Follow supported versioning if packing must change.

Buyer A opens **VT calculated freight**, calculates and accepts the server
price for the confirmed gates/cargo. Check road distance, cargo basis, amount,
expiry and ETA; record the accepted snapshot. The tariff uses this cargo's own
road distance and the larger weight/volume share. Fleet does not enter a bid.
See [tariff calculation](../domain/pooled-freight.md). Missing pins, routing,
required payment or readiness must give a specific reason.

## 8. Dispatch and load only A

Fleet opens A's request, chooses the eligible idle truck and approved Driver,
and completes initial dispatch. Confirm the booked stop order and explicitly
check truck road access/physical fit; its human note is optional. Effective dates
remain visible when schedule editing is collapsed. Choose trip window/deadlines long enough for
the actual journey and stops. Do not attach B before departure. Record the
original trip/assignment IDs.

Driver refreshes Shipments, checks the Mumbai-region → Ahmedabad route and
acknowledges assignment. Optional arrival/waiting does not authorize loading.
Seller A issues its pickup code when permitted. Driver verifies it for A,
completes inspection and records actual item quantity, cargo weight, packages
and required photos. Local photo previews are not uploaded evidence.

For matching synthetic measurements use Rice **1000 KG**, **20 packages** and
A's own actual cargo load, e.g. **1020 KG** if that includes the declared
packaging. Do not enter the whole truck reading. Optional gross/tare must
reconcile to net. Review saved values before confirming and starting A.

A genuine discrepancy needs review. Fleet's backend endpoint exists but the
assignment page has a review-control gap; do not assume the UI is complete.
Record that case blocked or separately exercise authorized backend review;
never silently approve it. Use accurate inputs for this happy path. Verify
server-confirmed `IN_PROGRESS` before continuing.

## 9. Simulate Vapi and upload GPS

Longitude comes first:

```sh
adb emu geo fix 72.9106 20.3893
```

With several emulators add the selected device via `adb -s`. Extended Controls
→ Location can play GPX/KML. In VT's active trip use **Update Driver GPS** and
confirm API upload. Google Maps showing Vapi does not prove VT received it.
An offline queued point is insufficient until uploaded. Matching needs a fix
captured within 10 minutes and accuracy within 200 m.

## 10. Book B while A travels

Seller B repeats listing creation for **QA Pool B Wheat**, selecting Wheat's
correct hierarchy, 2000 KG available, MOQ 50, ₹10/KG and confirmed Surat gate.
Buyer B books **1000 KG** to Vadodara and completes accepted-offer/advance steps.
Seller B saves the same illustrative packing (20 × 50 KG, 2 m³, 1020 KG gross)
and stages ready cargo. Buyer B accepts B's own VT-calculated freight.

Keep B unassigned. Record its order/cargo/request IDs. Refresh Driver GPS if
preparation took over ten minutes. A's accepted freight stays unchanged.

## 11. Fleet adds B to the travelling truck

Open B in Fleet → Transport Requests and choose A's **travelling truck**.
Use its pooled-pickup review. VT calculates route, capacity and ETAs; the owner
does not enter random extra kilometres, driving minutes or waiting limits.

Inspect the valid preview: truck/existing Driver, pickup/drop order, road
geometry/time, remaining overlapping weight/volume, B's freight, combined
freight and both ETAs. Check physical fit, compatibility and access, confirm
physical review and assign. If calculation fails, resolve its specific reason;
a disabled action is not a successful assignment.

Expected: B leaves open opportunities; one trip contains both consignments;
the original assignment remains; A pickup stays complete; B pickup is next.
Preview is not reservation. The first atomic claim wins. Do not bypass an
ordinary booking conflict by creating another trip for an occupied truck.

## 12. Pick up B

Driver refreshes **Current pooled stops**, selects B pickup and verifies Seller
B's own code. Complete B inspection, quantities and loading photos. Wheat =
1000 KG, packages = 20 and only B's actual cargo weight. A's code/load cannot
authorize B. Confirm saved server state, then **Complete pickup & continue**.
Do not create another trip/assignment. Follow the server-selected drop order.

## 13. First drop: quantities/photos, then buyer receipt code

Select the next drop's consignment. The corridor normally suggests Vadodara
before Ahmedabad, but follow the calculated route. Simulate the gate GPS and
upload it as needed. Record only this order's actual unloaded item quantity,
weight and packages. In a full matching demo these are 1000 KG of its item,
20 packages and 1020 KG own cargo measurement if that is actually unloaded.
Do not copy whole-truck readings.

Complete required inspection checks, upload unload/cargo photo and signed
proof, and submit/validate. Both files must be server **READY**; locally
recorded/pending upload is insufficient. Only now can this Buyer use **Get
Receipt Code**. Driver opens the matching receipt form. A sole eligible delivery
is selected automatically; with several, select the displayed order/gate.
Enter that Buyer's code and verify. Seller codes, another Buyer's code and
email sign-off codes are different credentials.

Expected: this receipt is verified and the next physical drop becomes actionable.
Reload: verified receipt must not ask for another code. After uncertain network
success, refresh server state before retrying. Receipt alone is not final order
completion.

## 14. Separate buyer sign-off and final delivery

The first Buyer uses **Refresh receipt status** as needed, then **Confirm
Delivery Receipt**, including account-level email action confirmation when
required. Only their order completes; the other cargo/trip remain active.
Without inbox access this gate is NOT RUN, not passed by receipt-code verification.

Repeat step 13 at the final buyer with its own quantities/photos/code, then
complete that Buyer's sign-off. Reload Vendor, Fleet and Driver: both orders/
consignments delivered, each with its own evidence/receipt; trip and original
assignment complete once. Reopen the first delivered order after the last drop:
it must remain delivered.

Inspect the authorized trip document packet where available. Draft, missing
and simulated documents keep those labels. This does not issue an official
LR, tax invoice or government e-way bill.

## 15. Recovery and negative cases

| Test                                | Expected result                                            |
| ----------------------------------- | ---------------------------------------------------------- |
| Reload approved Driver              | Server approval restores; no false pending-KYC upload gate |
| Wrong buyer/seller/business         | No cross-order code, evidence or price access              |
| Wrong/expired receipt code          | No advancement of another consignment                      |
| Code before quantities/READY photos | Evidence-readiness blocker; no code consumption            |
| Already verified receipt            | Persistent verification; no second code consumption        |
| Network drops after mutation        | Refresh reconciles; no duplicate order/claim/load          |
| Offline quantity/photo              | Pending until confirmed; receipt stays locked              |
| Stale GPS/missing road geometry     | Specific blocker; no claim                                 |
| Truck opts out/Fleet hides B        | Invalid stale preview cannot claim                         |
| Cargo/price/route changes           | Recalculate; accepted history preserved                    |
| Two owners race                     | One atomic winner                                          |
| Weight fits but volume does not     | Rejected independently                                     |
| Genuine item/package shortage       | Review even with zero scale variance                       |

For a **typing correction**, use a separate fresh unload before its proof is
submitted/receiver handover is prepared. Driver reviews old/new quantities,
enters a reason and submits the online audited correction. Verify revision,
assessment and retained history. Do not edit pickup or handed-over records.
A real shortage is not a typo; Fleet resolution is not Driver self-approval.
See [measurement contract](../api/driver-load-manifest-handoff.md).

Capture failed action, screen, request ID, HTTP code, actor business, cargo and
trip revision, excluding OTPs/credentials. Silent disabled actions or routing
to another cargo are defects; do not guess numbers to unlock them.

## 16. Score observed behavior

Rate each executed area out of ten: role isolation; booking/price clarity;
packing; initial dispatch; GPS/routes; claim race/retry; pickup; unload/receipt;
recovery/correction; final sign-off. Record evidence and concrete deductions.
NOT RUN is unverified, not ten. A blocking correctness/security defect fails
acceptance regardless of average score. Fix narrowly and repeat its affected
case plus neighboring regression. Hosted browser, inbox, native camera/storage
and optional push each require their own observed checks.
