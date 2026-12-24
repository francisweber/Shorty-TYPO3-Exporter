# Preview, approve and recover asset transfers

Use the complete checkout with Node.js 24+ on a filesystem supporting regular-file hard links and `O_NOFOLLOW`. Use a trusted local workspace. The CLI uses Node built-ins. Only historical adoption needs a local Git repository and Git executable. No AI service is involved.

## Preview and approve

Build in Shorty with `npm exec -- shorty build --component-css`. From the exporter root, name two existing, disjoint directories and at least one pair of relative paths. For example, to review one file from the [demo](QUICKSTART.md#transfer-the-five-files) run the following command.

```sh
node bin/shorty-typo3.js assets --source ../demo/dist --target ../demo-typo3 \
  --asset assets/component-button.css packages/site-package/Resources/Public/Shorty/component-button.css
```

Repeat `--asset` and/or `--move` in a single batch to cover the full release set. Selection is explicit. Paths not selected are retained and their files are not audited. Never infer a full audit from a subset of skips.

| Action | Meaning |
|---|---|
| `create` | New assignment and free destination |
| `replace` | New production bytes, destination still matches the approved state |
| `adopt` | Existing matching bytes verified against an approved Git baseline |
| `move` | Same production path and bytes, explicitly relocated target |
| `skip` | Requested state already present and verified |
| `conflict` | Unsafe or unknown file state. Inspect the reasons and stop the batch. |

The default preview is read-only. Save the approved JSON outside the target, privately. Check roots, assignments, actions, hashes, modes, evidence, conflicts and any block reason. Require a conflict-free plan, a usable token and explicit approval. A hash binds the plan to file states. It does not establish a person's authority. Repeat the same command with `--apply <approved-token>`, substituting the actual token. Never approve a refreshed preview automatically.

Exit 0 means successful preview or transfer. Exit 2 reports conflicts or a lock. Exit 1 indicates an invalid request, stale approval or technical failure. Inspect warnings even after success. Verify each target against its source and evidence. Repeat the full preview and require only skips. An all-skip run leaves evidence unchanged. Check public HTTP bytes, registrations, links and caches separately. With a warm page cache a direct request can return new CSS bytes under the previous versioned URL. Compare the URL in the rendered page before and after the transfer. When it stays stale, refresh the affected page cache in TYPO3 and verify the new URL and response again.

## Adopt existing files

For a target with no evidence, supply `--baseline-commit <full-lowercase-commit-id>` only after a developer has verified that an available commit of the target Git root proves the original assignment. The CLI compares the regular Git blob at the exact path with today's target bytes. A match permits adoption or immediate replacement with updated build bytes. A changed or missing known target or historical symlink blocks the batch, even with a clean working tree. A path absent from both commit and working tree may be created. An existing unknown file is protected even when identical to the build. Current hashes alone cannot establish provenance.

## Move a recorded asset

For example, after a design becomes the responsibility of a native type, preview a target relocation with the following command. This is a separate scenario after the initial transfer.

```sh
node bin/shorty-typo3.js assets --source ../demo/dist --target ../demo-typo3 \
  --move assets/component-slider.css \
    packages/site-package/ContentBlocks/ContentElements/slider/assets/component-slider.css \
    packages/site-package/Resources/Public/Shorty/component-slider.css
```

The previous target must be recorded with this source. Previous bytes, build bytes and evidence must agree. The new path must be safe and unoccupied, including in the evidence. A baseline cannot authorize a move. Review `from`, `previous` (old digest and mode), `target`, `current` (normally null), `build` and `evidence`. Coordinate registration, native asset publication and caches separately.

The CLI publishes the new file with the old mode, removes the protected old path and replaces the assignment. Repeating the same move previews a skip only if the old file and entry are gone and the new state matches. For a reversal swap the targets and request fresh approval. Separate content changes into a different reviewed batch.

Changing the source identity is unsupported. Changing both paths can only create a separate assignment at a free destination. The historical file and evidence remain. If removal is required, stop for a separate decision. Never edit evidence to simulate a move.

## Evidence and safeguards

`.shorty-asset-export.json` in the TYPO3 project root uses version 1 and a target-sorted array. This example shows a single assignment from the two-slide build. Always verify against the actual build.

```json
{
  "version": 1,
  "assets": [
    {
      "source": "assets/component-button.css",
      "target": "packages/site-package/Resources/Public/Shorty/component-button.css",
      "sha256": "bba5f958473ee3243c1fb5c812fa1773d224276dd557a41e5df2ef44443486d9"
    }
  ]
}
```

Keep evidence under review with the approved files. It is unsigned. The CLI cannot detect a forged history solely from this file. Keep the approved baseline and backups separate.

- Use slash-separated NFC paths. Invalid evidence, traversal, reserved paths, symlinks, non-files, duplicated or overlapping targets, case collisions and generated TYPO3 paths such as `public/_assets` and `Resources/Public/ContentBlocks` are rejected. Missing sources never trigger deletions.
- A conflict prevents writes for the whole batch. A stale token requires a fresh preview. The CLI rechecks the plan under the target lock and after staging, then verifies published bytes before recording evidence last.
- Temporary sibling directories retain previous files via hard links. New files are created exclusively. Detected write failures trigger reverse-order rollback. The lock coordinates exporter runs only. Exclude concurrent edits and untrusted writers. No multi-file power-loss atomicity is promised.

## Recover after interruption

1. Confirm the original process has stopped. Leave `.shorty-asset-transfer.lock` in place. Preview the same assignments. A lock blocks writes and returns `blockReason`, null token and exit 2. Invalid evidence can abort earlier. Do not retry an old approval.
2. Secure a separate backup of targets, evidence and all relevant `.shorty-asset-stage-*` directories, including both parents for moves. Compare `original` and `incoming`, where present, with the saved preview by path, SHA-256 and mode. Use `current` for pre-transfer targets, `previous` for a move's prior file, `build` for incoming bytes and `evidence.sha256` for the previous evidence. Inspect only existing paths.

   ```sh
   git status --short --untracked-files=all
   find . -type d -name '.shorty-asset-stage-*' -prune -print
   shasum -a 256 .shorty-asset-export.json
   ```

3. Keep a completed state only if the new evidence, all selected paths, hashes and modes match the approved result. For a move the old path and entry must both be absent.
4. Otherwise restore the entire last approved state from verified originals, an identified backup or an approved revision. Check any surviving old path first. Restore a missing move source at its former target with the approved mode. Restore previous evidence or its verified absence. Remove only files demonstrably created by this transfer at previously free paths whose hashes and modes still match. If anything is ambiguous retain the backup and lock and stop.
5. Check every affected path and evidence entry again. Clear only positively identified staging directories and empty directories created by this run. Remove the empty lock last with `rmdir .shorty-asset-transfer.lock`. Repeat the full preview before any new approval.

## Implementation and tests

The entry point is `bin/shorty-typo3.js`. Planning and evidence live in `src/asset-transfer.js`, file checks in `src/files.js`, historical verification in `src/approved-commit.js` and publication in `src/transaction.js`. See `test/asset-transfer.test.js` for real temporary Git histories, stale approvals, blocked paths, write failures, reversals and forced process interruption.
