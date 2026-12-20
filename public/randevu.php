<?php
require_once __DIR__ . '/smtp.php';
require_once __DIR__ . '/appointments.php';

header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: private, no-store');
ini_set('display_errors', '0');
if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    header('Allow: POST');
    http_response_code(405);
    exit('{"ok":false}');
}
if (isset($_SERVER['HTTP_ORIGIN']) && !in_array($_SERVER['HTTP_ORIGIN'],
    ['https://dtaycan.com.tr', 'https://www.dtaycan.com.tr'], true)) {
    http_response_code(403);
    exit('{"ok":false}');
}
try {
    $data = appointmentFields($_POST);
    $ip = $_SERVER['REMOTE_ADDR'] ?? '';
    // Only trust the proxy header when the origin is restricted to Cloudflare.
    if (getenv('DT_CLOUDFLARE_ONLY') === '1' && filter_var($_SERVER['HTTP_CF_CONNECTING_IP'] ?? '', FILTER_VALIDATE_IP)) {
        $ip = $_SERVER['HTTP_CF_CONNECTING_IP'];
    }
    $path = storeAppointment(dirname(__DIR__) . '/dt-appointments', $data, $ip);
} catch (Throwable $e) {
    $status = $e instanceof InvalidArgumentException ? 422 : ($e->getCode() === 429 ? 429 : 503);
    if ($status === 429) header('Retry-After: 20');
    if ($status === 503) error_log('Appointment storage failed');
    http_response_code($status);
    exit('{"ok":false}');
}
ignore_user_abort(true);
echo '{"ok":true}';
if (function_exists('fastcgi_finish_request')) fastcgi_finish_request();
notifyAppointment($path, $data, 'dtaycan_smtp_send');
