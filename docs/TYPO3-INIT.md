# Initialize and restore a local site

## Before you start

Run from the full exporter checkout with Node.js 24 or later, a running Docker Engine and stable DDEV 1.25.6 or later. PHP and Composer run inside DDEV. Allow access to the DDEV images and Composer package sources or provide a populated cache. Use trusted templates and lockfiles only. Composer plugins run code during installation.

Choose a new directory under an existing parent outside other DDEV projects. Its name becomes the DDEV project name. Use 1–48 lowercase ASCII letters, digits or internal hyphens, starting and ending with a letter or digit. Existing targets, symlinks at the target, registered DDEV collisions and nesting in another DDEV project are rejected. The exporter never installs or upgrades system tools.

## Create a site

**This command writes immediately.** The preview and token protocol applies only to [assets](ASSET-TRANSFER.md).

```sh
node bin/shorty-typo3.js init --target ../demo-typo3
```

1. The CLI checks Docker, DDEV and the chosen path. It copies `resources/typo3-project/`, including the hidden ignore file and license notices, creates `public/` and writes the local DDEV configuration.
2. It starts the project, uses the database connection reported by DDEV, runs Composer without dev packages and checks platform requirements, locked versions and installed versions. A first run resolves transitive dependencies with Composer update.
3. The shell launcher passes credentials via standard input and environment to native `typo3 setup` with Apache and no sample site. A PHP bootstrap inside the generated project uses TYPO3's database connection to insert a single Home page in an **empty** pages table. Its UID must be 1 for the supplied configuration. Do not run these helpers against another site.
4. The CLI refreshes caches, checks the rendered Home heading and Main wrapper, requests the backend and writes `installation.json`. Check the URLs in the JSON output and sign in separately to verify the backend. A successful HTTP request alone does not establish a successful login.

The result is one local Development site with English as the default language (`en_US.UTF-8`), site identifier `main`, site set `local/site-package`, PAGEVIEW, Fluid Styled Content and an empty Main area. No demo records or additional editorial users are created. After agreeing on the content model and page tree, use the [TYPO3 standard profile](TYPO3-STANDARD-PROFILE.md) to plan languages, access and site operations. The developer [configures permissions](EXPORT-RULES.md#editorial-access) in the target. `init` does not apply the profile.

| Component | Target |
|---|---|
| TYPO3 CMS | 14.3.14 |
| Content Blocks | 2.4.10 |
| Local path package | local/site-package 1.0.0, extension key local_site |
| PHP and database | PHP 8.5, MariaDB 10.11 |
| Web server and package manager | Apache-FPM, Composer 2 in DDEV |

Use DDEV's reported local HTTP URLs. The CLI does not establish certificate trust or prepare a production server. The output identifies the local administrator and the path to the generated password. Keep `.local/backend-password` private (file mode 0600, directory 0700). Do not copy passwords, local settings, dumps, logs with local paths, private media or DDEV secrets into Git or prompts. Preserve the generated ignore file. Review any new private paths before committing project sources.

## Repeat the initial installation

Keep the target project's `composer.lock` with the matching site package, Composer definitions and `installation.json`. The latter records the actual versions and the SHA-256 of the lock. A different DDEV image can change runtime patch versions. Pin that environment separately where exact repetition matters.

```sh
node bin/shorty-typo3.js init --target ../demo-repeat \
  --lockfile ../demo-typo3/composer.lock
```

The CLI verifies the supported pins and uses Composer install. It checks the resulting package versions against the lock and requires unchanged lock bytes. Use the same template release, including the local path package. Recheck the new site, independent database and fresh password. This restores the starting environment only.

## Restore an integrated site

1. Use a separate directory and an unused DDEV name. Recover the matching project revision, site configuration, package sources, approved assets and evidence. Restore local configuration privately for the new environment. Check the database destination before starting or importing anything. Never run `init` over an existing directory.
2. Start DDEV for that copy. Run `ddev composer install --no-dev` and `ddev composer check-platform-reqs --no-dev`. Confirm the site package, entry point and generated asset links. Preserve custom project configuration.
3. Restore the matching private database and original media into **only the isolated destination**, or recreate explicitly approved test content and FAL relations using the project's documented fixture. Recheck environment-specific base URLs, storage roots, permissions, document root and routes. Never version a live dump or copied credentials.
4. Check the [Apache rules](#apache-rewrite-file). Verify login, a real subpage, languages, record counts, editing, original files and references, cache behaviour and actual HTTP asset hashes. Compare against the accepted site with no frontend build process running.

## Apache rewrite file

Native setup with `--server-type=apache` normally creates `public/.htaccess`. The public directory is ignored. Restoring Composer packages alone can leave subpages returning 404 even when the root loads.

Keep existing project rules. Restore custom rules from the deployment backup. If the file is absent and standard rules are appropriate, use **Environment → Directory status** to repair the directory structure. Alternatively copy the template from the installed version without replacing an existing file, from the TYPO3 project root.

```sh
cp -n vendor/typo3/cms-install/Resources/Private/FolderStructureTemplateFiles/root-htaccess public/.htaccess
```

Retest a real subpage and `/typo3/`. See [TYPO3 environment checks](https://docs.typo3.org/m/typo3/reference-coreapi/14.3/en-us/Administration/Tools/Environment/Index.html).

## Failure and cleanup

An error after directory creation leaves the partial target for inspection. Note the reported step. In the new project only, inspect `ddev describe` and `ddev logs` where available. Check name, free space, Docker, package access and lock compatibility. Stop that specific project with `ddev stop` if needed. Retry with a fresh name after correcting the cause. Remove a failed directory or volume only after checking its identity, backups and authorization. The initializer never deletes an existing project.

[TYPO3 14.3 quickstart](https://docs.typo3.org/m/typo3/tutorial-getting-started/14.3/en-us/Quickstart/Index.html) · [DDEV configuration](https://docs.ddev.com/en/stable/users/configuration/config/) · [Content Blocks](https://packagist.org/packages/friendsoftypo3/content-blocks#2.4.10)
