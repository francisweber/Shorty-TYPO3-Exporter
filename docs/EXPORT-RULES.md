# Integration instructions

A developer can follow these steps directly. An AI agent can assist with interpretation and editing if you choose. You own the decisions, permission to write, accuracy of the implementation, tests and release. A screenshot or a previous conversation is never the specification.

## 1. Prepare a baseline

1. Identify the approved source revision, effective Core version, representative pages, supported languages, component definitions and instances, layouts, partials and shared data. Read the actual Twig and styles alongside their schemas. Determine which content and media you may reuse. Preserve local changes.
2. Validate in the source project and build with `npm exec -- shorty build --component-css`. Record the successful build, site base URL, published routes, screenshots and relevant interaction states. A failed build can leave an older successful output in place. Never transfer it as the new build.
3. For a new installation use [init](TYPO3-INIT.md). For an existing target check package compatibility, configuration, layout identifiers, page tree, permissions, Git state, local edits, prior evidence and ownership. Agree a backup and restore plan. Use a separate test environment. Stop on unknown dependencies, scope or rights.
4. Work through the mapping below with the person responsible for editing. Resolve deviations before implementation. Separate decisions from repeatable operations. Use existing tools for mechanical steps. Neither the CLI nor a schema alone generates editorial decisions.

## 2. Plan the mapping

Follow the [Core component boundaries](https://github.com/francisweber/Shorty-Core/blob/157bb20c1d3f5deb50ed2d20020a47b681655302/docs/03-component-system.md#34-component-boundaries-and-partials). In the integration plan record each editorial area, including inline sections without a registered component. Identify the page, source path or instance, purpose, target and reason, independent or nested placement, parent, layout area, order, owner and related records. Equivalent cases can share a row if each use remains identifiable.

| Source in the demo | Purpose | Native structure and reason | Placement | Data owner |
|---|---|---|---|---|
| Home layout and page title | Page identity | PAGEVIEW and page title | Main, before content | Page record owns the only H1 |
| Home, slider instance `demo` | Ordered highlights | Custom slider block for ordered children, navigation and pagination | Independently sortable in Main | Parent owns accessible name and pagination |
| Two authored slide partials | Editable paragraphs | Collection with a plain text field per item | Reorder within slider | Child records own copy |
| Button and Icon | Previous and next controls | Shared Fluid partials | Inside slider controls | Template and translated labels |

- Preserve independent placement and sorting of editorial sections. Avoid combining separate instances into a single record for convenience. Retain justified compositions and layout-bound parts. Treat shared UI as partials. One component ID need not mean one new content type.
- Evaluate a suitable native element with project Fluid for **all** required roles, reduced states, media, editing actions and grid widths first. Prefer it when it fits. A distinct contract, relation, interaction or editing task can justify a Content Block. Compare the long-term cost of native overrides with the cost of a new block. Design for a fresh installation first, then plan migration separately.
- Record unclear boundaries by source path. Get approval for splits, merges, placement changes, additional restrictions and changes in data ownership. Compare before and after and explain the editorial impact. Resolve ambiguity rather than inventing fields or values.
- List the approved editable variants, defaults, minimum valid content, conditional dependencies, cardinality, supported empty states, languages, layout restrictions, native field reuse, media rights and asset paths. Keep the original Shorty contracts CMS-independent. Source IDs support mapping. Keep TYPO3 type, field and relation identifiers stable after integration. No extra manifest or proprietary project files are required.

### Map meaning to fields

Inspect the JSON Schema, rendering and actual usage together. A label may be visible link copy or an accessible region name. A string may represent prose, a link or an internal path. Apply the following mappings only once the meaning is confirmed.

| Meaning | Preferred target |
|---|---|
| Short title or line | Existing `header` when appropriate, otherwise Text |
| Paragraphs, subheadings, emphasis and simple inline lists | `bodytext` or Textarea with a matching RTE preset and rendering |
| Plain multiline value | Textarea without an RTE |
| Independently positioned simple list | Evaluate native `bullets` and project Fluid |
| Editorial image or document | Existing `image` or other suitable File field with FAL |
| Destination | Native link field or Content Blocks Link |
| Approved switch or choice | Checkbox or Select restricted to implemented values |
| Independently editable and sortable related entries | Existing native relation or justified Collection |

Reuse fields only when their semantics, storage, cardinality, access and output fit. Group related simple values on their owning record. A repeated line or array alone does not require a separate table. Use native page records and processors for dynamic site data instead of duplicating titles and links.

### Flexible content contracts

Preserve the [supported states](https://github.com/francisweber/Shorty-Core/blob/157bb20c1d3f5deb50ed2d20020a47b681655302/docs/03-component-system.md#required-fields-and-flexible-content). A filled design is one example. Technical inputs such as a responsive image hint can come from the template. Do not copy every schema `required` entry into TCA. Require editorial values for a real semantic or business reason. Describe when conditional requirements apply.

- Keep optional parts optional. Validate populated values. Distinguish missing, empty, whitespace-only and invalid inputs from valid false or zero values. A decorative image can have empty alt text. An informative one needs an appropriate alternative. Preserve the difference between inherited and overridden metadata.
- Carry over effective defaults. The Shorty resolver does not populate schema defaults. Do not derive defaults from examples or silently change old records. Set collection limits for a stated reason.
- Keep a CTA together. If present it needs a label and a resolvable destination. Use native validation and conditional output. Avoid partial links, empty headings, unused decoration, empty columns, wrappers, gaps or controls. A completely empty component should produce no visible result.
- Structure image position, functional display roles and template-driven CTAs when needed. Offer only approved and tested variants. Keep technical paths, CSS classes, icon identifiers and fixed design values out of free-form editing. An enum is not permission to expose every option.

## 3. Implement native rendering

### Twig, Fluid and content

Work from approved rendered HTML and its source. Translate conditions, loops, nested data, escaping, sections, inheritance and partial calls into Fluid. Preserve DOM order, class names, IDs, anchors, data attributes, JS hooks, accessible names and responsive behaviour. Record necessary differences. Compare output with and without optional content.

For example, after validating an optional plain-text subtitle, translate the Twig condition `{% if subtitle %}<p>{{ subtitle }}</p>{% endif %}` to `<f:if condition="{data.subtitle}"><p>{data.subtitle}</p></f:if>` in a block. Check differences in truthiness when zero is valid. Place the surrounding layout under the same conditions as its contents. Use native ViewHelpers, escaping and TYPO3 RTE link processing such as `f:format.html` for approved rich text. Avoid untrusted raw output. Translate interface strings and backend labels with XLIFF. Keep translated content in native records.

- Follow the [directory ownership guide](ARCHITECTURE.md#starting-point-and-ownership). Put block-only fragments in `templates/partials/`. Use one shared partial root for actual UI reuse. Keep action buttons and links semantically distinct. Map nested data explicitly. Use approved icon names from the existing inventory, native selections with previews where useful and safe fallback for missing names. Never accept arbitrary SVG or class strings. Hide decorative icons from assistive technology.
- Use native link management for internal and external targets. Resolve editorial anchors after placement. Test language and base path changes. Do not hard-code sample URLs, record IDs or original text in Fluid.
- For editorial media use original files with permission, native FAL storage and references. Check existing file identity before uploading. Reuse identical originals while preserving relation-specific order, alternative text, titles, descriptions, links and crop data. Review ambiguous mappings and changed target relations before writing. Retain original files and editorial changes. Preserve responsive sizes, resolution candidates, aspect ratios and art direction with TYPO3 image processing. Check delivered images, SVG handling and downloads. Keep fixed design assets in the site package.
- Content entry or a separately approved import may use native record APIs. Never assume a full page import or automatic translation of dummy data into live records. Keep forms, search, news and other domain-specific behaviour within the approved scope.

### Layouts and navigation

Read actual layouts, slots, sections, shared objects and page data. Separate static design, global content, tree-derived data and independently editable areas. Create a shared frame with PAGEVIEW templates and matching backend layouts for genuinely different area structures. Provide a usable default on newly created regular pages including navigation, footer, assets and the right Main catalogue.

Use stable identifiers and column positions. Main can stay at `colPos=0` across standard and Hero layouts. A separate Hero is a layout area, not necessarily a component. An empty area contributes no wrapper or extra space. Never delete or migrate records implicitly when switching layouts.

Use native menu, breadcrumb and language processors, active ancestors, page titles and native links. Agree menu roots, depth, visibility, missing-translation policy and footer ownership. Map [shared editorial values](TYPO3-STANDARD-PROFILE.md#global-company-information) to their owners. Reserve site settings for technical configuration. Test language-aware caches and navigation title changes. Preserve the mobile menu's single link structure where applicable, keyboard focus, expanded state, Escape handling, resizing and access without JavaScript.

Map the actual home route and any custom paths to the TYPO3 page tree. Use the Shorty [404 design](https://github.com/francisweber/Shorty-Core/blob/157bb20c1d3f5deb50ed2d20020a47b681655302/docs/04-data-and-rendering.md#website-404-page) for an editable page. Set the site's 404 handler to `Page` and select that page in [native error handling](https://docs.typo3.org/m/typo3/reference-coreapi/14.3/en-us/ApiOverview/SiteHandling/ErrorHandling/Index.html). Exclude it from navigation, indexing and the XML sitemap. Verify the [response at a missing URL](TYPO3-STANDARD-PROFILE.md#error-pages).

### Grids and collections

Keep components usable directly in a page area. Apply the existing [Foundation conventions](https://github.com/francisweber/Shorty-Core/blob/157bb20c1d3f5deb50ed2d20020a47b681655302/CONVENTIONS.md#foundation-before-component-proliferation) and [integration boundary](https://github.com/francisweber/Shorty-Core/blob/157bb20c1d3f5deb50ed2d20020a47b681655302/docs/02-architecture.md#integration-into-frontend-frameworks). Avoid parallel grid systems or project-specific patches to Core.

- For approved editorial grids use one stable collection per column, with multiple allowed records where needed. Map approved width profiles to existing Shorty classes. Width changes must not reassign records. For a different column count create a new grid and move content intentionally. Do not nest editorial grids inside one another. CSS Grid or subgrid within a component remains a separate concern.
- Use native forms for child creation, editing and sorting. A schematic backend preview need not provide free drag-and-drop zones. For homogeneous repeated items prefer an appropriate collection. Preserve intended empty tracks in partially occupied grids without inserting redundant content wrappers. Suppress entirely empty grids.
- Apply container width and outer spacing once, then the intended gutters and inner component spacing. For an optional image or text half, remove the absent column and retain intended reading widths. Check narrow containers as well as viewport breakpoints. Preserve existing container queries. Request any design correction at the source. For [optional project utilities](https://github.com/francisweber/Shorty-Core/blob/157bb20c1d3f5deb50ed2d20020a47b681655302/CONVENTIONS.md#optional-project-utilities), map only agreed spacing or background choices to existing classes. Default to the approved design. A zero margin cannot cancel a parent gap.
- Name every sortable parent field and child relation. Test **pure reordering** twice on a warm cache, including reversing the order with no scalar changes. A changed child order can leave the stored parent count unchanged. Compare persisted order and the next anonymous response. Test create, edit, hide, delete, no-op save, languages and unrelated pages. Where native invalidation fails, approve a scoped site-package fix comparing persisted ordered IDs before and after the operation and invalidating only affected page caches. Retest on upgrades. Never use a global flush to pass this check.

## 4. Configure the editorial environment

### Editorial catalogue

Provide one preferred type per task. Overlap is acceptable for distinct, documented editorial purposes. Do not enable every native type. Offer reusable components in equivalent Main areas regardless of which sample page used them. Restrict a cover, Hero, nested card or global footer only for a clear reason.

Distinguish three controls. Group project blocks in their own native wizard category. Apply placement rules in backend layout columns and allowed child types in collections. Enforce access through group, table, field, content-type and page rights. A wizard filter changes discoverability. Test the actual write path separately. Keep backend previews concise, show titles once, identify content or structure and preserve all native editing actions.

### Editorial access

Use a single site by default. Agree on the [roles and protected pages](TYPO3-STANDARD-PROFILE.md#roles-and-permissions) once the tree, layouts, content and storage are known. Record the permitted operations per branch and role. Check existing assignments before changing anything.

1. Inspect existing groups first. If both [native group templates](https://docs.typo3.org/m/typo3/reference-coreapi/14.3/en-us/Administration/UserManagement/Groups/Index.html) are absent, use `ddev typo3 setup:begroups:default --no-interaction --groups Both`. For one missing template use `--groups Editor` or `--groups 'Advanced Editor'`. Adapt grants and mounts to the agreed roles. The Managing Editor group can inherit the restricted Editor group and receive explicit additions.
2. Select DB mounts. Set owners, groups and page permissions for the appropriate branches. Grant content editing separately from writing `pages`, editing page properties, creating children and deleting pages. Review `TCEMAIN.permissions` and verify the resulting group and rights on new pages at several depths. Test moves both within and between parents.
3. Grant only required modules, tables, CTypes, languages and fields. Use TCA exclusion and explicit field rights where needed, for example slug access. Protect permitted backend layout values with native `authMode` and group grants. Test the effective union of group rights and check individual assignments. Never grant every field sharing a prefix.
4. Per type and role check individual block fields, variants, parent relation fields, child table writes, child editorial fields and visibility, FAL reference fields, metadata and image links. An element that can be created or copied may still have inaccessible fields. Change values, save and reopen the form. Verify persistence, relations and frontend output.
5. Limit file mounts to approved folders. Grant file and folder operations separately, including `addFile` only where uploads are intended. Keep protected originals read-only. Consider `options.defaultUploadFolder` and remove overly broad template mounts.
6. Create individual accounts through the backend or `ddev typo3 backend:user:create`. Store credentials privately. Test permitted and denied operations with separate users. Include another editor's records, protected branches, global records and files outside the assigned folders.

[Native group permissions](https://docs.typo3.org/m/typo3/reference-coreapi/14.3/en-us/Administration/UserManagement/Groups/GroupPermissions.html) · [Page permissions](https://docs.typo3.org/m/typo3/reference-typoscript/14.3/en-us/PageTsconfig/TceMain.html) · [FAL permissions](https://docs.typo3.org/m/typo3/reference-coreapi/14.3/en-us/ApiOverview/Fal/Administration/Permissions.html)

## 5. Register and transfer production assets

### Production inventory

For an optional review, run one of these commands in the Shorty project. Both commands write a production build. Use the second as the final build when transferring individual component CSS. Keep any captured JSON outside the production directory.

```sh
npm exec -- shorty build --format json
npm exec -- shorty build --component-css --format json
```

Check exit status 0 and the [Core result format](https://github.com/francisweber/Shorty-Core/blob/157bb20c1d3f5deb50ed2d20020a47b681655302/docs/06-machine-readable-tooling-contracts.md#67-json-result-envelope) (`schemaVersion: 1`, `command: "build"`, `ok: true`). Inspect diagnostics, `data.output`, `data.deploymentPath` and `data.pages`. For each page compare `pageId`, `filename`, `urlPath`, `assetBase` and rendered `components` against the approved baseline. A null `urlPath` for the error page is expected.

A developer or optional AI agent can use these IDs to check CSS coverage. A component absent from this build may still be needed by another supported state. Inspect actual files, imports and global dependencies. The exporter does not consume this JSON or infer destinations. Review and approve the explicit asset plan separately.

### Registration and approval

1. List actual rendered components, including nested UI. The [build contract](https://github.com/francisweber/Shorty-Core/blob/157bb20c1d3f5deb50ed2d20020a47b681655302/docs/04-data-and-rendering.md#individual-component-css) adds `assets/component-<id>.css` for rendered components only. If coverage is missing, add an approved representative source case and rebuild. Never split the bundle, infer CSS ownership from selectors or regenerate CSS with AI.
2. Map each production file to a confirmed source and destination. Keep shared UI and global resources once under `Resources/Public/`. Place block-owned assets under `ContentBlocks/ContentElements/<block>/assets/`. Leave development previews, Inspector, build configuration and uncompiled source out of TYPO3. Keep licenses with distributed assets.
3. Inspect relative paths, fonts, URLs, module imports, dynamic imports, page entry points and initialization. Preserve bytes, paths and conditions where possible. If an entry only imports a self-initializing module, register the module once. Check multiple instances. If transformation is unavoidable, stop for a separately reviewed change. Never rebuild a library or silently patch the build.
4. Run the [asset preview and approval procedure](ASSET-TRANSFER.md). Check the complete selected set, stop on conflicts and require explicit approval before applying the exact token. Save the preview privately for recovery. Verify bytes, evidence and subsequent skips.
5. Resolve block assets through `cb:assetPath()` and shared resources through `EXT:`. Use stable identifiers with native asset registration. Publish new public roots and Content Blocks links. Keep generated links and `public/_assets` out of Git. Register individual CSS in ascending component-ID order using Core's `localeCompare`, then global styles in their original order. Do not sort by complete filenames or editorial order. Omit `shorty.css` when loading its constituent styles. Register JS only when required. Test mixed ordering under warm caches.
6. For an update, change the design at its source, rebuild, review, transfer and recheck actual public URLs, HTTP validators and delivered bytes. If an affected page still references an old URL, refresh that page's cache deliberately. Keep template and content changes outside the file transfer.

## 6. Protect, migrate and recover

Protect local templates, blocks, edited media, translations, identifiers and field relationships, including committed changes. Compare against an approved baseline. Review an explicit diff before writing. Decline unsafe automatic replacement. Integrate changes manually when needed. Never overwrite editorial records, mutate a production schema or drop old records as a side effect of export.

- Agree on scope, write pause and rollback. Back up files, evidence, data and originals together. Prove restoration in isolation first. Keep replaced definitions and records available for rollback during migration, preventing accidental creation of obsolete types.
- Verify complete mapping, counts, order, references, languages, workspaces, FAL, templates, configuration and asset dependencies. Detach surviving styles from obsolete definitions. Use the [move contract](ASSET-TRANSFER.md#move-a-recorded-asset) for a byte-identical target relocation and coordinate publication.
- After acceptance and separate cleanup approval remove only demonstrably unused data, relations, fields and definitions. Protect originals, check the reference index and retest. Restore a consistent approved state on failure. No automatic reverse sync or merge.

## 7. Review and handover

### Acceptance

Choose representative states by risk. A complete cross-product of all optional fields is unnecessary.

- Compare the approved plan with actual areas, records, placement, sorting, reusability, local and shared partials, data owners and dependencies. Test creating, editing, copying, moving, deleting and restoring records. Visual parity alone is insufficient.
- Create a regular page without selecting a layout. Check frame, navigation, footer, assets, wizard, type selection, placement and actual rendering of each approved native type. Test layout switching, independent areas and retained hidden records. Check mobile navigation, languages, missing translations and changed titles with warm caches.
- Check the catalogue, previews and effective field rights with restricted users as described in [editorial access](#editorial-access). Reopen saved records, verify changes and prove denied writes. Check [scheduled visibility](TYPO3-STANDARD-PROFILE.md#publishing-and-scheduling) and copy behaviour. Verify protected parents and children on a disposable tree.
- Exercise full and minimum valid content, removal of optional parts, empty, single and multiple items, conditional fields and invalid combinations. Check RTE semantics, heading hierarchy, one intended H1, anchors and internal links after moving, hiding or removing targets.
- Add, replace and remove optional media. Check FAL metadata, crops, delivered sizes and links. Verify [collection invalidation](#grids-and-collections) at every identified sortable relation.
- Use identical content, media, browser, viewport, pixel ratio, font readiness, animation and interaction state. Compare screenshots and dimensions at representative widths such as 390, 768, 1200, 1440 and 1920 CSS pixels. Explain known substitutions separately. Check narrow columns, overflow, spacing, focus, keyboard, touch, reduced motion, accessibility and performance. Check sliders with multiple instances and without JavaScript.
- Check [error responses](TYPO3-STANDARD-PROFILE.md#error-pages), metadata, sharing images, redirects where configured and the sitemap. Compare [production performance](TYPO3-STANDARD-PROFILE.md#performance-and-quality) with the approved frontend.
- Confirm successful fresh setup and asset publication, correct order, no duplicate loads, missing resources or unexpected console errors. Compare source, target, recorded and HTTP SHA-256 values. Exercise a controlled update and conflict. Verify independence with the frontend tools stopped.
- [Restore](TYPO3-INIT.md#restore-an-integrated-site) the approved project into a separate database from a clean copy with matching lock, files, records and media. Check routing, editing, pages, references, assets and cache behaviour.

Record revisions, mapping decisions, approved deviations, actual results, unresolved risks and effort by phase. Distinguish repeatable checks from judgement. Record differences from the reference instead of claiming identical transformations. Review source, configuration, assets, evidence and restoration instructions together. Keep backups private. Commit, push, publish or deploy only with separate authorization.

### Manual slider example

Use these steps for the standalone [two-slide quickstart](QUICKSTART.md#build-a-two-slide-page). They describe a single English demonstration, not a universal slider schema. Use the actual project contract for other sites. The generic Shorty slider accepts component instances or partials. This page's two partials both contain a single plain paragraph, so a sorted text collection is sufficient. Never expose template paths to editors.

All paths below start in `packages/site-package/` **in the new target**. Create missing directories. Retain the kit's MIT notice with the adapted markup. Interface literals below mirror the English example. Move translatable labels into XLIFF for a project integration.

1. Create `ContentBlocks/ContentElements/slider/config.yaml`. The built-in group is sufficient to try this one block in the sandbox. Configure the project category and approved placement rules when establishing the editorial catalogue.

```yaml
name: demo/slider
title: Highlights slider
group: default
fields:
  - identifier: header
    useExistingField: true
    label: Accessible name
    required: true
  - identifier: pagination
    type: Checkbox
    label: Show pagination
  - identifier: slides
    type: Collection
    label: Slides
    labelField: caption
    fields:
      - identifier: caption
        type: Text
        label: Slide text
        required: true
```

2. Append the following shared partial root to `Configuration/Sets/Main/setup.typoscript`. Keep the initial page configuration. Use a free index of 100 or above.

```typoscript
lib.contentBlock.partialRootPaths.100 = EXT:local_site/Resources/Private/Partials/
```

3. Register Foundation once in `Resources/Private/Pages/Default.fluid.html` outside the existing Main wrapper. Leave the existing H1 and content area in place.

```html
<f:asset.css identifier="demo-base" href="EXT:local_site/Resources/Public/Shorty/styles/base.css" />
```

4. In `Resources/Private/Partials/Ui/Icon.fluid.html`, reuse the single decorative arrow SVG from the rendered demo's Previous button, including its classes, dimensions, path and accessibility attributes. It contains no dynamic data. Create `Resources/Private/Partials/Ui/Button.fluid.html` for the two controls.

```html
<button class="sk-button sk-button--ghost sk-button--md sk-button--icon-only" aria-label="{label}" type="button"><f:render partial="Ui/Icon" /></button>
```

5. In the slider's `templates/` directory, create `frontend.fluid.html`. The three priority registrations precede the non-priority Foundation. For projects with multiple block types use a shared ordered registration point to preserve the same order across different page compositions.

```html
<f:variable name="count" value="{data.slides -> f:count()}" />
<f:if condition="{count}">
<f:asset.css identifier="demo-button" href="EXT:local_site/Resources/Public/Shorty/component-button.css" priority="true" />
<f:asset.css identifier="demo-icon" href="EXT:local_site/Resources/Public/Shorty/component-icon.css" priority="true" />
<f:asset.css identifier="demo-slider" href="{cb:assetPath()}/component-slider.css" priority="true" />
<section class="sk-slider" data-slider aria-label="{data.header}">
  <div class="sk-slider__track" data-slider-track<f:if condition="{count} > 1"> tabindex="0" role="group" aria-label="{data.header}"</f:if>>
    <f:for each="{data.slides}" as="slide" iteration="i">
      <div class="sk-slider__slide" role="group" aria-label="{i.cycle} / {count}"><p>{slide.caption}</p></div>
    </f:for>
  </div>
  <f:if condition="{count} > 1">
    <f:asset.script identifier="demo-slider-js" type="module" src="{cb:assetPath()}/slider.js" />
    <div class="sk-slider__controls" data-slider-controls hidden>
      <span class="sk-slider__arrow sk-slider__arrow--previous" data-slider-step="-1"><f:render partial="Ui/Button" arguments="{label: 'Previous'}" /></span>
      <f:if condition="{data.pagination}">
        <div class="sk-slider__pagination" role="group" aria-label="Choose a slide">
          <f:for each="{data.slides}" as="slide" iteration="i">
            <button class="sk-slider__dot" type="button" aria-label="{i.cycle} / {count}" data-slider-page="{i.index}"></button>
          </f:for>
        </div>
      </f:if>
      <span class="sk-slider__arrow sk-slider__arrow--next" data-slider-step="1"><f:render partial="Ui/Button" arguments="{label: 'Next'}" /></span>
      <span class="sk-slider__status sk-slider__status--visually-hidden" data-slider-status role="status"></span>
    </div>
  </f:if>
</section>
</f:if>
```

6. Add `templates/backend-preview.fluid.html` to show the ordered paragraphs without repeating the header.

```html
<f:layout name="Preview" />
<f:section name="Content"><ol><f:for each="{data.slides}" as="slide"><li>{slide.caption}</li></f:for></ol></f:section>
```

7. Continue with [transfer and local publication](QUICKSTART.md#transfer-the-five-files). Use the native page module to add content. Confirm the label is exposed once per region and controls appear only for multiple slides. On TYPO3 14.3.14 with Content Blocks 2.4.10, a pure reorder followed by the reverse reorder can leave a stale frontend even after the database order changes. Include both directions in the test. Where reproduced, use the [targeted check](#grids-and-collections). A site-specific solution can capture the ordered child IDs of affected existing parents in `processDatamap_beforeStart`, compare them in `processDatamap_afterAllOperations` and request `DataHandler::clear_cacheCmd` for the owning page ID only when the persisted order changed. Scope this to the actual field and language or workspace requirements. The CLI installs no cache hook.

### Example integration prompt

A developer may use the same brief as a manual checklist. For AI-assisted integration, provide the approved paths and scope, this guide, [architecture](ARCHITECTURE.md), source contracts, templates, instances and target conventions. An agent needs access only to authorized files and the ability to inspect code and data, propose reviewed edits and run documented tools where permitted. A developer can run shell commands, CMS actions and browser checks directly. Do not share secrets or delegate approval.

> Integrate the validated Shorty project in `../demo` into the fresh local TYPO3 site in `../demo-typo3`. Follow this release's integration instructions and architecture. Inspect the actual layouts, component instances, contracts, media rights and production build. Present a page, component, field and asset mapping with ownership, supported states, native alternatives, dependencies and risks. Wait for approval before writing. Protect existing records and files. Work only in the target.
>
> Implement the approved native layouts, Fluid markup, editable content, navigation and links as applicable. Preserve independent placement, semantic HTML, responsive behaviour, accessibility and JS hooks. Use native fields, FAL and meaningful collections. Keep shared UI partials reusable. Do not copy development tools or add extensions. Show the complete asset preview and stop for explicit token approval. Apply only that exact plan, verify hashes and repeat the preview.
>
> Configure the agreed editorial catalogue and least-privilege roles. Test actual saved values, denied actions, empty, single and multiple slides, sorting with a warm cache, keyboard and touch, responsive visual parity and runtime independence. Report discrepancies and verify recovery including content and media. Stop on conflicts or unapproved decisions. If a check cannot be performed, give the developer exact steps and mark it pending. Do not commit, push or deploy.
