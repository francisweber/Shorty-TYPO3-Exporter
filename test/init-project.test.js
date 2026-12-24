import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { initializeProject } from '../src/init-project.js';
import { sha256 } from '../src/files.js';

const packages = [
    { name: 'local/site-package', version: '1.0.0' },
    { name: 'friendsoftypo3/content-blocks', version: '2.4.10' },
    ...['backend', 'core', 'filelist', 'fluid-styled-content', 'install', 'rte-ckeditor', 'frontend', 'fluid', 'extbase']
        .map(name => ({ name: 'typo3/cms-' + name, version: 'v14.3.14' })),
];
const packageLock = JSON.stringify({ packages, 'packages-dev': [] }, null, 2) + '\n';

function workspace(t) {
    const dir = fs.mkdtempSync(path.join(fs.realpathSync(os.tmpdir()), 'shorty-init-test-'));
    t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
    return { dir, target: path.join(dir, 'new-website') };
}

function toolRunner({ projects = [], fail, ddevVersion = 'v1.25.6', install = packages } = {}) {
    const calls = [];
    function run(command, args, options) {
        const { cwd, step, input } = options;
        calls.push({ command, args, step, input });
        if (step === fail) throw new Error(step + ': simulated failure');
        switch (step) {
            case 'Docker daemon check': return '29.9.3';
            case 'DDEV version check': return JSON.stringify({ raw: { 'DDEV version': ddevVersion } });
            case 'DDEV project collision check': return JSON.stringify({ raw: projects });
            case 'Installing Composer packages':
                if (args[1] === 'update') fs.writeFileSync(path.join(cwd, 'composer.lock'), packageLock);
                fs.mkdirSync(path.join(cwd, 'vendor/composer'), { recursive: true });
                fs.writeFileSync(path.join(cwd, 'vendor/composer/installed.json'), JSON.stringify({ packages: install }));
                return '';
            case 'Detecting PHP version': return '8.5.14';
            case 'Creating the empty TYPO3 root page': return '10.11.20-MariaDB';
            case 'Detecting Composer version': return 'Composer version 2.11.4';
            case 'Reading DDEV project configuration':
                return JSON.stringify({ raw: {
                    name: path.basename(cwd), approot: cwd, httpurl: 'http://' + path.basename(cwd) + '.localhost',
                    dbinfo: { host: 'db', dbPort: 3306, dbname: 'db', username: 'db', password: 'unit-test-only' },
                } });
            case 'Checking TYPO3 frontend': return '<main id="main-content"><h1>Home</h1></main>';
            default: return '';
        }
    }
    return { calls, run };
}

test('initializes an empty target with pinned packages and passes the generated password through stdin', t => {
    const { target } = workspace(t);
    const tools = toolRunner();
    const result = initializeProject({ target }, tools.run);
    assert.equal(result.frontend, 'http://new-website.localhost/');
    assert.equal(result.backend, 'http://new-website.localhost/typo3/');
    assert.equal(result.installation.typo3, '14.3.14');
    assert.equal(result.installation.contentBlocks, '2.4.10');
    assert.equal(result.installation.composerLockSha256, sha256(packageLock));
    assert.deepEqual(JSON.parse(fs.readFileSync(path.join(target, 'installation.json'))), result.installation);
    const password = fs.readFileSync(result.backendPasswordFile, 'utf8');
    assert.equal(fs.statSync(result.backendPasswordFile).mode & 0o777, 0o600);
    assert.equal(fs.statSync(path.dirname(result.backendPasswordFile)).mode & 0o777, 0o700);
    assert.equal(tools.calls.find(call => call.step === 'Running native TYPO3 setup').input, password + 'unit-test-only\n');
    assert.equal(tools.calls.filter(call => call.input).length, 1);
    assert.ok(tools.calls.every(call => !call.args.some(arg => arg.includes(password.trim()) || arg.includes('unit-test-only'))));
    assert.ok(!JSON.stringify(result).includes(password.trim()));
    assert.match(fs.readFileSync(path.join(target, '.gitignore'), 'utf8'), /\/config\/system\/settings\.php/u);
    assert.match(fs.readFileSync(path.join(target, '.gitignore'), 'utf8'), /\/\.local\//u);
    assert.ok(!fs.existsSync(path.join(target, 'package.json')));
    assert.ok(!fs.existsSync(path.join(target, 'packages/site-package/ContentBlocks')));
    const stages = tools.calls.map(call => call.step);
    assert.ok(stages.indexOf('Running native TYPO3 setup') < stages.indexOf('Creating the empty TYPO3 root page'));
    assert.ok(stages.indexOf('Creating the empty TYPO3 root page') < stages.indexOf('Checking TYPO3 frontend'));
    assert.match(fs.readFileSync(path.join(target, '.ddev/config.yaml'), 'utf8'), /php_version: "8\.5"/u);
});

test('refuses existing directories and symlink targets before invoking tooling', t => {
    const { dir, target } = workspace(t);
    const tools = toolRunner();
    fs.mkdirSync(target);
    fs.writeFileSync(path.join(target, 'existing.txt'), 'existing');
    assert.throws(() => initializeProject({ target }, tools.run), /Target already exists/u);
    assert.equal(fs.readFileSync(path.join(target, 'existing.txt'), 'utf8'), 'existing');
    const link = path.join(dir, 'stale-link');
    fs.symlinkSync(path.join(dir, 'missing'), link);
    assert.throws(() => initializeProject({ target: link }, tools.run), /Target already exists/u);
    assert.deepEqual(tools.calls, []);
});

test('rejects a target nested in an existing DDEV project', t => {
    const { dir, target } = workspace(t);
    const tools = toolRunner();
    fs.mkdirSync(path.join(dir, '.ddev'));
    fs.writeFileSync(path.join(dir, '.ddev/config.yaml'), 'name: existing\n');
    assert.throws(() => initializeProject({ target }, tools.run), /inside an existing DDEV project/u);
    assert.deepEqual(tools.calls, []);
    assert.ok(!fs.existsSync(target));
});

test('refuses a registered DDEV name before creating the target', t => {
    const { dir, target } = workspace(t);
    const tools = toolRunner({ projects: [{ name: path.basename(target), approot: path.join(dir, 'existing') }] });
    assert.throws(() => initializeProject({ target }, tools.run), /already registered/u);
    assert.ok(!fs.existsSync(target));
});

test('a Docker failure or an old DDEV version leaves the target absent', t => {
    const { target } = workspace(t);
    const unavailable = toolRunner({ fail: 'Docker daemon check' });
    assert.throws(() => initializeProject({ target }, unavailable.run), /Docker daemon check/u);
    const old = toolRunner({ ddevVersion: 'v1.25.5' });
    assert.throws(() => initializeProject({ target }, old.run), /Requires DDEV 1\.25\.6/u);
    assert.ok(!fs.existsSync(target));
});

test('restores a matching composer.lock byte-for-byte through Composer install', t => {
    const { dir, target } = workspace(t);
    const lockfile = path.join(dir, 'previous.lock');
    fs.writeFileSync(lockfile, packageLock);
    const tools = toolRunner();
    const result = initializeProject({ target, lockfile }, tools.run);
    assert.equal(fs.readFileSync(path.join(target, 'composer.lock'), 'utf8'), packageLock);
    assert.equal(result.installation.composerLockSha256, sha256(packageLock));
    assert.deepEqual(tools.calls.find(call => call.step === 'Installing Composer packages').args.slice(0, 2),
        ['composer', 'install']);
});

test('rejects an invalid or mismatched lockfile before starting DDEV', t => {
    const { dir, target } = workspace(t);
    const lockfile = path.join(dir, 'previous.lock');
    const tools = toolRunner();
    fs.writeFileSync(lockfile, '{}');
    assert.throws(() => initializeProject({ target, lockfile }, tools.run), /Invalid composer\.lock/u);
    fs.writeFileSync(lockfile, packageLock.replace('2.4.10', '2.4.11'));
    assert.throws(() => initializeProject({ target, lockfile }, tools.run), /Expected friendsoftypo3\/content-blocks 2\.4\.10/u);
    assert.deepEqual(tools.calls, []);
    assert.ok(!fs.existsSync(target));
});

test('an unexpected installed version or an installation failure does not start TYPO3 setup', t => {
    const { dir, target } = workspace(t);
    const drift = toolRunner({ install: packages.map(item => item.name === 'typo3/cms-core' ? { ...item, version: 'v14.3.15' } : item) });
    assert.throws(() => initializeProject({ target }, drift.run), /Expected typo3\/cms-core 14\.3\.14/u);
    assert.ok(!drift.calls.some(call => call.step === 'Running native TYPO3 setup'));
    const other = path.join(dir, 'failed-project');
    const failure = toolRunner({ fail: 'Installing Composer packages' });
    assert.throws(() => initializeProject({ target: other }, failure.run), /directory was retained/u);
    assert.ok(fs.existsSync(path.join(other, '.ddev/config.yaml')));
    assert.ok(!fs.existsSync(path.join(other, '.local/backend-password')));
    assert.ok(!fs.existsSync(path.join(other, 'installation.json')));
});
