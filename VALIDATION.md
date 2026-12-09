# Validation report — 0.3.0

Prepared on 9 December 2026. Runtime checks were performed in a development environment, not on the maintainer's live Home Assistant host.

| Check | Result |
| --- | --- |
| Generated-flow Node tests | 20 passed, 0 failed |
| Local HTTP bridge tests | 5 passed, 0 failed |
| Repository metadata, single add-on manifest and English UI labels | Passed |
| Generated flow matches its source | Passed |
| Local Markdown links and add-repository badge target | Passed |
| Bridge implementation comparison with the tested prototype | Identical after normalizing string constants: display/log/error text changed, forwarding logic unchanged |
| Docker builds | Not run locally: Docker is unavailable in the preparation environment |
| GitHub Actions | Workflow prepared; not executed on GitHub during preparation |
| Fresh repository installation through Supervisor | Not run in the preparation environment |

## Field evidence

Before this publication preparation, the maintainer reported approximately 24 hours of trouble-free operation of the working Hyper2000 setup with OmniBattery 1.6.1. The English publication layout and fresh repository installation still need a smoke test after upload. The field report is not a broad compatibility guarantee for other clients, integration versions, firmware or architectures.

## Checks included for publication

The GitHub workflow repeats the repository and behaviour checks, then builds and Python-compiles the container for all manifest architectures: amd64, aarch64 and legacy armv7. It does not publish an image or release. Check those jobs and complete the fresh-install test in PUBLISHING.md before announcing v0.3.0.

The manifest intentionally omits `image`; Supervisor builds the add-on from the included Dockerfile, so installation does not depend on a registry package that has not been published.
