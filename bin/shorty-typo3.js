#!/usr/bin/env node
import { initializeProject } from '../src/init-project.js';
import { runTransfer } from '../src/asset-transfer.js';

const usage = [
    'Usage:',
    '  shorty-typo3 init --target <new-directory> [--lockfile <composer.lock>]',
    '',
    '  shorty-typo3 assets --source <build-root> --target <typo3-root>',
    '    --asset <build-path> <target-path> | --move <build-path> <old-target-path> <new-target-path>',
    '    [additional --asset or --move operations ...]',
    '    [--baseline-commit <full-git-commit-id>] [--apply <preview-token>]',
    '',
    'The default is a read-only JSON preview. Repeat it with --apply and its token to transfer.',
].join('\n');

function parse(args) {
    const [command, ...options] = args;
    if (!['assets', 'init'].includes(command)) throw new Error('Expected the assets or init command');
    const result = command === 'assets' ? { mappings: [] } : {};
    const flags = new Map(command === 'init' ? [['--target', 'target'], ['--lockfile', 'lockfile']] : [
        ['--source', 'source'], ['--target', 'target'], ['--baseline-commit', 'baselineCommit'], ['--apply', 'token'],
    ]);
    const values = options[Symbol.iterator]();
    function argument(flag) {
        const { value } = values.next();
        if (!value || value.startsWith('--')) throw new Error('Missing argument for ' + flag);
        return value;
    }
    for (const flag of values) {
        if (command === 'assets' && flag === '--asset') {
            result.mappings.push({ source: argument(flag), target: argument(flag) });
        } else if (command === 'assets' && flag === '--move') {
            result.mappings.push({ source: argument(flag), from: argument(flag), target: argument(flag) });
        } else {
            const key = flags.get(flag);
            if (!key || Object.hasOwn(result, key)) throw new Error('Unknown or repeated option: ' + flag);
            result[key] = argument(flag);
        }
    }
    if (!result.target) throw new Error('--target is required');
    if (command === 'assets' && !result.source) throw new Error('--source is required');
    return result;
}

function printError(error) {
    console.error(error.message);
    if (error instanceof AggregateError) error.errors.forEach(printError);
}

const args = process.argv.slice(2);
if (args.length === 0 || (args.length === 1 && ['--help', '-h'].includes(args[0]))) {
    console.log(usage);
} else {
    try {
        const options = parse(args);
        const result = args[0] === 'init' ? initializeProject(options) : runTransfer(options);
        console.log(JSON.stringify(result, null, 2));
        if (result.conflicts) process.exitCode = 2;
    } catch (error) {
        printError(error);
        process.exitCode = 1;
    }
}
