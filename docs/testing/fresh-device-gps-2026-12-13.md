# Fresh Driver GPS capture — 13 December 2026

## Cause and change

Device inspection confirmed enabled location services and precise/coarse permission for the running Driver build. Android held an old Bhiwandi fix, its network provider had no position, and GPS was idle. The user's `adb -s emulator-5554 emu geo fix 72.874464 21.077878` returned OK while the Android location cache still showed Bhiwandi. The app's one-shot Balanced request mapped to Android balanced-power accuracy, which did not activate a usable fresh GPS fix in this reproduction.

Capture now starts a foreground high-accuracy watch. It accepts only valid coordinates/accuracy with a timestamp from this capture request, at most 15 seconds old and at most five seconds ahead. Previous cached fixes, including a recent fix preceding the request, cannot become the new position. A 20-second timeout gives no-fix guidance distinct from permission denied/services disabled. Success, provider failure, timeout and late native registration clean up the listener. No ongoing tracking loop or stale-cache fallback was added.

The device timestamp is preserved. Accuracy uses the reported value rounded conservatively upward, with no invented 10 m default; unknown accuracy is not accepted. The module's mocked indicator is retained when supplied. Permission, telemetry upload, offline durability and server freshness/accuracy rules are unchanged. No coordinates are hard-coded in runtime code. English/Hindi no-fix guidance is included.

## Validation

- Full Driver suite: **449 tests / 66 suites pass**. Typecheck and lint pass.
- Unit coverage: exact Surat coordinates, stale/recent cached Bhiwandi rejection, invalid accuracy and future timestamps, timeout, provider error, synchronous/late callback cleanup, genuine device timestamp and permission/services gating. Existing confirmed-upload and durable-offline tests pass.
- Native emulator: the updated app activated a high-accuracy GPS request, received the new Surat location and displayed **GPS uploaded to Fleet. Accuracy: ±5 m.** Android provider state showed the request stop afterward. Read-only server verification found latitude 21.077877, longitude 72.874463, accuracy 5 m, captured 2026-12-13T10:33:07.408Z. The tiny difference from injected coordinates is within reported device precision. A second native check sent the same geo command before tapping Upload and also succeeded, with a new server capture at 2026-12-13T10:36:00.982Z; Android stopped GPS after this request too. These were actual authorized test telemetry uploads; no receipt, quantity or approval was changed.

## Manual reproduction

1. Keep Driver foreground on an active trip and allow precise location.
2. Set the emulator's intended test position, with longitude first: `adb -s emulator-5554 emu geo fix 72.874464 21.077878`.
3. Tap Upload current GPS to Fleet. If the emulator emits only when GPS starts, send that same command while capture is waiting.
4. Confirm the new position/real timestamp is uploaded. A previous Bhiwandi point must not be relabelled as fresh.
5. With no new fix, wait for the bounded error, then retry. Permission denied and services disabled must retain their distinct guidance; an upload failure must not claim Fleet received the point.
