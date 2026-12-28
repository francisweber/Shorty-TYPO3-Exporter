# TYPO3 standard profile

Use this profile to agree on a finished TYPO3 14.3 website with the people who will edit and operate it. The starting point is a single site with a small team that publishes its own work. [Project initialization](TYPO3-INIT.md) creates a local technical foundation. The developer configures and verifies the editorial environment during [integration](EXPORT-RULES.md). The exporter grants no editorial permissions.

- **Recommended** describes the starting point for a new site.
- **Project decision** identifies a choice to agree with the site owner. Reduce access when responsibilities are narrower.
- **Optional** features need a concrete use case and a maintenance owner. Prefer native capabilities and check which system extensions are available before adding dependencies.

For an existing site, compare this profile with current practice. Preserve accounts, workflows, configuration and content outside the explicitly approved scope. A component or asset update does not authorize applying the profile.

## Roles and permissions

Use native TYPO3 groups for editorial access. Treat the following as a proposed division of work. Record the approved branches, layouts, languages, shared records and folders for each role. A group name alone confers no guarantee about effective rights.

| Role | Recommended responsibilities |
|---|---|
| Editor | Within approved branches, create and edit regular pages, choose approved layouts and maintain navigation, URLs, SEO and page media. Copy, move and delete regular pages where structure permissions allow. Create, edit, copy, reorder, hide and delete content. Publish and schedule work. Manage assigned media, metadata and permitted shared contact details. Restore records within the agreed scope. |
| Managing Editor | In addition to approved Editor rights, handle delegated structural changes, global page areas, shared editorial settings, manual redirects and brand media. Manage originals across uses only with explicit permission. Require separate approval for irreversible operations. |
| Administrator | Manage accounts, groups, permissions, technical page properties, site configuration, storage, mounts, maintenance and exceptional interventions. Reserve System Maintainer access separately for the technical staff who need it. |

Routine editing should work without an administrator account. For example, a team responsible only for copy and images can retain content editing while another group owns page creation and navigation. Account for additive group grants, inherited memberships and individual mount settings. Follow the [native setup and field checks](EXPORT-RULES.md#editorial-access).

### Protect the page structure

Protect the home page, error pages, important system pages, legal notice, privacy policy and other agreed structural nodes. Editors may need to update the content of a protected page without changing its location, layout or technical properties.

- Use [page access and mounts](https://docs.typo3.org/m/typo3/reference-coreapi/14.3/en-us/ApiOverview/Backend/AccessControl/AccessControlOptions/Index.html) together. Assign appropriate ownership and withhold deletion and structural changes on protected nodes. Limit child creation to intended locations.
- A move to another parent needs deletion rights at the source and insertion rights at the destination. Protect ancestors too, or keep fixed nodes out of movable branches. Test the effects on descendants, including copies and recursive deletion, on a disposable tree.
- Check shared records separately. A page mount alone does not establish who may change a global value or replace an original file. Restrict storage access with file mounts and operation rights.
- Sign in with a separate account for each editorial role. Prove permitted and refused actions, including work on another person's records and attempts outside the assigned branch. Reopen records and inspect the resulting site. A hidden control is insufficient evidence of a denied write.

## Pages and components

**Recommended.** A new regular page opens with a usable project layout, shared navigation, footer and assets. Editors can select approved alternatives. Keep technical site flags, TSconfig and cache controls with administrators. Offer only relevant page properties.

Use the [editorial catalogue](EXPORT-RULES.md#editorial-catalogue) across equivalent areas. Keep independent sections sortable and functionally related items together. Preserve content when switching layouts. Check that empty regions collapse and that switching back restores access to their records.

## Publishing and scheduling

**Recommended.** Start new pages and elements hidden. Verify copies separately. A hidden page copy can still contain active elements. Check children, media references, links and anchors before making the copy visible. Confirm that edits to the copy leave the source intact. Check visibility after moves and avoid duplicate HTML IDs.

An edit to live content can appear immediately. For [scheduled visibility](https://docs.typo3.org/m/typo3/tutorial-editors/14.3/en-us/AccessControl/Visibility/Index.html), agree on the time zone, set the start (`starttime`) and optional end (`endtime`), then save the record enabled (`hidden = 0`). A start time does not enable a hidden record. Check parent visibility as well.

Plan to the minute. TYPO3 14.3.14 uses minute precision for access time and cached responses can delay visible changes. Warm the [page cache](https://docs.typo3.org/m/typo3/tutorial-editors/14.3/en-us/Concepts/Cache.html) and check anonymous requests before, during and after the window without clearing it manually. Do not promise publication at an exact second or a fixed maximum delay.

**Project decision.** Agree on any review workflow or time-critical launch separately. Ordinary time restrictions need no custom timer.

## Recycling and history

Use native history and, where available, the [Recycler](https://docs.typo3.org/c/typo3/cms-recycler/14.3/en-us/Introduction/Index.html). Verify which records each role can restore, including changes by others. Limit permanent deletion to expressly authorized staff. Check the actual reach of any module-wide grant.

Before restoring a page, check URL conflicts and redirects. A restored active record may immediately become public. Verify descendants, hidden items, collection order, file references, crops and cached output. Reverting a parent field alone may leave child changes in place. Physically deleted media require a separate backup.

## Backend editing experience

**Recommended.** Make the page layout module easy to reach. Use distinct icons, concise task descriptions and compact previews. Show a title once and add useful context such as a thumbnail, count, selected variant or occupied grid columns. Limit the items shown and make empty elements identifiable and editable. Keep native controls available. Limit routine modules to the page tree and layout, preview, media and personal settings, adding others only for agreed responsibilities.

Use English as the base and fallback for project labels. Agree on additional languages, install the corresponding TYPO3 language packs and maintain project translations in XLIFF. Check the wizard, fields, options, help, collections, layouts and previews when switching personal backend language. Website language and stored content must remain unchanged.

Match the rich text toolbar, allowed markup and frontend rendering. Offer supported paragraphs, subheadings, emphasis, links and lists. Assign the page H1 to one owner. Avoid arbitrary HTML, inline styling and free CSS. Check pasted content, keyboard operation and the saved result.

Compare signed-in previews of hidden or scheduled content with anonymous responses. Additional preview tools are optional. Review their actual permissions before exposing diagnostic functions.

## Media management and FAL

Keep editorial originals in TYPO3's File Abstraction Layer (FAL). Organize files by subject or editorial responsibility. Agree on upload limits, allowed formats and writable folders. Retain the originals and generate responsive derivatives and crops for each use. Keep design resources in the [asset transfer](ASSET-TRANSFER.md).

Editors can upload and organize files in approved folders. Distinguish shared metadata from alternative text, links and crops on individual references. Test changing or removing one reference while another still uses the original.

**Project decision.** Limit global replacement, deletion of unused originals and folder deletion to delegated staff. Check all uses, including those outside the editor's page tree, before replacing or deleting a file. Verify name collisions and denied operations with actual accounts. Do not rely on the interface to protect every referenced file.

## Global company information

Give each repeated value one editorial owner and one source. For a single company, a dedicated tab on the site root can hold contact details, opening hours and notices. Use FAL for brand media. Keep credentials and technical settings out of editorial fields.

**Project decision.** Editing root fields requires appropriate write access. Verify which other properties become editable there. If the root must remain locked, consider a separate record in a restricted system folder. Give shared navigation, footer structure and brand assets their own explicit permissions.

Use a site package data processor when shared values need to reach several Fluid templates. Check cache invalidation on all affected pages. Prefer reusable contact sections and native links. When details change, check manually entered text and link targets, including telephone and email links in child records.

## SEO and social sharing

Map the approved [Shorty metadata](https://github.com/francisweber/Shorty-Core/blob/157bb20c1d3f5deb50ed2d20020a47b681655302/docs/04-data-and-rendering.md#optional-seo-and-open-graph-metadata) to [native SEO features](https://docs.typo3.org/m/typo3/reference-coreapi/14.3/en-us/ApiOverview/Seo/Index.html). Agree on title, description and sharing-image fallbacks. Check one canonical URL where appropriate, language variants, robots directives, public image URLs, rights and sitemap membership against the actual routes. Avoid duplicate tags from the site package and TYPO3.

**Optional.** Where URLs can change, agree on [redirect handling](https://docs.typo3.org/c/typo3/cms-redirects/14.3/en-us/Setup/Index.html). Check the intended status, descendant paths, existing redirects, chains and loops. Test the scope of manual redirect rights independently of page editing.

## Error pages

A complete site should provide an editable 404 page in its normal design with a useful way back home. Follow the [layout and routing instructions](EXPORT-RULES.md#layouts-and-navigation). Request an unknown nested URL at the actual deployment path. Verify HTTP 404, the original address, language, working links, media and styles. A successful visit to the error page itself cannot prove this.

Where protected content exists, agree on a 403 response. Arrange a safe server-error fallback with the host for failures outside normal page rendering. Keep technical details private.

## Environments and approval

| Stage | What to verify |
|---|---|
| Local development | Keep access private, prevent indexing and capture outbound mail. Use development diagnostics only where appropriate. |
| Review or staging | Restrict access independently of indexing rules. Match production caching and asset delivery where feasible. Test editing, public responses and recovery before approval. |
| Production | Confirm the domain, HTTPS, site base, error handling, intended indexing, email delivery, cache behaviour and monitoring. Disable public debugging and remove test accounts. Deploy only after explicit approval. |

Use [personal accounts](https://docs.typo3.org/m/typo3/reference-coreapi/14.3/en-us/Security/GuidelinesEditors/Index.html) and agree on password policy, multi-factor authentication, security headers and incident ownership. Protect installation tools, private files and backups. Keep secrets outside Git and public reports.

## Performance and quality

Follow the [Core measurement procedure](https://github.com/francisweber/Shorty-Core/blob/157bb20c1d3f5deb50ed2d20020a47b681655302/CONVENTIONS.md#performance-and-quality-acceptance) for representative pages. Compare the approved production frontend with TYPO3 under comparable device, network and cache conditions. Keep staging protection in place. Record deviations and investigate regressions. Scores guide review and cannot establish accessibility on their own.

Check FAL image sizes and formats, fonts, requests before and after interaction, duplicate assets, compression and warm HTML after asset updates. Confirm actual response bytes and URLs. Include keyboard, responsive and manual accessibility checks in [acceptance](EXPORT-RULES.md#acceptance).

## Handover and operations

Record the supported TYPO3 and PHP versions, Composer lockfile, required extensions, host requirements and current security review. A reproducible version pin alone cannot establish production readiness. Assign responsibility for updates, monitoring, backups, retention, recovery and deployment.

**Optional.** Have the technical operator assess scheduled maintenance jobs. Avoid blanket cache flushes and automatic deletion of editorial originals. The exporter provides no ongoing maintenance or deployment service.

## Recovery and maintainability

Keep a consistent recovery set covering the database, original media, site package, configuration, approved assets and transfer evidence. Secure environment secrets separately. Rehearse [restoration in an isolated installation](TYPO3-INIT.md#restore-an-integrated-site), including publication paths and web server routing. Verify relations, crops, ordering, permissions and asset hashes. Document rollback and repeat relevant checks after upgrades.
