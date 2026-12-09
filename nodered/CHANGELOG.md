# Node-RED flow changelog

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
