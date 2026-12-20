"""Run the actual handler in an isolated directory with DNS and SMTP disabled."""
import json, shutil, subprocess, tempfile
from pathlib import Path

with tempfile.TemporaryDirectory() as tmp:
    root = Path(tmp)
    public = root/'public'
    public.mkdir()
    for file in ['randevu.php','appointments.php','smtp.php','appointment-options.json']:
        shutil.copy(Path('public')/file,public)
    fields = dict(ad='Test', telefon='05555555555', konu='Genel muayene',
                  zaman='Fark etmez', kvkk='on')
    def submit(status, origin='https://dtaycan.com.tr', method='POST'):
        proc = subprocess.run(['php','-d','disable_functions=getmxrr,stream_socket_client','-r',"""
            function getmxrr($domain,&$mx,&$weight) { return false; }
            $_SERVER['REQUEST_METHOD']=$argv[1];
            $_SERVER['HTTP_ORIGIN']=$argv[2];
            $_POST=json_decode($argv[3],true);
            http_response_code(200);
            register_shutdown_function(function(){fwrite(STDERR,"status=".http_response_code());});
            require 'public/randevu.php';
        """,method,origin,json.dumps(fields)],cwd=root,capture_output=True,text=True,check=True)
        assert proc.stderr.endswith('status='+str(status)),proc.stderr
        assert json.loads(proc.stdout)=={'ok':status==200}
    submit(405,method='GET')
    submit(403,origin='https://offline.test')
    store = root/'dt-appointments'
    store.mkdir(mode=0o755)
    store.chmod(0o755)
    submit(503)
    store.chmod(0o700)
    submit(200)
    submit(429)
    assert len(list(store.glob('*.pending'))) == 1
    print('Endpoint responses and MX outage OK')
