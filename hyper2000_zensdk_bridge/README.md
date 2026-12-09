# Hyper2000 zenSDK Bridge

Connect OmniBattery to a Hyper2000 that is controlled through the Zendure-HA integration and this repository's Node-RED flow.

The standard Home Assistant Node-RED add-on publishes HTTP endpoints below `/endpoint`. OmniBattery expects the zenSDK routes directly after its configured host and port. This bridge performs that path translation and forwards requests and JSON responses in both directions.

| OmniBattery calls | Forwarded to Node-RED |
| --- | --- |
| `GET /properties/report` | `GET /endpoint/properties/report` |
| `POST /properties/write` | `POST /endpoint/properties/write` |

The bridge contains no battery control logic. It does not create HA entities, install the flow, or communicate with the Hyper2000 directly.

## Before you start

You need:

- A working Hyper2000 in the Zendure-HA integration.
- The configured Node-RED flow from this repository.
- A Node-RED report URL that already returns JSON from your local network.

## Quick setup

Configure the bridge, replacing the example IP with your Home Assistant host:

```yaml
node_red_url: http://192.168.1.10:1880/endpoint
username: ""
password: ""
```

**Use the base URL only. Do not append `/properties/report` or `/properties/write`.**

If Node-RED's HTTP endpoints require a username and password, enter those credentials. These are separate from your Home Assistant user account and Node-RED editor login.

Start the bridge and select **Open Web UI**. A successful response is JSON containing your Hyper2000 serial number and current measurements; this add-on does not have a separate dashboard.

In OmniBattery, add a **Zendure SolarFlow** with:

| Setting | Value |
| --- | --- |
| Host | Your Home Assistant host IP |
| HTTP port | `8089`, unless you changed the mapped port |
| Capacity | The actual capacity of your connected packs |
| Charge/discharge limits | At most `1200 W` per direction, or lower as appropriate |

## Local network access

The API on port 8089 has no client authentication. Use a trusted local network and do not expose this port to the internet. Optional credentials protect the bridge-to-Node-RED connection, not access to the bridge itself.

Read the **Documentation** tab for all options and troubleshooting. The [full documentation is also available on GitHub](https://github.com/twoenter/Hyper2000-zenSDK-bridge/blob/main/hyper2000_zensdk_bridge/DOCS.md).
