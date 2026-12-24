import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { runTransfer } from '../src/asset-transfer.js';
import { evidencePath, sha256 } from '../src/files.js';

const css = { source: 'assets/component-text-image.css', target: 'site/text-media.css' };
const second = { source: 'assets/component-slider.css', target: 'site/slider.css' };
const third = { source: 'assets/base.css', target: 'new/folder/base.css' };
const move = { source: css.source, from: css.target, target: 'shared/styles/text-media.css' };
const original = '.text-image{max-inline-size:55ch}\n';
const update = '.text-image{max-inline-size:54ch}\n';
const foreign = '.text-image{max-inline-size:53ch}\n';
const cli = fileURLToPath(new URL('../bin/shorty-typo3.js', import.meta.url));

function fixture(t) {
    const root = fs.mkdtempSync(path.join(fs.realpathSync(os.tmpdir()), 'shorty-assets-test-'));
    t.after(() => fs.rmSync(root, { recursive: true, force: true }));
    const source = path.join(root, 'dist');
    const target = path.join(root, 'typo3');
    fs.mkdirSync(source);
    fs.mkdirSync(target);
    const options = { source, target, mappings: [css] };
    const plan = overrides => runTransfer({ ...options, ...overrides });
    const asset = (mapping, data) => put(source, mapping.source, data);
    asset(css, original);
    return { root, source, target, options, plan, asset };
}

function put(root, relative, bytes) {
    const destination = path.join(root, relative);
    fs.mkdirSync(path.dirname(destination), { recursive: true });
    fs.writeFileSync(destination, bytes);
    return destination;
}

function contents(root, relative) {
    return fs.readFileSync(path.join(root, relative), 'utf8');
}

function manifest(root) {
    return JSON.parse(contents(root, evidencePath));
}

function apply(project, overrides = {}) {
    const preview = project.plan(overrides);
    assert.equal(preview.conflicts, false);
    return project.plan({ ...overrides, token: preview.token });
}

function assertNoTemporaryFiles(root) {
    const entries = fs.readdirSync(root, { recursive: true });
    assert.ok(entries.every(file => !file.includes('.shorty-asset-stage-')
        && !file.includes('.shorty-asset-transfer.lock')), entries.join(', '));
}

function git(root, ...args) {
    const env = Object.fromEntries(Object.entries(process.env).filter(([key]) => !key.startsWith('GIT_')));
    return execFileSync('git', [
        '-C', root, '-c', 'user.name=Asset Test', '-c', 'user.email=asset-test@example.invalid',
        '-c', 'core.hooksPath=/dev/null', '-c', 'commit.gpgSign=false', ...args,
    ], { env, stdio: ['ignore', 'pipe', 'pipe'] }).toString().trim();
}

function commit(root, message) {
    git(root, 'add', '--all');
    git(root, 'commit', '-m', message);
    return git(root, 'rev-parse', 'HEAD');
}

test('CLI defaults to read-only, writes new assets only with the preview token, then skips identical runs', t => {
    const project = fixture(t);
    const args = ['assets', '--source', project.source, '--target', project.target,
        '--asset', css.source, css.target];
    const run = (...extra) => spawnSync(process.execPath, [cli, ...args, ...extra], { encoding: 'utf8' });
    const initial = run();
    assert.equal(initial.status, 0, initial.stderr);
    const preview = JSON.parse(initial.stdout);
    assert.equal(preview.entries[0].action, 'create');
    assert.deepEqual(fs.readdirSync(project.target), []);
    assert.equal(run('--apply').status, 1);
    assert.equal(run('--apply', '0'.repeat(64)).status, 1);
    assert.deepEqual(fs.readdirSync(project.target), []);
    const approved = run('--apply', preview.token);
    assert.equal(approved.status, 0, approved.stderr);
    assert.equal(JSON.parse(approved.stdout).applied, true);
    assert.equal(contents(project.target, css.target), original);
    const evidence = fs.statSync(path.join(project.target, evidencePath), { bigint: true });
    const noChange = JSON.parse(run().stdout);
    assert.equal(noChange.entries[0].action, 'skip');
    assert.equal(JSON.parse(run('--apply', noChange.token).stdout).applied, false);
    assert.equal(fs.statSync(path.join(project.target, evidencePath), { bigint: true }).mtimeNs, evidence.mtimeNs);
    assert.deepEqual(manifest(project.target), { version: 1, assets: [{ ...css, sha256: sha256(original) }] });
    assertNoTemporaryFiles(project.target);
});

test('updates bytes and evidence, preserves target permissions and leaves unselected files alone', t => {
    const project = fixture(t);
    project.asset(second, 'original slider');
    apply(project, { mappings: [css, second] });
    fs.chmodSync(path.join(project.target, css.target), 0o640);
    project.asset(css, update);
    assert.equal(project.plan().entries[0].action, 'replace');
    assert.equal(apply(project).applied, true);
    assert.equal(contents(project.target, css.target), update);
    assert.equal(contents(project.target, second.target), 'original slider');
    assert.equal(fs.statSync(path.join(project.target, css.target)).mode & 0o777, 0o640);
    assert.equal(manifest(project.target).assets.find(asset => asset.target === css.target).sha256, sha256(update));
});

test('blocks a whole batch on an edited target and preserves its bytes and evidence', t => {
    const project = fixture(t);
    apply(project);
    project.asset(second, 'new slider');
    project.asset(css, update);
    put(project.target, css.target, foreign);
    const before = contents(project.target, evidencePath);
    const request = { mappings: [css, second] };
    const preview = project.plan(request);
    assert.equal(preview.conflicts, true);
    assert.equal(preview.entries.find(entry => entry.target === css.target).action, 'conflict');
    assert.equal(preview.entries.find(entry => entry.target === second.target).action, 'create');
    assert.equal(project.plan({ ...request, token: preview.token }).applied, false);
    assert.equal(contents(project.target, css.target), foreign);
    assert.equal(contents(project.target, evidencePath), before);
    assert.equal(fs.existsSync(path.join(project.target, second.target)), false);
});

for (const removed of [false, true]) {
    test('detects an already committed ' + (removed ? 'deletion' : 'edit') + ' with clean Git status', t => {
        const project = fixture(t);
        git(project.target, 'init');
        apply(project);
        commit(project.target, 'approved export');
        if (removed) fs.unlinkSync(path.join(project.target, css.target));
        else put(project.target, css.target, foreign);
        commit(project.target, 'local TYPO3 change');
        assert.equal(git(project.target, 'status', '--porcelain'), '');
        project.asset(css, update);
        const preview = project.plan();
        assert.match(preview.entries[0].reasons[0], removed ? /removed/u : /modified/u);
        assert.equal(project.plan({ token: preview.token }).applied, false);
    });
}

test('keeps deleted targets absent and leaves existing targets alone when the build asset is missing', t => {
    const project = fixture(t);
    apply(project);
    const before = contents(project.target, evidencePath);
    const target = path.join(project.target, css.target);
    const source = path.join(project.source, css.source);
    fs.unlinkSync(source);
    let preview = project.plan();
    assert.match(preview.entries[0].reasons[0], /missing/u);
    assert.equal(project.plan({ token: preview.token }).applied, false);
    assert.equal(contents(project.target, css.target), original);
    project.asset(css, update);
    fs.unlinkSync(target);
    preview = project.plan();
    assert.match(preview.entries[0].reasons[0], /removed/u);
    assert.equal(project.plan({ token: preview.token }).applied, false);
    assert.equal(fs.existsSync(target), false);
    assert.equal(contents(project.target, evidencePath), before);
});

test('does not adopt an unknown target even when it is byte-identical to the build', t => {
    const project = fixture(t);
    put(project.target, css.target, original);
    const preview = project.plan();
    assert.match(preview.entries[0].reasons[0], /no approved/u);
    assert.equal(project.plan({ token: preview.token }).applied, false);
    assert.equal(contents(project.target, css.target), original);
    assert.equal(fs.existsSync(path.join(project.target, evidencePath)), false);
    const result = spawnSync(process.execPath, [cli, 'assets', '--source', project.source, '--target', project.target,
        '--asset', css.source, css.target], { encoding: 'utf8' });
    assert.equal(result.status, 2, result.stderr);
    assert.equal(JSON.parse(result.stdout).conflicts, true);
});

test('verifies initial evidence against a specifically supplied local Git blob, even with a newer HEAD', t => {
    const project = fixture(t);
    git(project.target, 'init');
    put(project.target, css.target, original);
    const baselineCommit = commit(project.target, 'approved CSS transfer');
    put(project.target, 'README.md', 'independent update\n');
    commit(project.target, 'newer head');
    assert.throws(() => project.plan({ baselineCommit: 'HEAD' }), /full lowercase/u);
    assert.throws(() => project.plan({ baselineCommit: 'a'.repeat(baselineCommit.length) }), /Cannot verify/u);
    assert.equal(project.plan({ baselineCommit }).entries[0].action, 'adopt');
    const before = fs.statSync(path.join(project.target, css.target), { bigint: true });
    apply(project, { baselineCommit });
    assert.equal(manifest(project.target).assets[0].sha256, sha256(original));
    assert.equal(fs.statSync(path.join(project.target, css.target), { bigint: true }).mtimeNs, before.mtimeNs);
    assert.equal(project.plan().entries[0].action, 'skip');
    assert.equal(contents(project.target, 'README.md'), 'independent update\n');
});

test('can apply new build bytes immediately after checking the historical baseline', t => {
    const project = fixture(t);
    git(project.target, 'init');
    put(project.target, css.target, original);
    const baselineCommit = commit(project.target, 'approved CSS transfer');
    project.asset(css, update);
    const entry = project.plan({ baselineCommit }).entries[0];
    assert.equal(entry.action, 'replace');
    assert.equal(entry.adoptedFrom, baselineCommit);
    assert.equal(apply(project, { baselineCommit }).applied, true);
    assert.equal(contents(project.target, css.target), update);
    assert.equal(project.plan().entries[0].action, 'skip');
});

test('does not initialize evidence from a commit with the wrong bytes, a missing path or a symlink', t => {
    const project = fixture(t);
    git(project.target, 'init');
    put(project.target, 'other.css', original);
    let baselineCommit = commit(project.target, 'no target yet');
    const target = put(project.target, css.target, original);
    assert.match(project.plan({ baselineCommit }).entries[0].reasons[0], /no approved/u);
    fs.unlinkSync(target);
    fs.symlinkSync('../other.css', target);
    baselineCommit = commit(project.target, 'historical link');
    fs.unlinkSync(target);
    put(project.target, css.target, original);
    assert.match(project.plan({ baselineCommit }).entries[0].reasons[0], /No regular file/u);
    baselineCommit = commit(project.target, 'approved CSS');
    project.asset(css, update);
    put(project.target, css.target, update);
    assert.match(project.plan({ baselineCommit }).entries[0].reasons[0], /differ/u);
    assert.equal(fs.existsSync(path.join(project.target, evidencePath)), false);
});

test('a known baseline deletion is blocked while a genuinely new asset remains eligible', t => {
    const project = fixture(t);
    git(project.target, 'init');
    const target = put(project.target, css.target, original);
    const baselineCommit = commit(project.target, 'approved CSS transfer');
    fs.unlinkSync(target);
    commit(project.target, 'later deletion');
    assert.equal(git(project.target, 'status', '--porcelain'), '');
    project.asset(second, 'slider');
    const preview = project.plan({ baselineCommit, mappings: [css, second] });
    assert.equal(preview.conflicts, true);
    assert.equal(preview.entries.find(entry => entry.target === second.target).action, 'create');
    assert.match(preview.entries.find(entry => entry.target === css.target).reasons[0], /removed/u);
    assert.equal(fs.existsSync(target), false);
});

test('rejects unknown, invalid and ambiguous evidence', t => {
    const project = fixture(t);
    const valid = { ...css, sha256: sha256(original) };
    for (const [file, message] of [
        ['{ broken', /Invalid JSON/u],
        [JSON.stringify({ version: 2, assets: [] }), /Unknown or invalid/u],
        [JSON.stringify({ version: 1, assets: [{ ...valid, sha256: 'bogus' }] }), /Invalid export evidence entry/u],
        [JSON.stringify({ version: 1, assets: [{ ...valid, source: '../unsafe' }] }), /Unsafe/u],
        [JSON.stringify({ version: 1, assets: [valid, { ...valid }] }), /Duplicate target/u],
    ]) {
        put(project.target, evidencePath, file);
        assert.throws(() => project.plan(), message);
        assert.equal(contents(project.target, evidencePath), file);
    }
});

test('refuses to take over an existing target by changing its source mapping', t => {
    const project = fixture(t);
    apply(project);
    project.asset(second, update);
    const preview = project.plan({ mappings: [{ ...css, source: second.source }] });
    assert.match(preview.entries[0].reasons[0], /differs from the approved assignment/u);
    assert.equal(contents(project.target, css.target), original);
});

test('preview tokens are deterministic across argument order and stale after a source edit', t => {
    const project = fixture(t);
    project.asset(second, 'slider');
    const preview = project.plan({ mappings: [css, second] });
    assert.deepEqual(project.plan({ mappings: [second, css] }), preview);
    project.asset(css, update);
    assert.throws(() => project.plan({ mappings: [css, second], token: preview.token }), /Preview has changed/u);
    assert.deepEqual(fs.readdirSync(project.target), []);
});

test('rejects an old approval after a target or unrelated export evidence edit', t => {
    const project = fixture(t);
    apply(project);
    project.asset(css, update);
    const preview = project.plan();
    put(project.target, css.target, foreign);
    assert.equal(project.plan({ token: preview.token }).conflicts, true);
    assert.equal(contents(project.target, css.target), foreign);
    put(project.target, css.target, original);
    put(project.target, evidencePath, contents(project.target, evidencePath) + '\n');
    assert.throws(() => project.plan({ token: preview.token }), /Preview has changed/u);
    assert.equal(contents(project.target, css.target), original);
});

test('validates paths, disjoint roots and duplicate or overlapping destination names', t => {
    const project = fixture(t);
    for (const invalid of ['../leak.css', 'assets/../file.css', '/etc/file.css', 'C:\\file.css', 'a//file.css',
        'a/./file.css', 'a\\file.css', '.git/config', '.shorty-asset-export.json', 'a/PRN.css', 'a.css\0']) {
        assert.throws(() => project.plan({ mappings: [{ ...css, source: invalid }] }), /path/u);
        assert.throws(() => project.plan({ mappings: [{ ...css, target: invalid }] }), /path/u);
    }
    for (const generated of ['public/_assets/hash/file.css', 'site/Resources/Public/ContentBlocks/local/slider/file.css']) {
        assert.throws(() => project.plan({ mappings: [{ ...css, target: generated }] }), /Generated/u);
    }
    for (const duplicate of [css.target, css.target.toUpperCase()]) {
        assert.throws(() => project.plan({ mappings: [css, { ...second, target: duplicate }] }), /Duplicate/u);
    }
    assert.throws(() => project.plan({ mappings: [css, { ...second, target: css.target + '/child.css' }] }), /Overlapping/u);
    fs.mkdirSync(path.join(project.source, 'nested'));
    assert.throws(() => project.plan({ target: path.join(project.source, 'nested') }), /separate/u);
    assert.deepEqual(fs.readdirSync(project.target), []);
});

test('rejects symlinks at source, target, evidence, and directory boundaries', t => {
    const project = fixture(t);
    const outside = put(project.root, 'outside/style.css', foreign);
    const source = path.join(project.source, 'link.css');
    fs.symlinkSync(outside, source);
    assert.equal(project.plan({ mappings: [{ ...css, source: 'link.css' }] }).conflicts, true);
    fs.symlinkSync(path.dirname(outside), path.join(project.source, 'vfs'));
    assert.equal(project.plan({ mappings: [{ ...css, source: 'vfs/style.css' }] }).conflicts, true);
    fs.symlinkSync(path.dirname(outside), path.join(project.target, 'site'));
    assert.equal(project.plan().conflicts, true);
    fs.unlinkSync(path.join(project.target, 'site'));
    fs.mkdirSync(path.join(project.target, 'site'));
    const target = path.join(project.target, css.target);
    fs.symlinkSync(outside, target);
    assert.equal(project.plan().conflicts, true);
    fs.unlinkSync(target);
    fs.symlinkSync(path.join(project.target, 'missing.css'), target);
    assert.equal(project.plan().conflicts, true);
    fs.symlinkSync(outside, path.join(project.target, evidencePath));
    assert.throws(() => project.plan(), /link/u);
    fs.symlinkSync(project.target, path.join(project.root, 'target-link'));
    assert.throws(() => project.plan({ target: path.join(project.root, 'target-link') }), /real directory/u);
    assert.equal(fs.readFileSync(outside, 'utf8'), foreign);
});

test('rechecks all source bytes after staging and before publishing', t => {
    const project = fixture(t);
    project.asset(third, 'base');
    const request = { mappings: [css, third] };
    const preview = project.plan(request);
    const mkdtemp = fs.mkdtempSync;
    t.mock.method(fs, 'mkdtempSync', prefix => {
        project.asset(css, update);
        return mkdtemp(prefix);
    });
    assert.throws(() => project.plan({ ...request, token: preview.token }), /changed after preview/u);
    assert.deepEqual(fs.readdirSync(project.target), []);
});

test('an existing lock blocks dry-run approval and all writes, even for an unchanged selection', t => {
    const project = fixture(t);
    apply(project);
    project.asset(second, 'new slider');
    const changed = { mappings: [css, second] };
    const approved = project.plan(changed);
    const unchanged = project.plan();
    const lock = path.join(project.target, '.shorty-asset-transfer.lock');
    fs.mkdirSync(lock);
    const evidence = contents(project.target, evidencePath);

    t.mock.method(fs, 'mkdirSync', () => assert.fail('A blocked run attempted to create a directory'));
    for (const [options, preview, actions] of [[changed, approved, ['create', 'skip']], [{}, unchanged, ['skip']]]) {
        const blocked = project.plan(options);
        assert.equal(blocked.conflicts, true);
        assert.equal(blocked.token, null);
        assert.equal(blocked.applied, false);
        assert.match(blocked.blockReason, /Target transfer lock is present/u);
        assert.deepEqual(blocked.entries.map(entry => entry.action), actions);
        assert.deepEqual(project.plan({ ...options, token: preview.token }), blocked);
    }
    assert.equal(contents(project.target, evidencePath), evidence);
    assert.deepEqual(fs.readdirSync(path.join(project.target, 'site')), ['text-media.css']);
    assert.ok(fs.statSync(lock).isDirectory());
});

test('rolls back earlier replacements when a later asset publication fails', t => {
    const project = fixture(t);
    project.asset(second, 'slider original');
    const request = { mappings: [css, second] };
    apply(project, request);
    const before = contents(project.target, evidencePath);
    project.asset(second, 'slider update');
    project.asset(css, update);
    const preview = project.plan(request);
    const rename = fs.renameSync;
    const failAt = path.join(project.target, css.target);
    t.mock.method(fs, 'renameSync', (from, to) => {
        if (from.endsWith('/incoming') && to === failAt) {
            assert.equal(contents(project.target, second.target), 'slider update');
            throw new Error('injected later asset publication failure');
        }
        return rename(from, to);
    });
    assert.throws(() => project.plan({ ...request, token: preview.token }), /injected later/u);
    assert.equal(contents(project.target, css.target), original);
    assert.equal(contents(project.target, second.target), 'slider original');
    assert.equal(contents(project.target, evidencePath), before);
    assertNoTemporaryFiles(project.target);
});

test('rolls back replacements, new files and new directories when final evidence publication fails', t => {
    const project = fixture(t);
    apply(project);
    const before = contents(project.target, evidencePath);
    project.asset(css, update);
    project.asset(third, 'new base');
    const request = { mappings: [css, third] };
    const preview = project.plan(request);
    const rename = fs.renameSync;
    t.mock.method(fs, 'renameSync', (from, to) => {
        if (from.endsWith('/incoming') && to === path.join(project.target, evidencePath)) {
            assert.equal(contents(project.target, css.target), update);
            assert.equal(contents(project.target, third.target), 'new base');
            throw new Error('injected evidence write failure');
        }
        return rename(from, to);
    });
    assert.throws(() => project.plan({ ...request, token: preview.token }), /injected evidence/u);
    assert.equal(contents(project.target, evidencePath), before);
    assert.equal(contents(project.target, css.target), original);
    assert.equal(fs.existsSync(path.join(project.target, 'new')), false);
    assertNoTemporaryFiles(project.target);
});

test('a staging write failure leaves no files, evidence or newly created target directories', t => {
    const project = fixture(t);
    project.asset(third, 'new base');
    const request = { mappings: [css, third] };
    const preview = project.plan(request);
    const write = fs.writeFileSync;
    t.mock.method(fs, 'writeFileSync', (file, bytes, options) => {
        if (file.endsWith('/incoming') && file.includes('/new/folder/')) {
            write(file, 'partially staged', options);
            throw new Error('injected staging write failure');
        }
        return write(file, bytes, options);
    });
    assert.throws(() => project.plan({ ...request, token: preview.token }), /injected staging/u);
    assert.deepEqual(fs.readdirSync(project.target), []);
});

test('CLI previews a move without writes, moves byte-for-byte, and skips a verified replay', t => {
    const project = fixture(t);
    apply(project);
    const from = path.join(project.target, move.from);
    const to = path.join(project.target, move.target);
    const evidence = path.join(project.target, evidencePath);
    fs.chmodSync(from, 0o640);
    const before = contents(project.target, evidencePath);
    const stamp = fs.statSync(evidence, { bigint: true }).mtimeNs;
    const args = ['assets', '--source', project.source, '--target', project.target,
        '--move', move.source, move.from, move.target];
    const run = (...extra) => spawnSync(process.execPath, [cli, ...args, ...extra], { encoding: 'utf8' });

    const initial = run();
    assert.equal(initial.status, 0, initial.stderr);
    assert.equal(run().stdout, initial.stdout);
    const preview = JSON.parse(initial.stdout);
    const entry = preview.entries[0];
    assert.equal(entry.action, 'move');
    assert.equal(entry.from, move.from);
    assert.equal(entry.target, move.target);
    assert.deepEqual(entry.previous, { sha256: sha256(original), mode: 0o640 });
    assert.equal(entry.current, null);
    assert.equal(entry.build.sha256, entry.previous.sha256);
    assert.equal(contents(project.target, move.from), original);
    assert.equal(contents(project.target, evidencePath), before);
    assert.equal(fs.statSync(evidence, { bigint: true }).mtimeNs, stamp);
    assert.equal(fs.existsSync(path.join(project.target, 'shared')), false);
    const incomplete = spawnSync(process.execPath, [cli, ...args.slice(0, -1)], { encoding: 'utf8' });
    assert.equal(incomplete.status, 1);
    assert.match(incomplete.stderr, /Missing argument for --move/u);
    assertNoTemporaryFiles(project.target);

    const approved = run('--apply', preview.token);
    assert.equal(approved.status, 0, approved.stderr);
    assert.equal(JSON.parse(approved.stdout).applied, true);
    assert.equal(fs.existsSync(from), false);
    assert.deepEqual(fs.readFileSync(to), fs.readFileSync(path.join(project.source, move.source)));
    assert.equal(fs.statSync(to).mode & 0o777, 0o640);
    assert.deepEqual(manifest(project.target), { version: 1, assets: [
        { source: move.source, target: move.target, sha256: sha256(original) },
    ] });
    assertNoTemporaryFiles(project.target);

    const after = fs.statSync(evidence, { bigint: true }).mtimeNs;
    const replay = JSON.parse(run().stdout);
    assert.equal(replay.entries[0].action, 'skip');
    assert.equal(replay.entries[0].from, move.from);
    assert.equal(run('--apply', preview.token).status, 1);
    assert.equal(JSON.parse(run('--apply', replay.token).stdout).applied, false);
    assert.equal(fs.statSync(evidence, { bigint: true }).mtimeNs, after);
    assert.equal(project.plan({ mappings: [{ source: move.source, target: move.target }] }).entries[0].action, 'skip');
});

test('move approval binds both paths, file modes, and the complete export evidence', t => {
    const project = fixture(t);
    apply(project);
    const request = { mappings: [move] };
    const { token } = project.plan(request);
    assert.throws(() => project.plan({ mappings: [{ ...move, target: 'other.css' }], token }), /Preview has changed/u);
    const old = path.join(project.target, move.from);
    fs.chmodSync(old, 0o600);
    assert.throws(() => project.plan({ ...request, token }), /Preview has changed/u);
    fs.chmodSync(old, 0o644);
    const sourceFile = path.join(project.source, move.source);
    fs.chmodSync(sourceFile, (fs.statSync(sourceFile).mode & 0o777) ^ 0o040);
    assert.throws(() => project.plan({ ...request, token }), /Preview has changed/u);
    const editedMode = project.plan(request);
    put(project.target, evidencePath, contents(project.target, evidencePath) + '\n');
    assert.throws(() => project.plan({ ...request, token: editedMode.token }), /Preview has changed/u);
    assert.equal(contents(project.target, move.from), original);
    assert.equal(fs.existsSync(path.join(project.target, move.target)), false);
    assertNoTemporaryFiles(project.target);
});

for (const [description, alter, reason] of [
    ['missing old file', p => fs.unlinkSync(path.join(p.target, move.from)), /exported target was removed/u],
    ['edited old file', p => put(p.target, move.from, foreign), /exported target was modified/u],
    ['updated production bytes', p => p.asset(move, update), /move cannot update content/u],
    ['missing production file', p => fs.unlinkSync(path.join(p.source, move.source)), /Production source is missing/u],
    ['destination with identical bytes', p => put(p.target, move.target, original), /Move destination already exists/u],
    ['destination directory', p => fs.mkdirSync(path.join(p.target, move.target), { recursive: true }), /regular file/u],
    ['destination symlink', p => {
        const destination = put(p.root, 'outside/style.css', original);
        fs.mkdirSync(path.dirname(path.join(p.target, move.target)), { recursive: true });
        fs.symlinkSync(destination, path.join(p.target, move.target));
    }, /link or other entry/u],
    ['old file replaced by a symlink', p => {
        const destination = put(p.root, 'outside/style.css', original);
        fs.unlinkSync(path.join(p.target, move.from));
        fs.symlinkSync(destination, path.join(p.target, move.from));
    }, /link or other entry/u],
]) {
    test('move blocks a batch after approval on ' + description, t => {
        const project = fixture(t);
        apply(project);
        project.asset(second, 'new slider');
        const request = { mappings: [move, second] };
        const { token } = project.plan(request);
        const evidence = contents(project.target, evidencePath);
        alter(project);
        const blocked = project.plan({ ...request, token });
        assert.equal(blocked.conflicts, true);
        assert.equal(blocked.applied, false);
        assert.match(blocked.entries.find(entry => entry.from).reasons.join('\n'), reason);
        assert.equal(contents(project.target, evidencePath), evidence);
        assert.equal(fs.existsSync(path.join(project.target, second.target)), false);
        assertNoTemporaryFiles(project.target);
    });
}

test('move requires matching export evidence for the old path and a destination free of other evidence', t => {
    const project = fixture(t);
    const old = put(project.target, move.from, original);
    const request = { mappings: [move] };
    assert.match(project.plan(request).entries[0].reasons[0], /no approved export evidence/u);
    fs.unlinkSync(old);
    apply(project);
    project.asset(second, original);
    const wrongSource = project.plan({ mappings: [{ ...move, source: second.source }] });
    assert.match(wrongSource.entries[0].reasons[0], /Source path differs/u);

    apply(project, { mappings: [{ source: second.source, target: move.target }] });
    fs.unlinkSync(path.join(project.target, move.target));
    const occupied = project.plan(request);
    assert.match(occupied.entries[0].reasons[0], /destination already has export evidence/u);
    assert.equal(occupied.applied, false);
    assert.equal(contents(project.target, move.from), original);
    assertNoTemporaryFiles(project.target);
});

test('move rejects unsafe, duplicate, and overlapping paths in either endpoint or another operation', t => {
    const project = fixture(t);
    apply(project);
    for (const invalid of ['../leak.css', 'public/_assets/hash/file.css', '.shorty-asset-export.json']) {
        for (const side of ['from', 'target']) {
            assert.throws(() => project.plan({ mappings: [{ ...move, [side]: invalid }] }), /path/u);
        }
    }
    assert.throws(() => project.plan({ mappings: [{ ...move, target: move.from.toUpperCase() }] }), /Duplicate/u);
    assert.throws(() => project.plan({ mappings: [{ ...move, target: move.from + '/new.css' }] }), /Overlapping/u);
    for (const target of [move.from, move.target]) {
        assert.throws(() => project.plan({ mappings: [move, { ...second, target }] }), /Duplicate/u);
        assert.throws(() => project.plan({ mappings: [move, { ...second, from: target }] }), /Duplicate/u);
    }
    assert.throws(() => project.plan({ mappings: [move, { ...second, target: 'shared' }] }), /Overlapping/u);
    assertNoTemporaryFiles(project.target);
});

test('moves and normal transfers share one plan and evidence update', t => {
    const project = fixture(t);
    project.asset(second, 'original slider');
    apply(project, { mappings: [css, second] });
    project.asset(second, 'updated slider');
    project.asset(third, 'base');
    const mappings = [move, second, third];
    const preview = project.plan({ mappings });
    assert.deepEqual(preview, project.plan({ mappings: [...mappings].reverse() }));
    assert.deepEqual(preview.entries.map(entry => entry.action), ['create', 'move', 'replace']);
    put(project.target, second.target, foreign);
    assert.equal(project.plan({ mappings, token: preview.token }).conflicts, true);
    assert.equal(contents(project.target, move.from), original);
    assert.equal(fs.existsSync(path.join(project.target, move.target)), false);
    put(project.target, second.target, 'original slider');
    assert.equal(project.plan({ mappings, token: preview.token }).applied, true);
    assert.equal(manifest(project.target).assets.length, 3);
    assert.equal(contents(project.target, second.target), 'updated slider');
    assert.equal(contents(project.target, third.target), 'base');
    assert.deepEqual(project.plan({ mappings }).entries.map(entry => entry.action), ['skip', 'skip', 'skip']);
    assertNoTemporaryFiles(project.target);
});

test('move replay rejects stale or ambiguous filesystem state even with the new manifest entry', t => {
    const project = fixture(t);
    apply(project);
    const request = { mappings: [move] };
    apply(project, request);
    const newDestination = path.join(project.target, move.target);
    fs.unlinkSync(newDestination);
    assert.match(project.plan(request).entries[0].reasons[0], /exported target was removed/u);
    put(project.target, move.target, foreign);
    assert.match(project.plan(request).entries[0].reasons[0], /exported target was modified/u);
    put(project.target, move.target, original);
    put(project.target, move.from, original);
    assert.match(project.plan(request).entries[0].reasons[0], /Previous move path is still occupied/u);
    assertNoTemporaryFiles(project.target);
});

test('move revalidates the old path after staging and preserves any intervening changes', t => {
    const project = fixture(t);
    apply(project);
    const request = { mappings: [move] };
    const { token } = project.plan(request);
    const evidence = contents(project.target, evidencePath);
    const mkdtemp = fs.mkdtempSync;
    t.mock.method(fs, 'mkdtempSync', prefix => {
        if (prefix === path.join(project.target, '.shorty-asset-stage-')) {
            fs.chmodSync(path.join(project.target, move.from), 0o600);
        }
        return mkdtemp(prefix);
    });
    assert.throws(() => project.plan({ ...request, token }), /changed after preview/u);
    assert.equal(fs.statSync(path.join(project.target, move.from)).mode & 0o777, 0o600);
    assert.equal(contents(project.target, evidencePath), evidence);
    assert.equal(fs.existsSync(path.join(project.target, 'shared')), false);
    assertNoTemporaryFiles(project.target);
});

test('a failed removal rolls back the newly published move destination', t => {
    const project = fixture(t);
    apply(project);
    const request = { mappings: [move] };
    const { token } = project.plan(request);
    const evidence = contents(project.target, evidencePath);
    const unlink = fs.unlinkSync;
    t.mock.method(fs, 'unlinkSync', file => {
        if (file === path.join(project.target, move.from)) {
            assert.equal(contents(project.target, move.target), original);
            throw new Error('injected move removal failure');
        }
        return unlink(file);
    });
    assert.throws(() => project.plan({ ...request, token }), /move removal failure/u);
    assert.equal(contents(project.target, move.from), original);
    assert.equal(contents(project.target, evidencePath), evidence);
    assert.equal(fs.existsSync(path.join(project.target, 'shared')), false);
    assertNoTemporaryFiles(project.target);
});

test('a failed evidence write restores the old move path, its permissions, and another changed asset', t => {
    const project = fixture(t);
    project.asset(second, 'original slider');
    apply(project, { mappings: [css, second] });
    fs.chmodSync(path.join(project.target, move.from), 0o640);
    project.asset(second, 'updated slider');
    const request = { mappings: [move, second] };
    const { token } = project.plan(request);
    const evidence = contents(project.target, evidencePath);
    const rename = fs.renameSync;
    t.mock.method(fs, 'renameSync', (from, to) => {
        if (from.endsWith('/incoming') && to === path.join(project.target, evidencePath)) {
            assert.equal(fs.existsSync(path.join(project.target, move.from)), false);
            assert.equal(contents(project.target, move.target), original);
            assert.equal(contents(project.target, second.target), 'updated slider');
            throw new Error('injected move evidence publication failure');
        }
        return rename(from, to);
    });
    assert.throws(() => project.plan({ ...request, token }), /move evidence publication failure/u);
    assert.equal(contents(project.target, move.from), original);
    assert.equal(fs.statSync(path.join(project.target, move.from)).mode & 0o777, 0o640);
    assert.equal(contents(project.target, second.target), 'original slider');
    assert.equal(contents(project.target, evidencePath), evidence);
    assert.equal(fs.existsSync(path.join(project.target, 'shared')), false);
    assertNoTemporaryFiles(project.target);
});

test('a late production edit after the old path is removed rolls back the move before recording it', t => {
    const project = fixture(t);
    apply(project);
    const request = { mappings: [move] };
    const { token } = project.plan(request);
    const evidence = contents(project.target, evidencePath);
    const unlink = fs.unlinkSync;
    t.mock.method(fs, 'unlinkSync', file => {
        unlink(file);
        if (file === path.join(project.target, move.from)) project.asset(move, update);
    });
    assert.throws(() => project.plan({ ...request, token }), /Production source changed after preview/u);
    assert.equal(contents(project.target, move.from), original);
    assert.equal(contents(project.source, move.source), update);
    assert.equal(contents(project.target, evidencePath), evidence);
    assert.equal(fs.existsSync(path.join(project.target, 'shared')), false);
    assertNoTemporaryFiles(project.target);
});

test('a blocked rollback leaves the old bytes and the transfer lock for manual recovery', t => {
    const project = fixture(t);
    apply(project);
    const request = { mappings: [move] };
    const { token } = project.plan(request);
    const old = path.join(project.target, move.from);
    const evidence = contents(project.target, evidencePath);
    const rename = fs.renameSync;
    t.mock.method(fs, 'renameSync', (from, to) => {
        if (from.endsWith('/incoming') && to === path.join(project.target, evidencePath)) {
            put(project.target, move.from, foreign);
            throw new Error('injected move evidence publication failure');
        }
        return rename(from, to);
    });
    assert.throws(() => project.plan({ ...request, token }), /recovery needs attention/u);
    assert.equal(fs.readFileSync(old, 'utf8'), foreign);
    assert.equal(contents(project.target, evidencePath), evidence);
    const stages = fs.readdirSync(path.dirname(old)).filter(name => name.startsWith('.shorty-asset-stage-'));
    assert.equal(stages.length, 1);
    assert.equal(fs.readFileSync(path.join(path.dirname(old), stages[0], 'original'), 'utf8'), original);
    assert.equal(project.plan(request).token, null);
});

for (const phase of ['prepared', 'published', 'removed', 'recorded']) {
    test('a real SIGKILL during a move leaves a blocked and recoverable state: ' + phase, t => {
        const project = fixture(t);
        apply(project);
        const from = path.join(project.target, move.from);
        const to = path.join(project.target, move.target);
        const evidence = path.join(project.target, evidencePath);
        fs.chmodSync(from, 0o640);
        const request = { mappings: [move] };
        const preview = project.plan(request);
        const hook = put(project.root, 'interrupt.mjs', `
            import fs from 'node:fs';
            const phase = ${JSON.stringify(phase)};
            const from = ${JSON.stringify(from)};
            const to = ${JSON.stringify(to)};
            const evidence = ${JSON.stringify(evidence)};
            const stop = () => process.kill(process.pid, 'SIGKILL');
            const link = fs.linkSync;
            fs.linkSync = (src, dst) => {
                link(src, dst);
                if ((phase === 'prepared' && src === from && dst.endsWith('/original'))
                    || (phase === 'published' && dst === to)) stop();
            };
            const unlink = fs.unlinkSync;
            fs.unlinkSync = file => {
                unlink(file);
                if (phase === 'removed' && file === from) stop();
            };
            const rename = fs.renameSync;
            fs.renameSync = (src, dst) => {
                rename(src, dst);
                if (phase === 'recorded' && dst === evidence) stop();
            };
        `);
        const child = spawnSync(process.execPath, ['--import', hook, cli, 'assets', '--source', project.source,
            '--target', project.target, '--move', move.source, move.from, move.target, '--apply', preview.token],
        { encoding: 'utf8', timeout: 10000 });
        assert.equal(child.signal, 'SIGKILL', child.stderr);
        assert.equal(fs.existsSync(from), phase === 'prepared' || phase === 'published');
        assert.equal(fs.existsSync(to), phase !== 'prepared');
        const beforeRecovery = contents(project.target, evidencePath);
        const blocked = project.plan(request);
        assert.equal(blocked.conflicts, true);
        assert.equal(blocked.token, null);
        assert.equal(blocked.entries[0].action, { prepared: 'move', published: 'conflict', removed: 'conflict', recorded: 'skip' }[phase]);
        assert.deepEqual(project.plan({ ...request, token: preview.token }), blocked);
        assert.equal(contents(project.target, evidencePath), beforeRecovery);

        const stage = fs.readdirSync(project.target, { recursive: true })
            .filter(name => path.basename(name).startsWith('.shorty-asset-stage-'));
        const backup = stage.find(name => path.dirname(name) === path.dirname(move.from));
        const oldBytes = path.join(project.target, backup, 'original');
        const { sha256: priorHash, mode } = preview.entries[0].previous;
        assert.equal(sha256(fs.readFileSync(oldBytes)), priorHash);
        assert.equal(fs.statSync(oldBytes).mode & 0o777, mode);
        if (phase === 'recorded') {
            assert.deepEqual(manifest(project.target).assets, [{ source: move.source, target: move.target, sha256: priorHash }]);
            assert.equal(sha256(fs.readFileSync(to)), priorHash);
            assert.equal(fs.statSync(to).mode & 0o777, mode);
        } else {
            assert.equal(sha256(fs.readFileSync(evidence)), preview.evidence.sha256);
            if (!fs.existsSync(from)) fs.linkSync(oldBytes, from);
            assert.equal(sha256(fs.readFileSync(from)), priorHash);
            if (fs.existsSync(to)) {
                assert.equal(sha256(fs.readFileSync(to)), priorHash);
                assert.equal(fs.statSync(to).mode & 0o777, mode);
                fs.unlinkSync(to);
            }
        }
        for (const directory of stage) fs.rmSync(path.join(project.target, directory), { recursive: true });
        fs.rmdirSync(path.join(project.target, '.shorty-asset-transfer.lock'));
        assertNoTemporaryFiles(project.target);
        const recovered = project.plan(request);
        assert.equal(recovered.conflicts, false);
        assert.equal(recovered.entries[0].action, phase === 'recorded' ? 'skip' : 'move');
    });
}
