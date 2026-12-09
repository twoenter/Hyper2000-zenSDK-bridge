# Contributing

Keep the bridge as a two-route forwarder and the Node-RED flow as the only protocol/device adapter. Changes to live battery control need explicit behaviour tests and a clear changelog entry.

## Local checks

Use Python 3.10+ and Node.js 20+. PyYAML is needed only for repository/manifest validation; neither the bridge runtime nor the flow build has third-party Python dependencies.

```sh
python -m pip install -r requirements-dev.txt
python nodered/build.py
python tools/check_release.py
node --test tests/proxy.test.js
python -m unittest discover -s tests -p '*_test.py' -v
```

The Python bridge tests start loopback HTTP servers. Run them in an environment that permits local sockets.

The Node tests execute functions from the generated export with mocked HA entities and service calls. They check payloads and sequencing, not the actual Home Assistant WebSocket node implementation or physical firmware. The HTTP tests verify route forwarding against a local mock upstream. Repository checks validate the expected layout and selected metadata invariants; they are not the Supervisor's own complete schema validator.

## Generated flow

Edit `nodered/src/*.js` and regenerate `nodered/hyper2000-zensdk-flow.json` with `python nodered/build.py`. CI requires that rebuilding produces no diff. Do not commit a configured private export with real serials, IP overrides, credentials or extra server connections.

Maintain the internally generated `msg.payload` action/target/data boundary. Do not forward arbitrary fields from an HTTP client's request into the HA Action node. Keep the Action node's static fallback non-empty, `queue: none`, and input overrides enabled for the internally constructed payload.

## Container checks

From the repository root, with Docker available:

```sh
docker build -t hyper2000-zensdk-bridge:local hyper2000_zensdk_bridge
docker run --rm --entrypoint python3 hyper2000-zensdk-bridge:local -m py_compile /bridge.py
```

The container requires Supervisor-style `/data/options.json` to run the real service. Use a private local options file for manual smoke tests; do not commit it. The bridge does not need a HA token or elevated privileges.

GitHub Actions also builds for `linux/amd64`, `linux/arm64` and legacy `linux/arm/v7`. Passing a container build does not prove installation under Supervisor on that architecture.

## Versions and documentation

- Bump the add-on version in `hyper2000_zensdk_bridge/config.yaml` for published add-on changes.
- Keep its HTTP server version text and component changelog in sync.
- Update the flow release text in `nodered/build.py` and its changelog for flow releases.
- Keep the public add-on slug and node IDs stable after publication.
- Update the relevant README/DOCS for user-visible changes.
- Run a real import/update test and low-power charge/stop/discharge check before describing a control change as hardware verified.

## Issues and pull requests

Include the problem, reproduction, expected behaviour, affected versions and relevant redacted logs. Explain whether a result comes from unit tests, container builds or an actual installation. Existing tests passing is not evidence that every third-party firmware/client is compatible.

Contributions to this project are made under its MIT license. Third-party dependencies and referenced projects keep their own licenses.
