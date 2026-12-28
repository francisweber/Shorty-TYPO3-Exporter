# Shorty TYPO3 Exporter

### From frontend templates to native TYPO3 websites.

Preserve your design. Make your content editable.

Turn the templates, styles and scripts of a [Shorty](https://github.com/francisweber/Shorty-Core) project into a TYPO3 website your editors can manage. Shorty is a frontend toolkit for building websites from reusable components.

![Studio North frontend → Shorty TYPO3 Exporter → TYPO3 backend with editable Page intro, Text and image, and Project cards elements.](docs/assets/shorty-typo3-workflow.svg)

The **command-line tool** sets up TYPO3 and transfers approved assets. **You decide** how each component becomes an editable content element, working manually or with an AI agent of your choice.

[**Try the two-slide demo →**](docs/QUICKSTART.md) &nbsp; · &nbsp; [Integrate an existing Shorty project](docs/EXPORT-RULES.md)

## Why Shorty TYPO3 Exporter?

- **Keep your design.** Reuse your production CSS and JavaScript across responsive layouts.
- **Give editors control.** Let them change copy, replace images and reorder content in TYPO3.
- **Review updates before writing.** Preview file changes and catch conflicts before you approve a transfer.
- **Run independently.** The finished site uses native TYPO3 templates and runs without Shorty.

## How it works

| Step | What you do |
| --- | --- |
| **01 &nbsp; Prepare** | Validate your Shorty frontend and build its production assets. |
| **02 &nbsp; Initialize** | Create a local TYPO3 site or use an existing installation. |
| **03 &nbsp; Integrate** | Map components to Fluid templates, native elements and Content Blocks. |
| **04 &nbsp; Transfer** | Review the asset plan, approve it and verify the transferred files. |
| **05 &nbsp; Review** | Compare both sites and try editing the content in TYPO3. |

<a name="build-a-two-slide-page"></a>
<a name="transfer-the-five-files"></a>

## Get started

Build a two-slide page with the Shorty Starter Kit. Map the slider to a TYPO3 Content Block, implement its Fluid template and transfer the approved assets. Then edit and reorder slides in TYPO3. The [Quick Start Guide](docs/QUICKSTART.md) walks you through the entire example.

**Already have a Shorty frontend?** Start with the [integration instructions](docs/EXPORT-RULES.md).

## Installation

Use Git and Node.js 24 or later on a local POSIX filesystem. A new TYPO3 site needs Docker and stable DDEV 1.25.6 or later. See the [full requirements](docs/QUICKSTART.md#install). Cloning requires the published v0.1.1 tag.

```sh
git clone --branch v0.1.1 https://github.com/francisweber/Shorty-TYPO3-Exporter.git
cd Shorty-TYPO3-Exporter
node bin/shorty-typo3.js --help
```

Run the exporter directly from the checkout. No npm install or AI account is required.

## Documentation

- [Architecture](docs/ARCHITECTURE.md) — How the frontend, exporter and CMS work together
- [Integration instructions](docs/EXPORT-RULES.md) — Component mapping, implementation and acceptance checks
- [TYPO3 standard profile](docs/TYPO3-STANDARD-PROFILE.md) — Recommended roles, editorial workflows and site operations
- [TYPO3 setup](docs/TYPO3-INIT.md) — Initialize and restore a local site
- [Asset transfer](docs/ASSET-TRANSFER.md) — Preview, approve, update and recover files

## Shorty ecosystem

Build your frontend with [Shorty Core](https://github.com/francisweber/Shorty-Core). Start with reusable components from the [Starter Kit](https://github.com/francisweber/Shorty-Starter-Kit) or bring in a prepared design with the [Figma Importer](https://github.com/francisweber/Shorty-Figma-Importer). Both are optional.

## Scope and limitations

The exporter expects a validated Shorty project. You implement the Fluid templates and create the content records. The CLI does not convert arbitrary HTML, synchronize edits or deploy your site.

Asset relocation with `--move` requires the same source path and content. See [asset updates](docs/ASSET-TRANSFER.md#move-a-recorded-asset) for details.

## License

The exporter and documentation use [MIT](LICENSE). The TYPO3 project template and site package use [GPL-2.0-or-later](resources/typo3-project/packages/site-package/LICENSE) with the exceptions listed in the [license overview](resources/typo3-project/LICENSE).
