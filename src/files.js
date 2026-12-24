import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';

export const evidencePath = '.shorty-asset-export.json';
export const lockPath = '.shorty-asset-transfer.lock';

export function sha256(bytes) {
    return createHash('sha256').update(bytes).digest('hex');
}

export function pathKey(file) {
    return file.normalize('NFC').toLowerCase();
}

export function validatePath(file, target = false) {
    if (typeof file !== 'string' || file.normalize('NFC') !== file || file.includes('\uFFFD')) {
        throw new Error('Expected a relative NFC path: ' + JSON.stringify(file));
    }
    const parts = file.split('/');
    const key = pathKey(file);
    if (parts.some(part => !part || part === '.' || part.endsWith('.') || part.endsWith(' ')
        || /[\\:<>"|?*\x00-\x1f\x7f]/u.test(part)
        || /^(con|prn|aux|nul|com[1-9¹²³]|lpt[1-9¹²³])(\.|$)/iu.test(part)
        || pathKey(part) === '.git' || pathKey(part).startsWith('.shorty-asset-'))) {
        throw new Error('Unsafe or reserved path: ' + JSON.stringify(file));
    }
    if (target && (key === 'public/_assets' || key.startsWith('public/_assets/')
        || /(^|\/)resources\/public\/contentblocks(\/|$)/u.test(key))) {
        throw new Error('Generated TYPO3 publication path: ' + file);
    }
    return file;
}

export function validateTargets(targets) {
    const keys = new Map();
    for (const target of targets) {
        const key = pathKey(target);
        if (keys.has(key)) {
            throw new Error('Duplicate target: ' + target + ' and ' + keys.get(key));
        }
        keys.set(key, target);
    }
    for (const [key, target] of keys) {
        const parts = key.split('/');
        for (let length = 1; length < parts.length; length += 1) {
            if (keys.has(parts.slice(0, length).join('/'))) {
                throw new Error('Overlapping file and directory targets: ' + target);
            }
        }
    }
}

export function openRoot(directory) {
    const absolute = path.resolve(directory);
    if (!fs.lstatSync(absolute).isDirectory()) {
        throw new Error('Root must be a real directory: ' + absolute);
    }
    const real = fs.realpathSync(absolute);
    const stat = fs.lstatSync(real, { bigint: true });
    if (!stat.isDirectory()) {
        throw new Error('Root must be a real directory: ' + real);
    }
    return { path: real, dev: stat.dev, ino: stat.ino };
}

export function checkRoot(root) {
    const stat = fs.lstatSync(root.path, { bigint: true });
    if (!stat.isDirectory() || stat.dev !== root.dev || stat.ino !== root.ino
        || fs.realpathSync(root.path) !== root.path) {
        throw new Error('Root directory changed: ' + root.path);
    }
}

function lstat(file) {
    return fs.lstatSync(file, { bigint: true, throwIfNoEntry: false });
}

// Paths reaching here are either validated CLI/evidence entries or internal names.
export function locate(root, relative, createDirectory) {
    checkRoot(root);
    const parts = relative.split('/');
    let directory = root.path;
    for (const part of parts.slice(0, -1)) {
        directory = path.join(directory, part);
        let stat = lstat(directory);
        if (!stat && createDirectory) {
            createDirectory(directory);
            stat = lstat(directory);
        }
        if (!stat) {
            return { file: path.join(root.path, relative), stat: undefined };
        }
        if (!stat.isDirectory()) {
            throw new Error('Expected a real directory, found a link or other entry: ' + directory);
        }
    }
    const file = path.join(directory, parts.at(-1));
    const stat = lstat(file);
    if (stat && !stat.isFile()) {
        throw new Error('Expected a regular file, found a link or other entry: ' + file);
    }
    return { file, stat };
}

function sameRead(left, right) {
    return left.dev === right.dev && left.ino === right.ino && left.size === right.size
        && left.mtimeNs === right.mtimeNs && left.ctimeNs === right.ctimeNs;
}

export function read(root, relative) {
    const { file, stat } = locate(root, relative);
    if (!stat) return null;

    const fd = fs.openSync(file, fs.constants.O_RDONLY | fs.constants.O_NOFOLLOW | fs.constants.O_NONBLOCK);
    try {
        const opened = fs.fstatSync(fd, { bigint: true });
        if (!opened.isFile() || !sameRead(stat, opened)) {
            throw new Error('File changed while opening: ' + file);
        }
        const bytes = fs.readFileSync(fd);
        const after = locate(root, relative).stat;
        if (!after || !sameRead(opened, after)) {
            throw new Error('File changed while reading: ' + file);
        }
        return { bytes, sha256: sha256(bytes), mode: Number(opened.mode & 0o777n) };
    } finally {
        fs.closeSync(fd);
    }
}

export function info(file) {
    return file && { sha256: file.sha256, mode: file.mode };
}
