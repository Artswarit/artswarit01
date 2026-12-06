# Design refinement
- [x] Align platform typography, surfaces, and motion with the Apple-style system without changing brand colors or behavior.
- [x] Refine the shared header and homepage sections; do not roll back the project.
- [x] Verify homepage and public platform screens.
- [x] Match the supplied original purple-blue gradient slideshow reference, without visible photos; preserve Apple styling elsewhere.
- [ ] Confirm intended review and internal task-setting access before changing security permissions.- [x] Reliability pass: premium check, analytics access, signature compare, checkbox size, card labels
- [ ] Reliability pass remaining batches (webhook dedupe, paid media, server-owned mutations) — need production check

# Selected monitoring findings
- [x] Verify profile/settings permissions and prepare a safe approval plan if repair requires database changes.
- [x] Verify existing private attachment bucket and signed display paths (report stale; signed-in flow unavailable).
- [x] Verify the restored gradient homepage slideshow (report stale).
- [x] Repair follower discovery without widening access to private user details (unit test and live safe-view query passed; real signed-in list unavailable).
- [x] Guard signed-out service requests before opening a brief or submitting data; run regression tests.
- [ ] Implement the coordinated profile/settings compatibility repair — awaiting approval of the plan and authorized staging/session verification.
