# Changelog

## 0.4.0 — 2026-12-17

- Align the add-on version with the accompanying 0.4.0 flow release.
- HTTP forwarding, options and port mapping are unchanged. Updating the add-on does not update an imported Node-RED flow.

## 0.3.0 — 2026-12-09

- Translate the display name, configuration descriptions, runtime log and setup error into English.
- Add English configuration-field and network-port translations.
- Add an expanded add-on information page, complete Documentation tab and troubleshooting instructions.
- Add the repository homepage and Open Web UI link to the report endpoint.
- Prepare installation from the twoenter GitHub add-on repository, using an on-device Docker build.
- Use the English add-on slug `hyper2000_zensdk_bridge` for new installations.
- Keep the tested options, route mapping, default port and forwarding logic.
- Mark the initial public release experimental; one deployment has reported approximately 24 hours of successful operation.

## 0.2.0 — 2026-12-08

- Initial local bridge for the Node-RED Home Assistant add-on.
- Forward the two zenSDK routes to Node-RED's `/endpoint` base path.
- Support optional upstream HTTP Basic authentication and JSON error forwarding.
