# Validation report — 0.4.0

Checked on 17 December 2026 in the preparation environment. These are development checks, not a live Hyper2000 or installed Node-RED test.

| Check | Result |
| --- | --- |
| Generated-flow Node tests | 35 passed, 0 failed |
| Local HTTP bridge tests | 5 passed, 0 failed |
| Repository metadata, single add-on manifest and English UI labels | Passed |
| Generated flow matches its source | Passed |
| Local Markdown links and add-repository badge target | Passed |
| Docker builds | Not run locally |
| GitHub Actions | Not run on GitHub during preparation |
| Supervisor installation, installed Node-RED and Zephyr/OmniBattery hardware test | Not run |

## Behaviour covered

The tests execute the function bodies from the actual importable JSON flow. They check delayed HA limit feedback, intermediate zeroing on direction changes, accepted clamped values, independent measured power, early confirmation, 15-second expiry, successive unconfirmed writes without renewal, physical feedback after expiry, SOC-only writes, failures, unavailable entities, entity-mapping changes, raw fault severity without an invented `is_error`, valid HA Action payloads and numeric/string pack telemetry conversions. Five loopback HTTP tests exercise the forwarding bridge.

The local simulator cannot establish how the installed Zendure-HA version or Hyper firmware stores parameters. Physical `smartMode` support and flash persistence over the legacy MQTT path remain unresolved.

## Field evidence

Before this release, the maintainer reported approximately 24 hours of trouble-free operation of an earlier working Hyper2000 setup with OmniBattery 1.6.1. That observation does not validate this new reporting implementation or Zephyr compatibility. Complete the smoke test in RELEASE-0.4.0.md before announcing tested hardware compatibility.

The GitHub workflow repeats the repository and behaviour checks and builds the container for amd64, aarch64 and armv7. The manifest omits `image`; Supervisor builds the add-on from the included Dockerfile.
