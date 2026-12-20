<?php
// CLI only. Run outside the document root. Dry run unless explicitly enabled.
if (PHP_SAPI !== 'cli' || !isset($argv[1]) || basename($argv[1]) !== 'dt-appointments') exit(1);
$dir = $argv[1];
if (is_link($dir) || !is_dir($dir) || (fileperms($dir)&0077)) exit(1);
$apply = ($argv[2] ?? '') === '--apply';
$lock = fopen($dir.'/.lock', 'c');
if (!$lock || !flock($lock, LOCK_EX)) exit(1);
$pending = $expired = $errors = 0;
foreach (new DirectoryIterator($dir) as $entry) {
    if (!$entry->isFile() || $entry->isLink()) continue;
    $name = $entry->getFilename();
    $age = time() - $entry->getMTime();
    if (preg_match('/^[a-f0-9]{32}\.pending(\.sent)?$/D', $name)) {
        if (substr($name,-8) === '.pending' && $age > 300) $pending++;
        // Conservative upper bound from receipt, including the daily job interval.
        if ($age < 364 * 86400) continue;
    } elseif (!preg_match('/^(\.rate(\.tmp)?|[a-f0-9]{32}\.pending\.tmp)$/D', $name) || $age < 86400) {
        continue;
    }
    $expired++;
    if ($apply && !unlink($entry->getPathname())) $errors++;
}
fclose($lock);
echo "pending=$pending expired=$expired errors=$errors apply=".(int)$apply."\n";
exit($errors || $pending ? 2 : 0);
