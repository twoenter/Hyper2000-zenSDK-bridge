# Release 0.4.0

## 0.4.0 — 2026-12-17

- Keep the previous reported AC mode and power limits during an HA action sequence (at most 15 seconds).
- After HTTP 200, report the accepted, clamped settings until feedback matches or the original 15-second feedback deadline expires. Repeated unconfirmed writes cannot extend that deadline; physical readings remain visible after expiry until confirmation.
- Return to physical settings immediately after an HA action failure. Missing required entities still return errors.
- Keep SOC and measured power live throughout; do not infer `is_error` from `faultLevel`.
- Retain the HA Action payload fix and the separate string/numeric variables for pack telemetry.
- Document the outstanding physical smartMode/flash question for local MQTT. No claim of firmware flash protection is made.

## Updating an existing Node-RED installation

1. Pause Zephyr/OmniBattery control and disable any automation that forces Zephyr back to active. Export a backup of the current flow and copy its complete Configuration node: serial, entity mappings, pack list and power ceilings. Preserve any deliberately customized product identity separately; this release defaults to `solarFlow2400AC` for compatibility.
2. Replace the old bridge flow with `nodered/hyper2000-zensdk-flow.json`. Remove/disable the old HTTP input nodes before deploying; there must be only one GET and one POST handler for these paths. Do not retain old function nodes or import a second active copy.
3. Restore your configuration in the new Configuration node and select the correct HA server in the Action node. Keep global HA state context enabled. Ensure there is no request in flight. To remove an old/stuck runtime state, stop the old flow and clear only `hyper2000_busy`, `hyper2000_held`, and `hyper2000_commanded` in that flow's context, or restart Node-RED with the new flow. If using persistent context, explicitly clear those keys; a restart alone may retain them.
4. Deploy and check GET `/properties/report`. Reuse the existing host, port and forwarding add-on options. Importing the flow is required: updating the forwarding add-on alone cannot apply the reporting fix.
5. Test low-power discharge, stop, charge and stop. Check raw HA entities alongside the report. Repeat with Zephyr and confirm there is no false foreign-control/shadow transition during a normal direction change.
6. If shadow mode returns, save a diagnosis immediately, especially `foreign_report`, the three HA setting entities, integration version and Hyper firmware. A mismatch persisting past 15 seconds must become visible rather than being hidden.

## Publishing

Upload the contents of this folder to the repository root, including `.github`, `repository.yaml`, the add-on folder and the Node-RED folder. Review GitHub Actions, perform the HA smoke test above, then tag `v0.4.0`. The archive contains generic examples: never replace these with a private flow export.

## Validation and known limits

See VALIDATION.md for executed checks. Hardware, installed Node-RED execution, Zephyr acceptance and fresh Supervisor installation still require testing. The reporting fix is covered with delayed-feedback simulation; it is not a promise that every shadow transition disappears. MQTT flash persistence remains unresolved.

## Patch review

The [issue #1](https://github.com/twoenter/Hyper2000-zenSDK-bridge/issues/1) attachment correctly separates in-flight settings from accepted settings and clears the overlay on errors. This release adapts it rather than applying it blindly: the original patch renewed the 15-second timer on every power write, allowing indefinite substitution under frequent requests. The release preserves the first deadline across an unconfirmed episode, keeps physical values visible after expiry, scopes state to entity mappings and retains the later pack telemetry type fix. In-flight holding is also bounded at 15 seconds.
