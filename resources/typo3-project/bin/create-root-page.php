<?php

declare(strict_types=1);

use TYPO3\CMS\Core\Core\Bootstrap;
use TYPO3\CMS\Core\Core\SystemEnvironmentBuilder;
use TYPO3\CMS\Core\Database\ConnectionPool;
use TYPO3\CMS\Core\Utility\GeneralUtility;

if (PHP_SAPI !== 'cli') {
    exit(1);
}

$classLoader = require dirname(__DIR__) . '/vendor/autoload.php';
SystemEnvironmentBuilder::run(0, SystemEnvironmentBuilder::REQUESTTYPE_CLI);
Bootstrap::init($classLoader);

// Use the same TYPO3 connection as native setup. Only the root record is needed.
$connection = GeneralUtility::makeInstance(ConnectionPool::class)->getConnectionForTable('pages');
$connection->transactional(static function ($connection): void {
    if ((int) $connection->count('*', 'pages', []) !== 0) {
        throw new RuntimeException('Root page creation requires an empty pages table.');
    }
    $now = time();
    $connection->insert('pages', [
        'pid' => 0,
        'crdate' => $now,
        'tstamp' => $now,
        'title' => 'Home',
        'slug' => '/',
        'doktype' => 1,
        'is_siteroot' => 1,
        'perms_userid' => 1,
        'perms_groupid' => 1,
        'perms_user' => 31,
        'perms_group' => 31,
        'perms_everybody' => 1,
    ]);
    if ((int) $connection->lastInsertId() !== 1) {
        throw new RuntimeException('Expected root page UID 1 for the generated site configuration. Use a fresh database.');
    }
});
echo $connection->fetchOne('SELECT VERSION()'), PHP_EOL;
