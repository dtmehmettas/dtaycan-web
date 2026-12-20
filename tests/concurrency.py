from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
import subprocess, tempfile, json

def write(i):
    subprocess.run(['php','-r',"""require 'public/appointments.php';
        storeAppointment($argv[1], ['telefon'=>$argv[2]], '');""",str(store),str(i)],check=True)

with tempfile.TemporaryDirectory() as tmp:
    store = Path(tmp)/'dt-appointments'
    with ThreadPoolExecutor(max_workers=8) as pool:
        list(pool.map(write,range(32)))
    files = list(store.glob('*.pending'))
    assert {json.loads(f.read_text())['fields']['telefon'] for f in files} == set(map(str,range(32)))
    import os
    old = files[0].rename(files[0].with_suffix('.pending.sent'))
    os.utime(old,(1,1))
    cmd = ['php','ops/retention.php',str(store)]
    subprocess.run(cmd,check=True)
    assert old.exists()
    subprocess.run(cmd+['--apply'],check=True)
    assert not old.exists() and len(list(store.glob('*.pending'))) == 31
    print('32 concurrent writes and retention OK')
