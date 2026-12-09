# Publishing version 0.3.0

The prepared layout targets:

```text
https://github.com/twoenter/Hyper2000-zenSDK-bridge
```

No change has been pushed by preparing these files. Publish them through your normal GitHub workflow after review.

## Place the files at the repository root

Copy the **contents** of this release directory into the repository. `repository.yaml` must be at the repository root; do not upload the ZIP itself as the installation source or add an extra enclosing directory above the supplied layout.

The main paths are:

| Path | Purpose |
| --- | --- |
| `repository.yaml` | Home Assistant add-on repository identity |
| `README.md` | GitHub project introduction and repository installation badge |
| `hyper2000_zensdk_bridge/config.yaml` | Discoverable add-on manifest |
| `hyper2000_zensdk_bridge/Dockerfile` | Device-local image build |
| `hyper2000_zensdk_bridge/README.md` | Add-on information page |
| `hyper2000_zensdk_bridge/DOCS.md` | Add-on Documentation tab |
| `hyper2000_zensdk_bridge/translations/en.yaml` | English option labels and port description |
| `nodered/hyper2000-zensdk-flow.json` | Importable English flow |
| `nodered/README.md` | Public flow instructions |
| `.github/workflows/validate.yml` | Tests and container build checks |

Publish the supplied files as a clean new repository. Include the `.github` directory so automated validation is available. The only discoverable add-on manifest should be `hyper2000_zensdk_bridge/config.yaml`.

## Review the public files

- The intended repository URL and maintainer are already filled in as `twoenter`.
- The MIT license has been included for the project code and documentation.
- Default flow serials and pack examples are placeholders, not a private configured export.
- The English add-on folder and slug are both `hyper2000_zensdk_bridge`. The documentation assumes a new installation.
- The add-on is marked experimental because the field evidence is one reported installation. Change this only when you are ready to support the corresponding stability claim.

## Run validation

Use the commands in CONTRIBUTING.md. Push a branch or open a pull request and wait for GitHub Actions to pass:

1. Repository metadata, references and export consistency checks.
2. Node-RED behaviour tests and local HTTP bridge tests.
3. Container builds for all declared architectures.

The build checks do not publish registry images. This release intentionally omits `image` from the add-on manifest, so Supervisor builds from its Dockerfile. Users do not need a GHCR login and you do not need to create a registry package before they can install it.

The preparation environment did not contain Docker. The container jobs are included for GitHub to execute; their result must be checked before announcing the release. A real fresh repository installation also remains necessary to verify the complete Supervisor installation route.

## Test installation through the repository

After merging the files:

1. Add the repository URL to a Home Assistant test installation.
2. Confirm that **Hyper2000 zenSDK Bridge** appears with its English information page and Documentation tab.
3. Install it, check English option labels, configure a working Node-RED base URL, and start it.
4. Check Open Web UI and the report JSON on the mapped host port.
5. With a configured flow, test low-power charging, stopping and discharging, then check actual measurements in OmniBattery.

## Tag and announce

Once checks and the fresh installation pass, create a GitHub release tagged `v0.3.0`, using CHANGELOG.md as the basis for release notes. The public installation URL is the repository URL above, also embedded in the add-repository badge.

For a future add-on release, change `version`, update its changelog and publish the changed files. Because this release builds on the device, no container-registry publishing step is involved. If moving to prebuilt images later, publish the matching image tags before referencing them in the manifest.

