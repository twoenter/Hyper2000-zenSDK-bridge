# Hyper2000 zenSDK Bridge

Release **0.4.0** includes bounded command reporting for delayed Hyper feedback, the HA Action fix and the pack telemetry JavaScript fix. See [release notes and update checks](RELEASE-0.4.0.md).

Use a **Zendure Hyper2000** with **OmniBattery** or **ZEPHYR** through the existing [Zendure-HA integration](https://github.com/Zendure/Zendure-HA).

The Node-RED flow reads the real Hyper2000 entities and exposes a virtual SolarFlow 2400 AC API. The Home Assistant bridge add-on forwards that API from Node-RED's `/endpoint` path to the root paths expected by OmniBattery. Power remains limited to **1200 W per direction**, or a lower configured/device limit.

No Home Assistant package, extra battery integration or helper entities are required.

## Install

[![Add this add-on repository to Home Assistant](https://my.home-assistant.io/badges/supervisor_add_addon_repository.svg)](https://my.home-assistant.io/redirect/supervisor_add_addon_repository/?repository_url=https%3A%2F%2Fgithub.com%2Ftwoenter%2FHyper2000-zenSDK-bridge)

Repository URL:

```text
https://github.com/twoenter/Hyper2000-zenSDK-bridge
```

1. Configure your Hyper2000 in Zendure-HA and verify that its entities work.
2. Import and configure the [Node-RED flow](nodered/README.md).
3. Add this repository to the Home Assistant add-on/app store and install **Hyper2000 zenSDK Bridge**.
4. Configure the bridge's Node-RED base URL, then start it. See the [bridge instructions](hyper2000_zensdk_bridge/DOCS.md).
5. In OmniBattery, add a **Zendure SolarFlow** using your Home Assistant host IP and port **8089**. Enter the actual capacity of your expansion packs and choose power limits no higher than 1200 W.

The bridge is built on your Home Assistant device during installation. A prebuilt container registry image is not required for this release.

## Components

| Component | Purpose | Instructions |
| --- | --- | --- |
| [Node-RED flow](nodered/hyper2000-zensdk-flow.json) | Reads Hyper2000 telemetry and translates zenSDK writes into existing HA actions | [Node-RED README](nodered/README.md) |
| [Hyper2000 zenSDK Bridge](hyper2000_zensdk_bridge/) | Makes the two Node-RED endpoints accessible at `/properties/report` and `/properties/write` | [Add-on documentation](hyper2000_zensdk_bridge/DOCS.md) |

Use the bridge when running the standard Home Assistant Node-RED add-on. If your Node-RED installation already exposes the two routes at the HTTP root, you can connect OmniBattery directly to it.

## Compatibility and status

A maintainer reported approximately 24 hours of trouble-free operation with a Hyper2000, the Zendure-HA integration, the Home Assistant Node-RED add-on and **OmniBattery 1.6.1** and **ZEPHYR**. Other device firmware, integration versions and installations have not been comprehensively tested. The initial public add-on release is marked experimental.

The virtual device identifies as `solarFlow2400AC`; this does not increase the Hyper2000's hardware rating. Only the implemented report/write API is emulated. Physical flash persistence, device reboot behaviour, mDNS discovery and the full zenSDK API are not reproduced. See the [flow limitations](nodered/README.md#limitations).

Keep the HTTP API on a trusted local network. Run one automatic battery controller at a time.

## Development and publishing

See [CONTRIBUTING.md](CONTRIBUTING.md) for validation commands and [PUBLISHING.md](PUBLISHING.md) for the GitHub release procedure. GitHub Actions checks the generated flow, tests the runtime logic and builds the bridge image for each declared architecture.

## Credits and license

Created and maintained by [twoenter](https://github.com/twoenter).

- [Zendure-HA](https://github.com/Zendure/Zendure-HA) provides the actual Hyper2000 entities and device communication.
- [OmniBattery](https://github.com/ffunes/Omnibattery) provides battery coordination and energy management.
- [Zendure zenSDK](https://github.com/Zendure/zenSDK) documents the local API format.
- [Home Assistant WebSocket nodes](https://github.com/zachowj/node-red-contrib-home-assistant-websocket) provide the Node-RED connection to Home Assistant.
- [ZEPHYR](https://github.com/cardinal808/ZEPHYR) Zendure Energy Planning, Home Yield & Regulation Forecasting Tomorrow. Planning Today.

This community proxy is not an official Zendure, OmniBattery or Home Assistant product. The proxy code and documentation are provided under the [MIT license](LICENSE); referenced third-party projects retain their own licenses.
