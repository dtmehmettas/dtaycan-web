<?php
require __DIR__.'/../public/appointments.php';
function check($ok) { if (!$ok) throw new Exception('check failed'); }
$options = json_decode(file_get_contents(__DIR__.'/../public/appointment-options.json'),true);
foreach ($options as $lang=>$choices) {
    $input = ['ad'=>'Test','telefon'=>'+۹۰۵۵۵۱۲۳۴۵۶۷','kvkk'=>'on','dil'=>$lang,
              'konu'=>$choices['konu'][0],'zaman'=>$choices['zaman'][0] ?? ''];
    $data = appointmentFields($input);
    check($data['telefon'] === '+905551234567');
}
foreach (['site'=>'spam','kvkk'=>'','telefon'=>'1234','ad'=>[], 'not'=>str_repeat('a',501),
          'zaman'=>'invalid','konu'=>'invalid','dil'=>'bad'] as $field=>$bad) {
    try { appointmentFields([$field=>$bad]+$input); throw new Exception($field); }
    catch (InvalidArgumentException $expected) {}
}
$dir = sys_get_temp_dir().'/dt-'.bin2hex(random_bytes(8));
$path = storeAppointment($dir,$data,'192.0.2.1');
check(fileperms($path)%512 === 0600);
check(json_decode(file_get_contents($path),true)['fields'] === $data);
try { storeAppointment($dir,$data,'192.0.2.1'); throw new Exception('duplicate'); }
catch (RuntimeException $e) { check($e->getCode() === 429); }
notifyAppointment($path,$data,function(){return false;});
check(is_file($path));
notifyAppointment($path,$data,function(){throw new Exception();});
check(is_file($path));
notifyAppointment($path,$data,function(){return true;});
check(is_file($path.'.sent'));
chmod($dir,0755);
clearstatcache();
try { storeAppointment($dir,$data,''); throw new Exception('unsafe permissions'); }
catch (RuntimeException $e) { check($e->getCode() !== 429); }
unlink($path.'.sent');
unlink($dir.'/.rate');
unlink($dir.'/.lock');
rmdir($dir);
echo "Form tests OK\n";
