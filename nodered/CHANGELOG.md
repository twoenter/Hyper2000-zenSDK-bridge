# Node-RED flow changelog

## 0.4.0 — 2026-12-17

- Keep the previous reported AC mode and power limits during an HA action sequence (at most 15 seconds).
- After HTTP 200, report the accepted, clamped settings until feedback matches or the original 15-second feedback deadline expires. Repeated unconfirmed writes cannot extend that deadline; physical readings remain visible after expiry until confirmation.
- Return to physical settings immediately after an HA action failure. Missing required entities still return errors.
- Keep SOC and measured power live throughout; do not infer `is_error` from `faultLevel`.
- Retain the HA Action payload fix and the separate string/numeric variables for pack telemetry.
- Document the outstanding physical smartMode/flash question for local MQTT. No claim of firmware flash protection is made.


## 0.3.1 — 2026-12-12

- Separate raw pack-state strings from numeric telemetry before arithmetic.
- Resolve editor arithmetic type diagnostics on temperature and voltage conversions without disabling type checking.
- Preserve the existing numeric API output, state mappings and conversion rules.
- Bridge add-on remains version 0.3.0.

## 0.3.0 — 2026-12-09

- Translate node names, configuration comments, placeholders and API error messages into English.
- Add a dedicated GitHub README covering installation, source entities, expansion packs, OmniBattery and troubleshooting.
- Retain the existing node IDs, entity keys, protocol property names, HA action payload handling and control sequence.
- Reject both the new English example serial and the old Dutch example serial until a real device serial is configured.
- Include the corrected Action-node configuration from 0.2.1.

A maintainer reported approximately 24 hours of trouble-free use of the working setup before this publication release. The translation release itself still needs an installation/update smoke test.

## 0.2.1 — 2026-12-08

- Fix `action is not allowed to be empty` by passing validated action, target and data through `msg.payload`.
- Use a valid static Action-node fallback with input overrides enabled.
- Add regression checks for zero-valued number writes, select calls and client payload injection.

## 0.2.0 — 2026-12-08

- Initial direct-entity proxy with SolarFlow-compatible identity and 1200 W ceilings.
- Support partial SOC writes, physical AC mode and power limits, optional expansion-pack telemetry, virtual smartMode and output ceiling.
- Require no HA package or helper entities.
