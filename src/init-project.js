import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { sha256 } from './files.js';

const scaffold = fileURLToPath(new URL('../resources/typo3-project/', import.meta.url));
const required = JSON.parse(fs.readFileSync(path.join(scaffold, 'composer.json'), 'utf8')).require;
const minimumDdev = [1, 25, 6];
const admin = 'admin';
const passwordPath = '.local/backend-password';

function runCommand(executable, args, { cwd, step, input, sensitive = false }) {
    console.error(step + '…');
    const result = spawnSync(executable, args, {
        cwd, input, encoding: 'utf8', maxBuffer: 8 * 1024 * 1024,
    });
    if (result.error?.code === 'ENOENT') {
        throw new Error('Required tool is not available on PATH: ' + executable);
    }
    if (result.error) {
        throw new Error(step + ': ' + result.error.message);
    }
    if (result.status !== 0) {
        // Never echo output from a command to which we passed a password.
        const details = !sensitive && input === undefined
            ? [result.stdout.trim(), result.stderr.trim()].filter(Boolean).join('\n').slice(-4000)
            : '';
        throw new Error(step + ' failed (' + (result.signal ?? result.status) + ')' + (details ? '\n' + details : ''));
    }
    return result.stdout.trim();
}

function ddevPayload(output, step) {
    for (const line of output.split('\n').reverse()) {
        try {
            const message = JSON.parse(line);
            if (message && Object.hasOwn(message, 'raw')) return message.raw;
        } catch {
            // DDEV also emits human-readable informational lines.
        }
    }
    throw new Error('DDEV did not return JSON for ' + step);
}

function siteName(target) {
    const name = path.basename(target);
    if (!/^[a-z0-9](?:[a-z0-9-]{0,46}[a-z0-9])?$/u.test(name)) {
        throw new Error('Use a lowercase DDEV project name as the target directory name (up to 48 letters, digits or hyphens)');
    }
    return name;
}

function verifyVersions(packages) {
    const versions = new Map(packages.map(item => [item.name, item.version.replace(/^v/u, '')]));
    for (const [name, version] of Object.entries(required)) {
        if (name !== 'php' && versions.get(name) !== version) {
            throw new Error('Expected ' + name + ' ' + version + ', found ' + (versions.get(name) ?? 'no package'));
        }
    }
    for (const name of versions.keys()) {
        if (name.startsWith('typo3/cms-') && !['typo3/cms-cli', 'typo3/cms-composer-installers'].includes(name)
            && versions.get(name) !== required['typo3/cms-core']) {
            throw new Error('Unsupported TYPO3 package version: ' + name + ' ' + versions.get(name));
        }
    }
    return versions;
}

function packageVersions(lock) {
    let packages;
    try {
        packages = JSON.parse(lock).packages;
        if (!Array.isArray(packages) || packages.some(item => typeof item?.name !== 'string' || typeof item.version !== 'string')) {
            throw new Error('Missing package list');
        }
    } catch (error) {
        throw new Error('Invalid composer.lock: ' + error.message);
    }
    return verifyVersions(packages);
}

function checkEnvironment(parent, target, name, run) {
    const docker = run('docker', ['info', '--format', '{{.ServerVersion}}'], { cwd: parent, step: 'Docker daemon check' });
    const version = ddevPayload(run('ddev', ['version', '-j'], { cwd: parent, step: 'DDEV version check' }), 'version');
    const ddev = version?.['DDEV version'];
    const components = /^v?(\d+)\.(\d+)\.(\d+)$/u.exec(ddev ?? '')?.slice(1).map(Number);
    const difference = components?.map((value, i) => value - minimumDdev[i]).find(value => value !== 0) ?? 0;
    if (!components || difference < 0) {
        throw new Error('Requires DDEV ' + minimumDdev.join('.') + ' or newer (stable); found ' + (ddev ?? 'unknown'));
    }
    const projects = ddevPayload(run('ddev', ['list', '-j'], { cwd: parent, step: 'DDEV project collision check' }), 'project list');
    if (!Array.isArray(projects) || projects.some(project => typeof project?.name !== 'string' || typeof project.approot !== 'string')) {
        throw new Error('Unable to verify that the DDEV project name and directory are unused');
    }
    for (const project of projects) {
        const location = fs.existsSync(project.approot) ? fs.realpathSync(project.approot) : path.resolve(project.approot);
        if (project.name.toLowerCase() === name || location === target || target.startsWith(location + path.sep)) {
            throw new Error('DDEV project already registered: ' + project.name + ' (' + location + ')');
        }
    }
    return { docker, ddev };
}

export function initializeProject({ target, lockfile }, run = runCommand) {
    if (Number(process.versions.node.split('.')[0]) < 24) {
        throw new Error('Project initialization requires Node.js 24 or newer');
    }
    const requested = path.resolve(target);
    const name = siteName(requested);
    const parent = fs.realpathSync(path.dirname(requested));
    target = path.join(parent, name);
    if (fs.lstatSync(target, { throwIfNoEntry: false })) {
        throw new Error('Target already exists. Use a new directory: ' + target);
    }
    for (let ancestor = parent; ; ancestor = path.dirname(ancestor)) {
        if (fs.existsSync(path.join(ancestor, '.ddev/config.yaml'))) {
            throw new Error('Target cannot be inside an existing DDEV project: ' + ancestor);
        }
        if (ancestor === path.dirname(ancestor)) break;
    }
    const existingLock = lockfile && fs.readFileSync(lockfile);
    if (existingLock) packageVersions(existingLock);
    const hostVersions = checkEnvironment(parent, target, name, run);

    // Exclusively claim the path before writing or starting a project.
    fs.mkdirSync(target);
    try {
        for (const entry of fs.readdirSync(scaffold)) {
            fs.cpSync(path.join(scaffold, entry), path.join(target, entry), { recursive: true, force: false, errorOnExist: true });
        }
        fs.mkdirSync(path.join(target, 'public'));
        fs.mkdirSync(path.join(target, '.ddev'));
        fs.writeFileSync(path.join(target, '.ddev/config.yaml'), [
            'name: ' + name,
            'type: typo3',
            'project_tld: localhost',
            'docroot: public',
            'php_version: "8.5"',
            'webserver_type: apache-fpm',
            'database:',
            '  type: mariadb',
            '  version: "10.11"',
            'ddev_version_constraint: ">= 1.25.6"',
            'disable_settings_management: true',
            'bind_all_interfaces: false',
            'performance_mode: none',
            'web_environment:',
            '  - TYPO3_CONTEXT=Development',
            'upload_dirs:',
            '  - fileadmin',
            '',
        ].join('\n'), { flag: 'wx' });
        if (existingLock) fs.writeFileSync(path.join(target, 'composer.lock'), existingLock, { flag: 'wx' });

        const ddev = (step, args, input, sensitive) => run('ddev', args, { cwd: target, step, input, sensitive });
        ddev('Starting DDEV', ['start']);
        const description = ddevPayload(ddev('Reading DDEV project configuration', ['describe', '-j'], undefined, true), 'project description');
        if (description?.name !== name || description.approot !== target || !description.httpurl) {
            throw new Error('DDEV did not report an HTTP URL for the new project');
        }
        const url = new URL('/', description.httpurl);
        const database = description.dbinfo;
        if (!database || ![database.host, database.dbname, database.username, database.password]
            .every(value => typeof value === 'string' && value.length && !/[\r\n\0]/u.test(value))
            || !/^\d+$/u.test(String(database.dbPort))) {
            throw new Error('DDEV did not report valid connection data for the local database');
        }
        ddev('Installing Composer packages', ['composer', existingLock ? 'install' : 'update', '--no-interaction', '--no-progress', '--no-dev']);
        ddev('Checking Composer platform requirements', ['composer', 'check-platform-reqs', '--no-dev']);
        const lock = fs.readFileSync(path.join(target, 'composer.lock'));
        if (existingLock && !lock.equals(existingLock)) throw new Error('Composer changed the supplied lockfile');
        const locked = packageVersions(lock);
        const installed = verifyVersions(JSON.parse(fs.readFileSync(path.join(target, 'vendor/composer/installed.json'), 'utf8')).packages);
        if (locked.size !== installed.size || [...locked].some(([packageName, version]) => installed.get(packageName) !== version)) {
            throw new Error('Installed packages differ from composer.lock');
        }

        fs.mkdirSync(path.join(target, '.local'), { mode: 0o700 });
        const password = randomBytes(24).toString('hex') + 'A9!\n';
        fs.writeFileSync(path.join(target, passwordPath), password, { mode: 0o600, flag: 'wx' });
        ddev('Running native TYPO3 setup', [
            'exec', '--', 'bash', 'bin/setup-typo3.sh',
            database.host, String(database.dbPort), database.dbname, database.username,
        ], password + database.password + '\n');
        const mariadb = ddev('Creating the empty TYPO3 root page', ['exec', '--', 'php', 'bin/create-root-page.php']);
        ddev('Refreshing TYPO3 caches', ['exec', '--', 'vendor/bin/typo3', 'cache:flush']);

        const php = ddev('Detecting PHP version', ['exec', '--', 'php', '-r', 'echo PHP_VERSION;']);
        const composer = ddev('Detecting Composer version', ['composer', '--version', '--no-ansi']).split('\n')[0];
        const curl = route => ['exec', '--', 'curl', '-fsSL', '--max-time', '20',
            '-H', 'Host: ' + url.host, 'http://127.0.0.1' + route];
        const frontend = ddev('Checking TYPO3 frontend', curl('/'));
        if (!frontend.includes('<main id="main-content">') || !frontend.includes('<h1>Home</h1>')) {
            throw new Error('The local site package did not render the root page');
        }
        ddev('Checking TYPO3 backend', curl('/typo3/'));

        const installation = {
            typo3: installed.get('typo3/cms-core'),
            contentBlocks: installed.get('friendsoftypo3/content-blocks'),
            php, mariadb, composer, ...hostVersions,
            composerLockSha256: sha256(lock),
        };
        fs.writeFileSync(path.join(target, 'installation.json'), JSON.stringify(installation, null, 2) + '\n', { flag: 'wx' });
        return {
            target, frontend: url.href, backend: new URL('typo3/', url).href,
            backendUsername: admin, backendPasswordFile: path.join(target, passwordPath), installation,
        };
    } catch (error) {
        throw new Error('Initialization stopped in ' + target + ': ' + error.message
            + '\nThe directory was retained for inspection. See docs/TYPO3-INIT.md before cleanup.');
    }
}
