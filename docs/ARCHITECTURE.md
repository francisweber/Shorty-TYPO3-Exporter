# Architecture and responsibilities

## AI agent and provider independence

Shorty and the Shorty TYPO3 Exporter are independent of any specific AI agent, model or provider.

All deterministic CLI operations must remain fully executable without AI services, API credentials or agent-specific tooling.

AI-assisted integration relies on documented project structures, component contracts, standard development tools and explicit integration instructions.

Any suitable AI agent may perform contextual analysis and assist with implementation. Integration decisions remain subject to developer review and approval.

Public integration workflows must remain reproducible without proprietary agent features, vendor-specific project files or access to previous conversations.

A developer can perform the entire [integration procedure](EXPORT-RULES.md) manually. AI assistance is optional. The developer owns the mapping, implementation, safety of changes and acceptance. See the [Core principle](https://github.com/francisweber/Shorty-Core/blob/157bb20c1d3f5deb50ed2d20020a47b681655302/docs/01-vision-and-goals.md#deterministic-tooling-and-ai-independence).

![The CLI handles setup and assets. A developer, optionally assisted by an AI agent, implements the native site. Both paths go through review.](assets/shorty-typo3-workflow.svg)

## System boundaries

| Owner | Inputs and responsibilities | Output |
|---|---|---|
| Shorty | Twig, data schemas, instances, layouts, foundation, design tokens, CSS and JavaScript sources, validation and production build | Approved frontend and production files |
| Exporter CLI | Explicit new target or explicitly selected asset paths and a reviewed transfer plan | Local TYPO3 installation or verified files and asset evidence |
| Developer | Identify editorial ownership and required variants. Implement Fluid, TYPO3 configuration, content, translations, native relations, navigation and permissions. Review all changes. | A tested site package and an editable site |
| TYPO3 | Page tree, records, FAL, native links, RTE, translations, access, rendering, caches and publication | Independent frontend and backend |

Keep the source, exporter and target in separate repositories by default. A single project repository can contain separate frontend and TYPO3 trees. The build and target roots must be disjoint. TYPO3 needs no Shorty, Twig, Node.js or second frontend build at runtime. Keep CMS concerns out of Shorty. Preserve TYPO3's upgrade path by using native APIs and leaving Core and vendor files intact.

## Starting point and ownership

[Project initialization](TYPO3-INIT.md) creates a local Composer project with a single site, a local site package, Fluid Styled Content, Content Blocks and a minimal root page. The [TYPO3 standard profile](TYPO3-STANDARD-PROFILE.md) describes the recommended site after integration. The developer configures it once the page tree and fields exist. For an existing installation, inspect compatibility, local conventions and existing data before adding anything. Reuse its site package where appropriate.

The following paths illustrate ownership. Only the minimal site set and default page exist immediately after initialization.

```text
config/sites/main/config.yaml
packages/site-package/
  Configuration/Sets/Main/          site set, Page TSconfig and TypoScript
  Resources/Private/
    Layouts/                        shared page frame
    Pages/                          PAGEVIEW templates
    Partials/Ui/                    shared UI
  Resources/Public/                 shared and native-type assets
  ContentBlocks/ContentElements/<block>/
    config.yaml                     editorial contract
    templates/
      frontend.fluid.html
      backend-preview.fluid.html
      partials/                     block-only fragments
    assets/                         block-only production files
```

Use native partial resolution. Avoid naming collisions, fallback copies and overrides in unrelated blocks. Share frontend or backend grid fragments only where actually reused. Keep component-local assets with their block, shared resources in one location. A native element can own a Shorty design through site-package rendering without a custom block.

## From source contracts to content

Design tokens reach TYPO3 through production assets. Keep decoration in the approved design. A project may choose a new style at its source without changing the editorial record model.

Treat [component boundaries](https://github.com/francisweber/Shorty-Core/blob/157bb20c1d3f5deb50ed2d20020a47b681655302/docs/03-component-system.md#34-component-boundaries-and-partials) and approved uses as evidence. The unit of editorial placement may be an instance, an inline composition or a layout area. A component ID alone cannot distinguish a button partial, an independent section and a slide inside a collection.

Determine meaning from schema, template and actual uses together. Keep decisions explicit in a small [mapping table](EXPORT-RULES.md#2-plan-the-mapping). Apply established technical mappings consistently once approved. Resolve uncertain cases before implementation. Prefer a suitable native content type with project-specific Fluid. Use Content Blocks for justified additional behaviour, relationships or editing needs. Reuse existing fields and native link, image and RTE processing.

For example, a slider can own a sorted collection of slides, render shared button and icon partials, and keep a slide-only fragment local. A text-and-image component can render directly in Main or in a narrow grid cell. Respect reduced content states in both. The [editorial catalogue](EXPORT-RULES.md#editorial-catalogue) describes which types belong in each area and which roles may actually edit them.

## Layouts and dynamic data

Use PAGEVIEW, Fluid layouts, page templates and matching backend layouts. A shared document frame can serve a standard page with Main and a second layout with independent Hero and Main areas. Keep Main's identifier and column position stable. Switching layouts may temporarily hide records in an unused area. Preserve them and test switching back. An empty Hero adds no space.

Use page tree and language data for menus and breadcrumbs. Resolve active states, navigation titles, available translations and links at runtime. Assign one owner to global data such as a logo or footer. Keep editable values in TYPO3 records and technical configuration in site settings.

Shorty owns the design of the home and error pages. TYPO3 owns the page tree, public URLs and HTTP responses. Map the source routes to TYPO3 pages and configure native site error handling. The static HTML files serve as references and stay out of the asset transfer.

Backend layout areas describe the page. Optional editorial grids describe groups within those areas. Use Shorty's existing grid, approved width profiles and stable column collections. Preserve the difference between a deliberately vacant grid track and an absent optional component part. Keep the outer container and section spacing under a single owner. See [grids and cache checks](EXPORT-RULES.md#grids-and-collections).

## Production files and repeated transfers

Use the [Core component CSS contract](https://github.com/francisweber/Shorty-Core/blob/157bb20c1d3f5deb50ed2d20020a47b681655302/docs/04-data-and-rendering.md#individual-component-css). The CLI copies approved bytes. The site package registers the right dependency set in build order, independent of record order. Generated publication paths and URLs are runtime details. The asset evidence records the owned source and target paths and the last accepted SHA-256, with no copy of the file.

The [asset protocol](ASSET-TRANSFER.md) protects selected production files. Its scope excludes templates, schemas, content, database migrations, cache invalidation and deployment. Use explicit review and a recoverable baseline for these. Changes flow from Shorty to TYPO3. Preserve local changes, including committed ones. Never infer ownership from a clean Git status.

## Verification

Run the [acceptance checks](EXPORT-RULES.md#acceptance) against the approved frontend, integration plan and a fresh restoration. Check independent editing as well as appearance. Test pure collection reordering under warm caches on the installed versions before deciding on a narrowly scoped fix. Keep deterministic inputs and results traceable. Evaluate human or AI-assisted transformations by behaviour and reviewed differences. Automate additional steps only when repeated evidence warrants it.
