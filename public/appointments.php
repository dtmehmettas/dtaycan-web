<?php
function appointmentFields(array $input): array
{
    if (($input['kvkk'] ?? '') !== 'on' || ($input['site'] ?? '') !== '') {
        throw new InvalidArgumentException();
    }
    $data = [];
    foreach (['ad'=>80, 'telefon'=>24, 'konu'=>100, 'zaman'=>80, 'not'=>500] as $key=>$max) {
        $value = $input[$key] ?? '';
        if (!is_string($value) || strlen($value) > 4*$max ||
            !preg_match('/^.{0,' . $max . '}$/usD', $value)) throw new InvalidArgumentException();
        $value = trim(str_replace(["\r", "\n"], ' ', $value));
        if (preg_match('/\p{Cc}/u', $value) || (!in_array($key, ['not','zaman'], true) && $value === '')) {
            throw new InvalidArgumentException();
        }
        $data[$key] = $value;
    }
    $phone = strtr($data['telefon'], array_combine(
        preg_split('//u', '۰۱۲۳۴۵۶۷۸۹٠١٢٣٤٥٦٧٨٩', -1, PREG_SPLIT_NO_EMPTY),
        str_split('01234567890123456789')));
    if (!preg_match('/^\+?[0-9 ().-]+$/D', $phone) ||
        !preg_match('/^[0-9]{10,15}$/D', preg_replace('/\D/', '', $phone))) {
        throw new InvalidArgumentException();
    }
    $data['telefon'] = $phone;
    $options = json_decode(file_get_contents(__DIR__.'/appointment-options.json'), true);
    $lang = $input['dil'] ?? 'tr';
    if (!is_string($lang) || !isset($options[$lang])) throw new InvalidArgumentException();
    foreach (['konu','zaman'] as $key) {
        if (!in_array($data[$key], $options[$lang][$key] ?? [''], true)) throw new InvalidArgumentException();
    }
    $data['dil'] = $lang;
    return $data;
}

// One private file per request. Never truncate a previous record.
function storeAppointment(string $dir, array $data, string $ip): string
{
    umask(0077);
    if (!is_dir($dir) && !@mkdir($dir, 0700) && !is_dir($dir)) throw new RuntimeException();
    if (is_link($dir) || (fileperms($dir) & 0077)) throw new RuntimeException();
    $lock = fopen($dir.'/.lock', 'c');
    if (!$lock || !flock($lock, LOCK_EX)) throw new RuntimeException();
    try {
        $now = time();
        $rate = $dir.'/.rate';
        $recent = is_file($rate) ? json_decode(file_get_contents($rate), true) : [];
        $recent = array_filter($recent, function ($ts) use ($now) { return $ts > $now-20; });
        $keys = ['tel'.hash('sha256', preg_replace('/\D/', '', $data['telefon']))];
        if ($ip !== '') $keys[] = 'ip'.hash('sha256', $ip);
        foreach ($keys as $key) {
            if (isset($recent[$key])) throw new RuntimeException('rate', 429);
            $recent[$key] = $now;
        }
        $path = $dir.'/'.bin2hex(random_bytes(16)).'.pending';
        $json = json_encode(['created'=>$now, 'kvkk'=>true, 'fields'=>$data], JSON_THROW_ON_ERROR);
        $tmp = $path.'.tmp';
        $file = fopen($tmp, 'xb');
        if (!$file) throw new RuntimeException();
        try {
            if (fwrite($file, $json) !== strlen($json) || !fflush($file) ||
                (function_exists('fsync') && !fsync($file))) throw new RuntimeException();
        } finally {
            fclose($file);
        }
        if (!rename($tmp, $path)) throw new RuntimeException();
        $encoded = json_encode($recent);
        if (file_put_contents($rate.'.tmp', $encoded) !== strlen($encoded) || !rename($rate.'.tmp', $rate)) {
            error_log('Appointment rate state write failed');
        }
        return $path;
    } finally {
        if (isset($tmp) && is_file($tmp)) unlink($tmp);
        fclose($lock);
    }
}

function notifyAppointment(string $path, array $data, callable $send): void
{
    $body = "Ad Soyad: {$data['ad']}\nTelefon: {$data['telefon']}\nKonu: {$data['konu']}\n"
          . "Zaman: {$data['zaman']}\nNot: {$data['not']}\nTarih: ".date('c');
    try {
        if ($send('info@dtaycan.com.tr', 'Randevu talebi', $body, 'randevu@dtaycan.com.tr', 'dtaycan.com.tr randevu')
            && rename($path, $path.'.sent')) return;
    } catch (Throwable $e) {
        // Preserve the pending request even if the transport throws.
    }
    error_log('Appointment notification pending: '.basename($path));
}
