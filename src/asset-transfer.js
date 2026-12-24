import fs from 'node:fs';
import path from 'node:path';
import { approvedCommit } from './approved-commit.js';
import { evidencePath, info, lockPath, openRoot, pathKey, read, sha256, validatePath, validateTargets } from './files.js';
import { transferFiles } from './transaction.js';

const digestPattern = /^[a-f0-9]{64}$/u;

function hasKeys(object, keys) {
    return object !== null && typeof object === 'object' && !Array.isArray(object)
        && Object.keys(object).length === keys.length && keys.every(key => Object.hasOwn(object, key));
}

function sorted(assets) {
    return [...assets].sort((a, b) => a.target < b.target ? -1 : a.target > b.target ? 1 : 0);
}

function readEvidence(file) {
    if (!file) return [];

    let object;
    try {
        object = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(file.bytes));
    } catch (error) {
        throw new Error('Invalid JSON in ' + evidencePath, { cause: error });
    }
    if (!hasKeys(object, ['version', 'assets']) || object.version !== 1 || !Array.isArray(object.assets)) {
        throw new Error('Unknown or invalid export evidence format in ' + evidencePath);
    }
    const assets = object.assets.map(asset => {
        if (!hasKeys(asset, ['source', 'target', 'sha256'])
            || typeof asset.sha256 !== 'string' || !digestPattern.test(asset.sha256)) {
            throw new Error('Invalid export evidence entry in ' + evidencePath);
        }
        return { source: validatePath(asset.source), target: validatePath(asset.target, true), sha256: asset.sha256 };
    });
    validateTargets(assets.map(asset => asset.target));
    return assets;
}

function endpoints({ from, target }) {
    return from === undefined ? [target] : [from, target];
}

function analyseMove(sourceRoot, targetRoot, known, { source, from, target }) {
    const previousApproval = known.get(pathKey(from));
    const targetApproval = known.get(pathKey(target));
    const approval = previousApproval ?? targetApproval;
    const reasons = [];
    function inspect(root, relative) {
        try {
            return info(read(root, relative));
        } catch (error) {
            reasons.push(error.message);
        }
    }

    const build = inspect(sourceRoot, source);
    const previous = inspect(targetRoot, from);
    const current = inspect(targetRoot, target);
    if (build === null) reasons.push('Production source is missing');
    if (approval && approval.source !== source) reasons.push('Source path differs from the approved assignment');
    if (build && approval && build.sha256 !== approval.sha256) {
        reasons.push('Production source differs from the approved bytes; a move cannot update content');
    }
    if (previousApproval) {
        if (previous === null) reasons.push('Previously exported target was removed: ' + from);
        if (previous && previous.sha256 !== previousApproval.sha256) {
            reasons.push('Previously exported target was modified: ' + from);
        }
        if (targetApproval) reasons.push('Move destination already has export evidence: ' + target);
        if (current) reasons.push('Move destination already exists: ' + target);
    } else if (!targetApproval) {
        reasons.push('Move source target has no approved export evidence: ' + from);
    } else {
        // A replay can only attest to the complete, verified end state.
        if (previous) reasons.push('Previous move path is still occupied: ' + from);
        if (current === null) reasons.push('Previously exported target was removed: ' + target);
        if (current && current.sha256 !== targetApproval.sha256) {
            reasons.push('Previously exported target was modified: ' + target);
        }
    }

    const entry = {
        source, from, target, action: 'conflict', lastApprovedSha256: approval?.sha256 ?? null,
        build: build ?? null, previous: previous ?? null, current: current ?? null,
    };
    if (reasons.length) return { ...entry, reasons };
    entry.action = previousApproval ? 'move' : 'skip';
    return entry;
}

function analyse(sourceRoot, targetRoot, revision, mappings) {
    const evidence = read(targetRoot, evidencePath);
    const assets = readEvidence(evidence);
    const known = new Map(assets.map(asset => [pathKey(asset.target), asset]));
    const targets = new Set([...known.values()].map(asset => asset.target));
    for (const endpoint of mappings.flatMap(endpoints)) targets.add(endpoint);
    validateTargets([...targets]);
    const baseline = revision && approvedCommit(targetRoot, revision);

    const entries = mappings.map(mapping => {
        if (mapping.from !== undefined) return analyseMove(sourceRoot, targetRoot, known, mapping);
        const { source, target } = mapping;
        const prior = known.get(pathKey(target));
        const entry = { source, target, action: 'conflict', lastApprovedSha256: prior?.sha256 ?? null };
        const reasons = [];
        let sourceFile;
        let targetFile;
        try {
            sourceFile = read(sourceRoot, source);
            if (!sourceFile) reasons.push('Production source is missing');
        } catch (error) {
            reasons.push(error.message);
        }
        try {
            targetFile = read(targetRoot, target);
        } catch (error) {
            reasons.push(error.message);
        }
        entry.build = info(sourceFile ?? null);
        entry.current = info(targetFile ?? null);
        if (prior) {
            if (prior.source !== source) reasons.push('Source path differs from the approved assignment');
            if (targetFile === null) reasons.push('Previously exported target was removed');
            if (targetFile && targetFile.sha256 !== prior.sha256) reasons.push('Previously exported target was modified');
        } else if (targetFile !== undefined) {
            let approved;
            try {
                approved = baseline?.(target);
                entry.lastApprovedSha256 = approved ?? null;
            } catch (error) {
                reasons.push(error.message);
            }
            if (!reasons.length && approved) {
                if (!targetFile) reasons.push('Target from the approved baseline commit was removed');
                else if (targetFile.sha256 !== approved) reasons.push('Target bytes differ from the approved baseline commit');
                else entry.adoptedFrom = revision;
            } else if (!reasons.length && targetFile) {
                reasons.push('Existing target has no approved export evidence');
            }
        }
        if (reasons.length) return { ...entry, reasons };

        const sameContent = sourceFile.sha256 === targetFile?.sha256;
        if (!targetFile) entry.action = 'create';
        else if (!sameContent) entry.action = 'replace';
        else entry.action = prior ? 'skip' : 'adopt';
        return entry;
    });

    const plan = {
        sourceRoot: sourceRoot.path,
        targetRoot: targetRoot.path,
        baselineCommit: revision ?? null,
        evidence: info(evidence),
        entries,
    };
    return { ...plan, token: sha256(JSON.stringify(plan)), assets };
}

function overlaps(a, b) {
    const left = pathKey(a.path);
    const right = pathKey(b.path);
    return (a.dev === b.dev && a.ino === b.ino)
        || left === right || left.startsWith(right + path.sep) || right.startsWith(left + path.sep);
}

export function runTransfer({ source, target, mappings, baselineCommit, token }) {
    if (fs.constants.O_NOFOLLOW === undefined) {
        throw new Error('Asset transfer requires a filesystem with O_NOFOLLOW support');
    }
    const sourceRoot = openRoot(source);
    const targetRoot = openRoot(target);
    if (overlaps(sourceRoot, targetRoot)) throw new Error('Source and target require separate directory trees');
    if (!mappings.length) throw new Error('At least one explicit asset assignment is required');
    const selected = sorted(mappings.map(mapping => ({
        source: validatePath(mapping.source),
        target: validatePath(mapping.target, true),
        ...(mapping.from === undefined ? {} : { from: validatePath(mapping.from, true) }),
    })));
    validateTargets(selected.flatMap(endpoints));

    const buildPlan = () => analyse(sourceRoot, targetRoot, baselineCommit, selected);
    const { assets, ...plan } = buildPlan();
    const lock = path.join(targetRoot.path, lockPath);
    if (fs.lstatSync(lock, { throwIfNoEntry: false })) {
        return {
            ...plan,
            token: null,
            conflicts: true,
            applied: false,
            blockReason: 'Target transfer lock is present: ' + lock + '. Check for an active or interrupted transfer.',
        };
    }
    const conflicts = plan.entries.some(entry => entry.action === 'conflict');
    if (conflicts || token === undefined) return { ...plan, conflicts, applied: false };
    if (!digestPattern.test(token) || token !== plan.token) {
        throw new Error('Preview has changed or approval token is invalid. Run a fresh dry run');
    }
    if (plan.entries.every(entry => entry.action === 'skip')) {
        return { ...plan, conflicts, applied: false };
    }

    function revalidate() {
        if (buildPlan().token !== token) {
            throw new Error('Source, target or export evidence changed after preview');
        }
    }

    function readApprovedSource(entry) {
        const sourceFile = read(sourceRoot, entry.source);
        if (!sourceFile || sourceFile.sha256 !== entry.build.sha256 || sourceFile.mode !== entry.build.mode) {
            throw new Error('Production source changed after preview: ' + entry.source);
        }
        return sourceFile;
    }

    const warnings = transferFiles(targetRoot, () => {
        revalidate();
        const changes = [];
        const updated = new Map(assets.map(asset => [asset.target, asset]));
        for (const entry of plan.entries) {
            if (entry.action === 'skip') continue;
            const sourceFile = readApprovedSource(entry);
            if (entry.action === 'move') updated.delete(entry.from);
            updated.set(entry.target, { source: entry.source, target: entry.target, sha256: sourceFile.sha256 });
            if (entry.action !== 'adopt') {
                changes.push({
                    relative: entry.target,
                    before: entry.current,
                    after: { sha256: sourceFile.sha256, mode: entry.previous?.mode ?? entry.current?.mode ?? 0o644 },
                    bytes: sourceFile.bytes,
                });
            }
            if (entry.action === 'move') {
                changes.push({ relative: entry.from, before: entry.previous, after: null });
            }
        }
        const bytes = Buffer.from(JSON.stringify({ version: 1, assets: sorted(updated.values()) }, null, 2) + '\n');
        changes.push({
            relative: evidencePath,
            verify() {
                for (const entry of plan.entries) {
                    const actual = read(targetRoot, entry.target);
                    if (actual?.sha256 !== entry.build.sha256) {
                        throw new Error('Target bytes changed before recording export evidence: ' + entry.target);
                    }
                    if (entry.from !== undefined) {
                        readApprovedSource(entry);
                        if (read(targetRoot, entry.from) || actual.mode !== (entry.previous ?? entry.current).mode) {
                            throw new Error('Move paths changed before recording export evidence: ' + entry.target);
                        }
                    }
                }
            },
            before: plan.evidence,
            after: { sha256: sha256(bytes), mode: plan.evidence?.mode ?? 0o644 },
            bytes,
        });
        return changes;
    }, revalidate);

    return { ...plan, conflicts, applied: true, warnings };
}
