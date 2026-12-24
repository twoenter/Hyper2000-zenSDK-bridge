# Hyper2000 to zenSDK — Node-RED flow

Expose an existing Zendure Hyper2000 as a virtual **ZenSDK compatible device** for Omnibattery or ZEPHYR. The flow reads real Home Assistant entities and translates incoming zenSDK writes into `number.set_value` and `select.select_option` calls. It does not create HA entities or install an HA package.

[Download the importable flow](https://raw.githubusercontent.com/twoenter/Hyper2000-zenSDK-bridge/main/nodered/hyper2000-zensdk-flow.json)

## Requirements

- A working Hyper2000 in the [Zendure-HA integration](https://github.com/Zendure/Zendure-HA).
- Node-RED with `node-red-contrib-home-assistant-websocket`, supporting Action-node configuration version 7.
- The physical AC mode and input/output-limit entities must work manually. Depending on Zendure-HA's configuration, direct limit control may require its fuse group to be **Unused**.
- For the standard Home Assistant Node-RED add-on: the [Hyper2000 zenSDK Bridge](../hyper2000_zensdk_bridge/DOCS.md), or equivalent root-path forwarding.

The Node-RED Companion integration is not required. Run one automatic battery controller at a time; disable competing Gielz, Zendure Manager or other control routines.

## Import and configure

1. Download `hyper2000-zensdk-flow.json` from this repository. Make sure no other flow handles the same two HTTP routes.
2. Import `hyper2000-zensdk-flow.json` using Node-RED's Import dialog.
3. Open **Configuration — edit here**. Set the actual **Hyper2000 serial number**, not an accupack serial.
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
<img width="1182" height="663" alt="image" src="https://github.com/user-attachments/assets/f1a39556-ad07-4521-b18f-c9fdc18970b6" />


This is an excerpt, not a replacement for the complete node. Set `control: false` if you want to verify telemetry with writes disabled. Set it back to `true` before control tests. The configured ceilings must be integer watts between 0 and 1200.

The blue Action node is already configured for validated `msg.payload` input. Keep **Block Input Overrides disabled** and its fallback action set to `number.set_value`. 

## Add battery packs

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
<img width="1191" height="831" alt="image" src="https://github.com/user-attachments/assets/0ef8602c-fb58-491b-a35d-890886101298" />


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


## Limitations

- This implements the report/write subset used by the proxy. It is not a full native zenSDK device, discovery service or MQTT/RPC bridge.
- `smartMode` is virtual state. The physical Hyper's flash persistence and reboot behaviour are determined by Zendure-HA and its firmware. Node-RED context persistence depends on your own settings.
- The flow does not add an autonomous watchdog or power controller. If communication stops, the last physical setpoint can remain active.
- There is no client authentication in the flow itself. Existing Node-RED HTTP authentication still applies; keep the API on a trusted local network.
- The report does not include every device status. Calibration, BMS limits, delayed readings or mismatched feedback can still affect OmniBattery's non-responsive detection. Do not hide those failures by forcing successful responses.
- Available PV telemetry may not be displayed by every SolarFlow model profile in OmniBattery.

