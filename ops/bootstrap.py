"""Prepare non-public credentials for the isolated Compose test environment."""
import secrets,os
from pathlib import Path
def persist(file,generate):
    f=Path(file)
    if not f.exists():
        fd=os.open(f,os.O_CREAT|os.O_EXCL|os.O_WRONLY,0o400)
        with os.fdopen(fd,'w')as pipe:pipe.write(generate)
        f.chmod(0o444)
    return f.read_text()
pw=persist('/runtime/database',secrets.token_urlsafe(48))
persist('/pg/pass',pw)
persist('/runtime/event-key',secrets.token_urlsafe(54))
access=persist('/runtime/cache',secrets.token_hex(42))
persist('/cache/service.conf','bind 0.0.0.0\nprotected-mode yes\nrequirepass '+access+'\nappendonly no\nsave ""\n')

