import fs from 'node:fs';
import path from 'node:path';
import { checkRoot, info, locate, lockPath, read } from './files.js';

function expectFile(root, relative, expected) {
    const actual = info(read(root, relative));
    if (actual?.sha256 !== expected?.sha256 || actual?.mode !== expected?.mode) {
        throw new Error('Target changed before write: ' + relative);
    }
}

export function transferFiles(root, prepare, revalidate) {
    checkRoot(root);
    const lock = path.join(root.path, lockPath);
    fs.mkdirSync(lock, { mode: 0o700 });
    const newDirectories = [];
    const staged = [];
    const published = [];
    const cleanupErrors = [];
    let failure;
    let rollbackFailed = false;
    const cleanup = (action, description) => {
        try {
            action();
        } catch (error) {
            cleanupErrors.push(new Error(description, { cause: error }));
        }
    };

    try {
        for (const change of prepare()) {
            const { file } = locate(root, change.relative, directory => {
                fs.mkdirSync(directory);
                newDirectories.push(directory);
            });
            expectFile(root, change.relative, change.before);
            const directory = fs.mkdtempSync(path.join(path.dirname(file), '.shorty-asset-stage-'));
            const incoming = path.join(directory, 'incoming');
            const original = path.join(directory, 'original');
            const originalRelative = path.posix.join(path.posix.dirname(change.relative), path.basename(directory), 'original');
            staged.push({ ...change, directory, incoming, original, originalRelative });
            if (change.after) {
                fs.writeFileSync(incoming, change.bytes, { flag: 'wx', mode: change.after.mode });
                fs.chmodSync(incoming, change.after.mode);
            }
            if (change.before) fs.linkSync(file, original);
        }

        revalidate();
        for (const item of staged) {
            item.verify?.();
            const { file } = locate(root, item.relative);
            expectFile(root, item.relative, item.before);
            if (!item.after) {
                expectFile(root, item.originalRelative, item.before);
                fs.unlinkSync(file);
            } else if (item.before) {
                fs.renameSync(item.incoming, file);
            } else {
                // link() publishes a complete file and fails if a new entry appeared.
                fs.linkSync(item.incoming, file);
            }
            published.push(item);
        }
    } catch (error) {
        failure = error;
        for (const item of published.reverse()) {
            cleanup(() => {
                const { file } = locate(root, item.relative);
                expectFile(root, item.relative, item.after);
                if (!item.after) {
                    expectFile(root, item.originalRelative, item.before);
                    // Restore the removed path only if it is still free.
                    fs.linkSync(item.original, file);
                } else if (item.before) {
                    fs.renameSync(item.original, file);
                } else {
                    fs.unlinkSync(file);
                }
            }, 'Unable to roll back ' + item.relative + ' (staging directory ' + item.directory + ')');
        }
        rollbackFailed = cleanupErrors.length > 0;
    }

    // Keep originals and the lock available for manual recovery if rollback failed.
    if (!rollbackFailed) {
        for (const item of staged) {
            cleanup(() => {
                for (const file of [item.incoming, item.original]) {
                    try {
                        fs.unlinkSync(file);
                    } catch (error) {
                        if (error.code !== 'ENOENT') throw error;
                    }
                }
                fs.rmdirSync(item.directory);
            }, 'Unable to clean staging directory ' + item.directory);
        }
        if (failure) {
            for (const directory of newDirectories.reverse()) {
                cleanup(() => fs.rmdirSync(directory), 'Unable to remove newly created directory ' + directory);
            }
        }
        if (!cleanupErrors.length) cleanup(() => fs.rmdirSync(lock), 'Unable to remove transfer lock ' + lock);
    }

    if (failure) {
        if (cleanupErrors.length) {
            throw new AggregateError([failure, ...cleanupErrors], 'Transfer failed and recovery needs attention: ' + lock);
        }
        throw failure;
    }
    return cleanupErrors.map(error => error.message);
}
