# Hyper2000 to zenSDK — Node-RED flow

Expose an existing Zendure Hyper2000 as a virtual **SolarFlow 2400 AC** for OmniBattery. The flow reads real Home Assistant entities and translates incoming zenSDK writes into `number.set_value` and `select.select_option` calls. It does not create HA entities or install an HA package.

[Download the importable flow](https://raw.githubusercontent.com/twoenter/Hyper2000-zenSDK-bridge/main/nodered/hyper2000-zensdk-flow.json)

## Requirements

- A working Hyper2000 in the [Zendure-HA integration](https://github.com/Zendure/Zendure-HA).
- Node-RED with `node-red-contrib-home-assistant-websocket`, supporting Action-node configuration version 7.
- A connected Home Assistant server configuration with **Enable global context store** enabled. This export reads `global.homeassistant.homeAssistant.states`.
- The physical AC mode and input/output-limit entities must work manually. Depending on Zendure-HA's configuration, direct limit control may require its fuse group to be **Unused**.
- For the standard Home Assistant Node-RED add-on: the [Hyper2000 zenSDK Bridge](../hyper2000_zensdk_bridge/DOCS.md), or equivalent root-path forwarding.

The Node-RED Companion integration is not required. Run one automatic battery controller at a time; disable competing Gielz, Zendure Manager or other control routines.

## Import and configure

1. Download `hyper2000-zensdk-flow.json` from this repository. Make sure no other flow handles the same two HTTP routes.
2. Import `hyper2000-zensdk-flow.json` using Node-RED's Import dialog.
3. Open **Configuration — edit here**. Set the actual **Hyper2000 serial number**, not an expansion-pack serial.
4. Check `prefix` and every entity mapping against Developer Tools → States in Home Assistant. The default prefix is `hyper2000`; your installation might use `hyper_2000` or another name.
5. Link **Control existing Hyper entity** to your HA server. Enable global context storage in that server configuration. Reuse one HA server configuration rather than creating duplicate connections.
6. Deploy and test the direct report URL before adding the bridge or enabling automatic control.

The main configuration starts like this:

```javascript
const prefix = 'hyper2000';
msg.cfg = {
    serial: 'YOUR_HYPER_SERIAL_NUMBER',
    maxCharge: 1200,
    maxDischarge: 1200,
    control: true,
    // Keep the entities and packs mappings from the supplied configuration node.
};
```

This is an excerpt, not a replacement for the complete node. Set `control: false` if you want to verify telemetry with writes disabled. Set it back to `true` before control tests. The configured ceilings must be integer watts between 0 and 1200.

The blue Action node is already configured for validated `msg.payload` input. Keep **Block Input Overrides disabled** and its fallback action set to `number.set_value`. The dispatcher builds a new payload from its validated plan, so HTTP clients cannot supply arbitrary HA actions or targets. The version 0.2.1 fix for the empty-action validation error is included.

## Entity mapping

Replace any individual entity name that differs in your installation.

| Key | Expected source | Required |
| --- | --- | --- |
| `soc` | Total SOC in percent | Yes |
| `mode` | Physical AC-mode select with `input` / `output` options | Yes |
| `input`, `output` | Physical AC charge/discharge limit numbers in W | Yes |
| `minSoc`, `maxSoc` | Physical SOC limit numbers in percent | Yes |
| `gridIn`, `gridOut` | Non-negative AC charge and AC output power for this Hyper, in W | Yes |
| `batteryIn`, `batteryOut` | Non-negative battery charge/discharge power in W | Yes |
| `solar` | Solar input power in W | No |
| `temperature` | Hyper temperature in °C | No |
| `voltage` | Battery voltage in V | No |
| `chargeCap`, `dischargeCap` | Device-reported maximum AC power in W | No; the configured ceiling and 1200 W limit still apply |
| `packCount` | Number of attached expansion packs | No |
| `fault` | Numeric fault severity | No |

Use measurements for this specific Hyper2000, not manager totals covering multiple inverters. Source power values are expected in W, not kW. The default mapping uses `output_pack_power` for charging the battery and `pack_input_power` for discharging it, matching the API field directions.

Missing required readings produce HTTP 503. Missing optional readings are omitted; non-numeric optional readings that are present can still produce an error. The flow relies on source entity availability and does not independently prove that an unchanged reading is fresh.

## Add expansion packs

The default `packs: []` is sufficient for total SOC and power. To include individual packs, edit that list in the same Configuration node:

```javascript
packs: [
    {
        serial: 'PACK_SERIAL_1',
        prefix: 'sensor.pack_serial_1'
    },
    {
        serial: 'PACK_SERIAL_2',
        prefix: 'sensor.pack_serial_2'
    }
]
```

For an existing entity `sensor.pack_serial_1_soc_level`, the prefix is `sensor.pack_serial_1`, without the `_soc_level` suffix. Preserve the actual case of the serial in `serial`; entity IDs are normally lowercase.

The flow looks up these suffixes:

| Suffix | Meaning | Required |
| --- | --- | --- |
| `_soc_level` | Pack SOC in percent | Yes |
| `_power` | Pack power in W | No |
| `_state` | `0/1/2` or `standby/charging/discharging` | No |
| `_max_temp` | Maximum pack temperature in °C | No |
| `_total_vol` | Total voltage, source unit V or mV | No |
| `_min_vol`, `_max_vol` | Cell voltages, source unit V or mV | No |

The optional `packType` value is copied to the report; the existing default is `70`. It is a protocol type value, not the pack count or capacity in kWh. Verify it for your pack model if a client uses that field. Configure actual capacity separately in OmniBattery.

Use at most six packs, with unique serial numbers. Deploy and verify `packData` in the report. The Hyper remains one virtual SolarFlow device; packs are not added as separate inverters.

## Test the endpoints

With the standard Node-RED Home Assistant add-on:

```text
http://YOUR_HA_IP:1880/endpoint/properties/report
```

Use your actual HTTP/HTTPS scheme and exposed port. A successful response contains:

- `sn`: the configured Hyper serial;
- `product: "solarFlow2400AC"` and `productKey: "BC8B7F"`;
- actual total SOC and power measurements;
- power ceilings no higher than 1200 W;
- a `packData` array when packs are configured.

If you have the bridge installed, the corresponding client-facing URL is:

```text
http://YOUR_HA_IP:8089/properties/report
```

A successful write requires the serial and a non-empty properties object. For example, the following JSON requests 100 W of AC charging:

```json
{
  "sn": "YOUR_HYPER_SERIAL_NUMBER",
  "properties": {
    "smartMode": 1,
    "acMode": 1,
    "inputLimit": 100,
    "outputLimit": 0
  }
}
```

Send it only when you intend to change the battery. To stop the AC setpoint, send both limits as zero. Check the real measurements after every test; HTTP acknowledgement alone is not delivery confirmation.

## Add to OmniBattery

The reported working client version is **OmniBattery 1.6.1**:

1. Add a **Zendure SolarFlow** device.
2. Enter the bridge host IP and port 8089, or the host/port of a Node-RED instance already serving the routes at `/`.
3. Name the device Hyper2000 and enter the actual total pack capacity.
4. Set maximum charge/discharge power to no more than 1200 W, or a lower appropriate limit.
5. Test low-power charge, stop and discharge before enabling automatic control.

A maintainer reported approximately 24 hours of trouble-free operation on 9 December 2026 after the Action-node fix. This is a field report for one setup, not certification of every firmware or integration version.

## API behaviour

| Property | Behaviour |
| --- | --- |
| `acMode` | 1 selects `input`; 2 selects `output`. Both limits are zeroed before changing direction. |
| `inputLimit`, `outputLimit` | Integer W; requests up to 2400 W are accepted and clamped to the relevant configured/device ceiling, never above 1200 W. |
| `minSoc` | Integer decipercent, 50–500 (5–50%), in increments of 10. Written to HA as percent. |
| `socSet` | Integer decipercent, 700–1000 (70–100%), in increments of 10. Written to HA as percent. |
| `smartMode` | 0 or 1, stored at the virtual-proxy level. No native Hyper smartMode entity is required. |
| `inverseMaxPower` | Additional output ceiling stored in the proxy, bounded by `maxDischarge` and 1200 W. It can reduce the current physical output-limit setting. |

Only supplied settings are changed, apart from the stop-before-mode-change sequence and application of a lower output ceiling. Both limit settings can be positive; the physical AC mode selects the active direction. All planned actions are checked against the configured HA entities and their available options, bounds and steps before the first action is sent.

A successful write responds with `properties.writeRsp: 0`. If clamped, it also includes `proxy.powerLimited: true`. Concurrent writes are rejected with HTTP 429 rather than queued. The Action node itself uses `queue: none`, so control requests are not retained for later replay while HA is disconnected.

## Troubleshooting

| Symptom | Next check |
| --- | --- |
| HTTP 400 | JSON types, integer values and the exact device serial. |
| HTTP 409 | `control` is false. |
| HTTP 422 | Unsupported property or value outside the protocol/entity bounds or step size. |
| HTTP 429 | An earlier write is still being processed. Inspect service latency and controller timing. |
| HTTP 502 | A HA action failed; inspect **HA action error**. Part of a sequence may already have run. |
| HTTP 503 | Required entity/cache/configuration unavailable, an invalid measurement, or an unexpected AC-mode value. |
| `action is not allowed to be empty` | Restore the supplied `Next HA action / complete` payload construction and Action-node settings. |
| Readings work but writes do not | Test the physical entities manually, check competing controllers and the fuse-group/direct-control settings. |
| Non-responsive in OmniBattery | Capture the diagnostic sensor attributes while active and compare requested AC power with measured AC power. Also inspect proxy HTTP errors and HA-action errors. |

For a failed blue-node call, connect Debug nodes to **HA action error**, one showing `msg.error` and one showing `msg.ha`. Those fields reveal the error and the planned action without needing a complete HTTP-message export.

## Limitations

- This implements the report/write subset used by the proxy. It is not a full native zenSDK device, discovery service or MQTT/RPC bridge.
- `smartMode` is virtual state. The physical Hyper's flash persistence and reboot behaviour are determined by Zendure-HA and its firmware. Node-RED context persistence depends on your own settings.
- The flow does not add an autonomous watchdog or power controller. If communication stops, the last physical setpoint can remain active.
- There is no client authentication in the flow itself. Existing Node-RED HTTP authentication still applies; keep the API on a trusted local network.
- The report does not include every device status. Calibration, BMS limits, delayed readings or mismatched feedback can still affect OmniBattery's non-responsive detection. Do not hide those failures by forcing successful responses.
- Available PV telemetry may not be displayed by every SolarFlow model profile in OmniBattery.

## Development

Edit files in `nodered/src/`, then rebuild from the repository root:

```sh
python nodered/build.py
node --test tests/proxy.test.js
```

Commit both the source and regenerated JSON. The public export contains placeholders; keep configured copies with real serials, pack mappings and HA server selections private. See [CONTRIBUTING.md](../CONTRIBUTING.md) for all checks.

## Support and license

[Open an issue](https://github.com/twoenter/Hyper2000-zenSDK-bridge/issues) with your component versions, a redacted error and relevant action/measurement timestamps. Do not include passwords, tokens or real serial numbers unless you intend to publish them.

This flow is maintained by [twoenter](https://github.com/twoenter) under the [MIT license](../LICENSE). Zendure-HA, OmniBattery and the Home Assistant WebSocket nodes are separate projects with their own licenses.

## Command reporting in 0.4.0

Zendure-HA may update the limit entities only after device feedback arrives. During an HA write sequence, GET reports the settings visible just before the sequence, for at most 15 seconds. Immediately before returning HTTP 200, the flow switches to the accepted settings after clamping. This only acknowledges successful HA action calls, not physical completion by the inverter.

Only `acMode`, `inputLimit` and `outputLimit` are temporarily substituted. SOC, measured power and all other telemetry remain live. Once all three physical settings match, substitution stops. Otherwise it expires 15 seconds after the first unconfirmed successful request. Further power requests and SOC-only writes do not extend that deadline. After expiry, further requests continue to report the physical values until the latest target is confirmed. Errors clear the substitution; unavailable required entities still produce HTTP 503. Context is scoped to the serial and the three mapped entities.

A successful write therefore does not guarantee that Zephyr will stay active: after timeout, a genuine mismatch must remain visible. Inspect Zephyr's `foreign_report` and the raw HA entities if this happens. A hung HA action remains busy; investigate the connection before redeploying rather than sending overlapping writes.

`faultLevel` is passed through when available. It is not a documented binary error flag for this bridge, so the flow does not synthesize `is_error` from it. This change does not add fault decoding or bypass unavailable-entity errors.

### Local MQTT and smartMode

`smartMode` is still virtual compatibility state; it is not sent to the Hyper by this flow. In the reviewed Zendure-HA source, direct entity writes publish a single property over MQTT. The generic zenSDK documentation describes `smartMode: 1` as avoiding flash writes, but that does not establish support or persistence behaviour on a Hyper2000 using the legacy MQTT protocol. Your installed integration version and Hyper firmware need verification before claiming flash protection. This release intentionally does not inject an undocumented MQTT property or change to a different device-control API.

Sources: [Zendure-HA entity writer](https://github.com/Zendure/Zendure-HA/blob/master/custom_components/zendure_ha/device.py), [Hyper2000 device implementation](https://github.com/Zendure/Zendure-HA/blob/master/custom_components/zendure_ha/devices/hyper2000.py), [generic zenSDK smartMode documentation](https://github.com/Zendure/zenSDK/blob/main/docs/en_properties.md).
