# Changelog

## 0.4.0 — 2026-12-17

- Keep the previous reported AC mode and power limits during an HA action sequence (at most 15 seconds).
- After HTTP 200, report the accepted, clamped settings until feedback matches or the original 15-second feedback deadline expires. Repeated unconfirmed writes cannot extend that deadline; physical readings remain visible after expiry until confirmation.
- Return to physical settings immediately after an HA action failure. Missing required entities still return errors.
- Keep SOC and measured power live throughout; do not infer `is_error` from `faultLevel`.
- Retain the HA Action payload fix and the separate string/numeric variables for pack telemetry.
- Document the outstanding physical smartMode/flash question for local MQTT. No claim of firmware flash protection is made.


## Flow 0.3.1 — 2026-12-12

- Fix editor arithmetic type diagnostics in expansion-pack telemetry by separating text and numeric variables.
- Bridge add-on is unchanged at 0.3.0.

## 0.3.0 — 2026-12-09

Initial English GitHub publication layout:

- Home Assistant add-on repository metadata and an add-repository badge.
- English bridge name, option descriptions, runtime text and add-on documentation.
- English Node-RED labels, configuration examples and API errors.
- Separate add-on and flow READMEs, changelogs and publishing instructions for new installations.
- English add-on slug for new installations; tested options, routes, port and control semantics retained.
- Source-built add-on installation; no unpublished registry image required.
- Automated behaviour tests, generated-export checks, repository validation and per-architecture container build checks.
- MIT license for this project.

The corrected 0.2.1 flow is the functional baseline. No new control algorithm, entity layer or HA package is introduced.

See the [bridge changelog](hyper2000_zensdk_bridge/CHANGELOG.md) and [flow changelog](nodered/CHANGELOG.md) for component history.
