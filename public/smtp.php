<?php
// Doğrudan MX teslimi ile e-posta gönderimi.
// Natro paylaşımlı hostingde PHP mail() kapalı (disable_functions); 25/587 portları açık.
// Alıcının MX sunucusuna (info@dtaycan.com.tr için Cloudflare Email Routing) SMTP ile bağlanıp
// mesajı teslim ederiz; Cloudflare da hotmail'e yönlendirir. Şifre/hesap gerekmez.
// SPF: dtaycan.com.tr TXT kaydında ip4:89.19.29.128 var, bu yüzden randevu@dtaycan.com.tr göndericisi geçer.

function dtaycan_smtp_send(string $to, string $subject, string $body, string $from, string $fromName = 'dtaycan.com.tr', ?string &$log = null): bool
{
    $log = '';
    $domain = substr(strrchr($to, '@'), 1);
    $hosts = [];
    if (getmxrr($domain, $mxs, $weights)) {
        array_multisort($weights, SORT_ASC, $mxs);
        $hosts = $mxs;
    }
    if (!$hosts) return false;

    $fromDomain = substr(strrchr($from, '@'), 1);
    $msgId = '<' . bin2hex(random_bytes(12)) . '@' . $fromDomain . '>';
    $headers = "From: =?UTF-8?B?" . base64_encode($fromName) . "?= <$from>\r\n"
        . "To: <$to>\r\n"
        . "Subject: =?UTF-8?B?" . base64_encode($subject) . "?=\r\n"
        . "Date: " . date('r') . "\r\n"
        . "Message-ID: $msgId\r\n"
        . "MIME-Version: 1.0\r\n"
        . "Content-Type: text/plain; charset=UTF-8\r\n"
        . "Content-Transfer-Encoding: base64\r\n";
    $data = $headers . "\r\n" . chunk_split(base64_encode($body));
    foreach ($hosts as $host) {
        $host = rtrim($host, '.');
        if (!$host) continue;
        $context = stream_context_create(['ssl'=>[
            'peer_name'=>$host, 'verify_peer'=>true, 'verify_peer_name'=>true
        ]]);
        $sock = @stream_socket_client("tcp://$host:25", $errno, $errstr, 4, STREAM_CLIENT_CONNECT, $context);
        if (!$sock) continue;
        try {
            stream_set_timeout($sock, 5);
            $expect = function ($code, $command = null) use ($sock) {
                if ($command !== null && fwrite($sock, $command."\r\n") !== strlen($command)+2) return false;
                $reply = '';
                while (($line = fgets($sock, 1024)) !== false) {
                    if (substr($line, 0, 3) !== $code || strlen($reply) > 16384) return false;
                    $reply .= $line;
                    if (substr($line, 3, 1) === ' ') return $reply;
                    if (substr($line, 3, 1) !== '-') return false;
                }
                return false;
            };
            if (!$expect('220') || !($ehlo = $expect('250', "EHLO $fromDomain")) ||
                !preg_match('/^250[ -]STARTTLS\s*$/mi', $ehlo) || !$expect('220', 'STARTTLS') ||
                !@stream_socket_enable_crypto($sock, true, STREAM_CRYPTO_METHOD_TLS_CLIENT) ||
                !$expect('250', "EHLO $fromDomain") ||
                !$expect('250', "MAIL FROM:<$from>") ||
                !$expect('250', "RCPT TO:<$to>") || !$expect('354', 'DATA')) continue;
            // Avoid duplicate delivery if the acknowledgement is lost.
            return (bool)$expect('250', $data.'.');
        } finally {
            fclose($sock);
        }
    }
    return false;
}
