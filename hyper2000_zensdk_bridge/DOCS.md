# Hyper2000 zenSDK Bridge documentation

## What the bridge does

This add-on exposes two local HTTP routes on container port 8089 and forwards them to the Node-RED base URL you configure. It preserves the request method and write body, and returns the upstream JSON and HTTP status. No device logic or Home Assistant access token is stored in this add-on.

The accompanying [Node-RED flow](https://github.com/twoenter/Hyper2000-zenSDK-bridge/tree/main/nodered) is responsible for translating the API into real Hyper2000 measurements and actions. Install it first.

## Install from this repository

1. Open the Home Assistant add-on/app store.
2. Open **Repositories** from the top-right menu and add:

   ```text
   https://github.com/twoenter/Hyper2000-zenSDK-bridge
   ```

3. Install **Hyper2000 zenSDK Bridge**. This release builds its small container image on your device; allow installation to finish.
4. Configure the options below, start the add-on and inspect its log.
5. Open `http://YOUR_HA_IP:8089/properties/report`. It should return JSON matching the direct Node-RED report.

The add-on uses the normal container network. It does not require host networking, privileged mode, a Supervisor API token or disabling protection mode. Supported manifest architectures are `aarch64`, `amd64` and legacy `armv7`; acceptance of legacy architectures also depends on your Home Assistant installation.

## Configuration

```yaml
node_red_url: http://192.168.1.10:1880/endpoint
username: ""
password: ""
```

| Option | Required | Default | Description |
| --- | --- | --- | --- |
| `node_red_url` | Yes | `http://homeassistant.local:1880/endpoint` | Reachable base URL for Node-RED's HTTP endpoints. Replace the host if necessary. |
| `username` | No | Empty | Username configured for Node-RED's HTTP nodes (`http_node` settings). |
| `password` | No | Empty | Matching HTTP-node password. Leave empty when authentication is not enabled. |

If the working direct report is:

```text
http://192.168.1.10:1880/endpoint/properties/report
```

use this base URL:

```text
http://192.168.1.10:1880/endpoint
```

Appending `/properties/report` to the option causes it to be appended a second time. This is a common reason for non-JSON errors. The URL must not contain a query string, fragment or embedded credentials. Supply credentials in the separate options.

Use the same protocol and port as the working Node-RED URL. HTTPS upstream URLs are supported when their certificates are trusted by the bridge container. Self-signed certificates are not automatically trusted. If `.local` name resolution fails from the container, use your HA host's local IP address.

Restart the add-on after changing its options.

## Network port and Open Web UI

The default host mapping is **8089 → container TCP 8089**. To use another host port, change it in the add-on's Network settings and configure the same port in OmniBattery.

**Open Web UI** opens `/properties/report` on the mapped host port. It is an API test endpoint, so JSON is the expected output. Opening `/` returns 404 by design. There is no separate GUI or ingress panel.

If direct Node-RED access is unavailable, configure the Node-RED add-on's Network settings so its HTTP port is reachable. Keep Node-RED editor authentication enabled; the bridge does not require `leave_front_door_open`.

## Add the device in OmniBattery

Choose **Zendure SolarFlow**, enter your HA host IP and port 8089 (or your chosen mapped port), and enter your actual pack capacity. The Node-RED flow reports a SolarFlow-compatible identity and caps commands to at most 1200 W per direction. Choose matching or lower limits in OmniBattery.

Start with a low-power charge, stop and discharge test. Check the real Hyper2000 power readings before enabling automatic control. Keep other automatic battery controllers disabled so commands do not compete.

## Troubleshooting

| Symptom | What to check |
| --- | --- |
| Bridge cannot be reached | The add-on is running, its log has no startup error, and the host port is enabled and unused. |
| `Node-RED unreachable` | Base URL, host IP/name, protocol, port exposure and connectivity from the container. |
| `Node-RED authentication refused` | The credentials for Node-RED HTTP nodes, not the editor or your HA account. |
| `Node-RED returned a non-JSON error` | Wrong path/port, a duplicated `/properties/report` suffix, or an upstream HTTP error page. Test the direct report first. |
| `Node-RED returned no valid JSON` | A login page, wrong base path or another non-API response. |
| HTTP 429 | The Node-RED flow is still processing an earlier write; inspect its execution time and controller request timing. |
| JSON contains an unavailable entity or invalid configuration | Correct the Node-RED configuration; the bridge does not define HA entity names. |
| Report works but control fails | Inspect the Node-RED **HA action error** output and verify the configured physical controls manually. |
| OmniBattery marks the device non-responsive | Inspect the diagnostic attributes and the command versus measured power. HTTP reachability alone does not prove power delivery. |

For debugging, use the direct Node-RED URL and the bridged URL to determine which layer fails. Report the HTTP status, JSON error, relevant timestamps and versions when [opening an issue](https://github.com/twoenter/Hyper2000-zenSDK-bridge/issues). Never include passwords, tokens or an unredacted private configuration export.

## Behaviour and limits

- Only exact `GET /properties/report` and `POST /properties/write` requests are forwarded. Other paths and query variants are rejected.
- The request body limit is 8 KiB. Upstream calls have a 25-second timeout.
- An HTTP 200 write response means the HA service sequence completed; it does not prove the physical battery is delivering the requested power.
- The API has no client authentication. Keep the port local. Upstream Basic authentication does not secure the bridge's listening port.
- The bridge does not emulate mDNS, MQTT, RPC, event streams or all native zenSDK properties.
- The Docker base image is downloaded at install time. This release does not depend on a pre-published GHCR image.

## Support and license

Community project maintained by [twoenter](https://github.com/twoenter). No affiliation with Zendure, OmniBattery or Home Assistant is implied.

The bridge and accompanying project files are licensed under the [MIT license](https://github.com/twoenter/Hyper2000-zenSDK-bridge/blob/main/LICENSE).
