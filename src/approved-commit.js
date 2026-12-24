import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
import { sha256 } from './files.js';

export function approvedCommit(root, revision) {
    if (!/^(?:[0-9a-f]{40}|[0-9a-f]{64})$/u.test(revision)) {
        throw new Error('--baseline-commit requires a full lowercase Git commit ID');
    }
    const env = Object.fromEntries(Object.entries(process.env).filter(([key]) => !key.startsWith('GIT_')));
    env.GIT_NO_LAZY_FETCH = '1';
    const git = (...args) => execFileSync('git', [
        '--no-optional-locks', '--no-replace-objects', '--literal-pathspecs', '-C', root.path, ...args,
    ], { env, maxBuffer: 64 * 1024 * 1024, stdio: ['ignore', 'pipe', 'pipe'] });

    try {
        const top = git('rev-parse', '--show-toplevel').toString('utf8').trimEnd();
        if (fs.realpathSync(top) !== root.path || git('cat-file', '-t', revision).toString().trim() !== 'commit') {
            throw new Error('Expected a verified commit in the target Git root');
        }
    } catch (error) {
        throw new Error('Cannot verify baseline commit ' + revision + ' in the target Git root', { cause: error });
    }

    return target => {
        const entry = git('ls-tree', '-z', revision, '--', target).toString('utf8');
        if (!entry) return null;
        const match = /^(100644|100755) blob ([a-f0-9]+)\t([^\0]+)\0$/u.exec(entry);
        if (!match || match[3] !== target) {
            throw new Error('No regular file for this target in the approved baseline commit');
        }
        return sha256(git('cat-file', 'blob', match[2]));
    };
}
