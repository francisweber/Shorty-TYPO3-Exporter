# Quickstart with Shorty Starter Kit v0.2.1

Build a two-slide Shorty page, implement its editable counterpart in a local TYPO3 installation and verify the five production files. You can complete the integration manually. An AI agent is optional.

## Install

Use Git and Node.js 24 or later. Run directly from a full checkout. No npm installation is required in the exporter. For a new site, install Docker and stable DDEV 1.25.6 or later first. Asset transfer requires a filesystem with hard links and `O_NOFOLLOW` support. Use a local POSIX environment. The frontend example also uses npm 10.2.0+ and Docker.

For the published release use the commands below from a fresh parent directory. If reviewing an unpacked candidate, use the supplied directory in place of the clone. Substitute its actual directory name in both exporter `cd` commands.

```sh
git clone --branch v0.1.1 https://github.com/francisweber/Shorty-TYPO3-Exporter.git
cd Shorty-TYPO3-Exporter
node bin/shorty-typo3.js --help
```

**Already have a frontend?** Validate it and run `npm exec -- shorty build --component-css` in the Shorty project. Continue with [Prepare TYPO3](#prepare-typo3), substituting your paths and reviewing your own component mapping. Do not copy the demo assignments blindly.

## Use the public Starter Kit

### Build a two-slide page

Start inside the exporter checkout. Use free sibling names for all projects. The [Starter Kit](https://github.com/francisweber/Shorty-Starter-Kit/tree/v0.2.1) brings in Button and Icon when you select Slider. Use the verified [Core 2.2.0 installation commit](https://github.com/francisweber/Shorty-Core/commit/cf8ce51e8b3c9bf7b135e9b4502effd531ccb7e5).

```sh
cd ..
git clone --no-checkout https://github.com/francisweber/Shorty-Core.git core-bootstrap
git -C core-bootstrap checkout --detach cf8ce51e8b3c9bf7b135e9b4502effd531ccb7e5
git clone --branch v0.2.1 --depth 1 https://github.com/francisweber/Shorty-Starter-Kit.git Shorty-Starter-Kit
mkdir demo
node core-bootstrap/bin/shorty.js init demo
cd demo
npm ci
npm exec -- shorty image build
```

Set only `site.url` in `shorty.config.json` to `https://example.test/` for this local example. Keep the generated `site.homePage` and `site.notFoundPage` assignments. Review the installation preview before running the second command.

```sh
npm exec -- shorty install starter-kit --source ../Shorty-Starter-Kit --components slider --dry-run
npm exec -- shorty install starter-kit --source ../Shorty-Starter-Kit --components slider
```

Stop any running Shorty development server before building. For this English example set the document language to `lang="en-US"` in `layouts/base.tpl`. In this **fresh demo only**, set the error page copy to English and put the two-slide instance on the home page. Both slides matter here. A single slide omits the navigation buttons and their icons. The development Component Page is excluded from production.

```sh
cat >data/pages/not-found/page.json <<'EOF'
{"title":"Page not found","description":"We could not find this page.","homeLabel":"Back to home"}
EOF
mkdir -p data/pages/home/components
cat >pages/home/home.tpl <<'EOF'
{% extends 'layouts/base.tpl' %}
{% block content %}
<h1>{{ page.title }}</h1>
{{ component('slider', 'demo') }}
{% endblock %}
EOF
cat >data/pages/home/page.json <<'EOF'
{"title":"Home","description":"Two highlights"}
EOF
cat >data/pages/home/components/demo.json <<'EOF'
{
  "label": "Highlights",
  "pagination": true,
  "previousLabel": "Previous",
  "nextLabel": "Next",
  "paginationLabel": "Choose a slide",
  "slides": [
    {"partial": "layouts/first.tpl"},
    {"partial": "layouts/second.tpl"}
  ]
}
EOF
printf '%s\n' '<p>Explore the river trail.</p>' >layouts/first.tpl
printf '%s\n' '<p>Visit the hilltop garden.</p>' >layouts/second.tpl
npm exec -- shorty validate
npm exec -- shorty build --component-css
```

Serve the finished `dist/` directory with a static HTTP server. Check `/` (`index.html`) and `/404.html` including the home link. A direct request for the file can return 200. Only a missing URL tests the 404 response. The page ID stays `home` in templates, data and `assets/pages/home.js`. Existing projects can use other routes.

The static page uses the bundle. Inspect the three additional component stylesheets, Foundation stylesheet and slider module under `dist/assets/`. The page entry simply imports the module. The TYPO3 version can load the module directly. If you run `shorty serve`, stop it and repeat the production build with `--component-css` before transfer. The development output can replace these files. See [production inventory](EXPORT-RULES.md#production-inventory) for an optional JSON check.

### Prepare TYPO3

From `demo`, return to the exporter. If you have an existing TYPO3 site, first assess it and skip initialization. For the new demo run the following command. **This writes immediately.** Only asset transfers have a preview and approval step. Check the [target requirements](TYPO3-INIT.md#before-you-start) first.

```sh
cd ../Shorty-TYPO3-Exporter
node bin/shorty-typo3.js init --target ../demo-typo3
```

Open the reported local URLs. Use the private password file from the output. Review the [example mapping](EXPORT-RULES.md#2-plan-the-mapping). Implement the [manual slider example](EXPORT-RULES.md#manual-slider-example) in the target. For a complete website, use the Shorty error page as the design for an [editable TYPO3 error page](TYPO3-STANDARD-PROFILE.md#error-pages). This is a separate integration step and adds no file to the five demo assignments. An [example integration prompt](EXPORT-RULES.md#example-integration-prompt) is available if you choose to work with an AI agent.

### Transfer the five files

From the exporter directory run a read-only preview. Review the [transfer and recovery instructions](ASSET-TRANSFER.md) before approving any changes.

```sh
node bin/shorty-typo3.js assets --source ../demo/dist --target ../demo-typo3 \
  --asset assets/component-button.css packages/site-package/Resources/Public/Shorty/component-button.css \
  --asset assets/component-icon.css packages/site-package/Resources/Public/Shorty/component-icon.css \
  --asset assets/component-slider.css packages/site-package/ContentBlocks/ContentElements/slider/assets/component-slider.css \
  --asset assets/styles/base.css packages/site-package/Resources/Public/Shorty/styles/base.css \
  --asset assets/components/slider/slider.js packages/site-package/ContentBlocks/ContentElements/slider/assets/slider.js
```

Expect five `create` actions on a fresh target. Review the JSON and keep it privately. On explicit approval repeat **exactly** the same command with `--apply <approved-token>` added, replacing the placeholder with the reviewed token. Stop on conflicts or a changed plan. Repeat the preview and verify five skips. The CLI writes `.shorty-asset-export.json` in the target root. Keep the MIT notices from `Shorty-Starter-Kit/LICENSE` and `core-bootstrap/LICENSE` alongside the copied work, for example as `LICENSE-Starter-Kit` and `LICENSE-Core` in the local project.

### Publish locally and check

Run these steps only in the new demo after creating the block, integrating the templates and transferring the files. A new `Resources/Public` directory needs a public link. Generating Composer autoload files triggers native extension publication. Content Blocks publishes its own block links. Keep generated files out of version control.

```sh
cd ../demo-typo3
ddev composer dump-autoload --no-dev
ddev typo3 cache:flush
ddev typo3 extension:setup
ddev typo3 content-blocks:assets:publish
ddev typo3 cache:flush
```

Create a Highlights slider in Home's Main area. Use “Highlights” as its accessible name, enable pagination and enter the two paragraphs in order. Compare against the Shorty page. Try one slide and no slides. Check both sorting directions on a warm cache. If a stale order persists, follow the [collection check](EXPORT-RULES.md#grids-and-collections). Do not use a cache flush to mask an editing failure.

## Check the exporter and review the site

From the exporter root run `node --test` with Git available. The 53 tests use temporary directories, local Git fixture commits and simulated installation tools. They do not prove a live DDEV installation. Use the quickstart and recovery procedure for that.

The target is a local development environment. Check current security advisories, access, environment settings and backups before any production use. Select a compatible release rather than silently updating the pinned TYPO3 major version.

Keep upstream notices with copied code, including the [Starter Kit license](https://github.com/francisweber/Shorty-Starter-Kit/blob/v0.2.1/LICENSE) and applicable [Core notices](https://github.com/francisweber/Shorty-Core/blob/157bb20c1d3f5deb50ed2d20020a47b681655302/THIRD-PARTY-NOTICES.md). Check rights to media independently.

[Return to the README](../README.md).
