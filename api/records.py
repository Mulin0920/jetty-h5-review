"""Storage for synthetic sessions only. One API worker, opaque tokens and bounded retention."""
import asyncio,copy,hashlib,hmac,json,os,secrets
from datetime import datetime,timezone,timedelta
from contextlib import asynccontextmanager
from pathlib import Path
from fastapi import HTTPException
UTC=timezone.utc
def now():return datetime.now(UTC)
def reject(status,code,reason):raise HTTPException(status_code=status,detail={'code':code,'message':reason})
def token_id(t):return hashlib.sha256(t.encode('ascii','replace')).hexdigest()
def readkey(name):
    d=Path(os.environ['JETTY_KEYS'])
    s=(d/name).read_text().strip()
    if len(s)<30:raise RuntimeError('Demo key missing')
    return s

class Repository:
    def __init__(self):
        self.mode=os.getenv('DEMO_STORE','memory')
        if self.mode not in ('memory','postgres'):raise RuntimeError('Unsupported mock store')
        self.items={}
        self.lock=asyncio.Lock()
        self.key=secrets.token_bytes(32)
        self.pg=self.cache=None
    async def connect(self):
        if self.mode=='postgres':
            import asyncpg
            from valkey.asyncio import Valkey
            self.key=readkey('event-key').encode()
            self.pg=await asyncpg.create_pool(host=os.getenv('JETTY_DB','db'),database='postgres',user='jetty',
                password=readkey('database'),min_size=1,max_size=4,command_timeout=12)
            opts={'unix_socket_path':os.environ['JETTY_SOCKET']} if os.getenv('JETTY_SOCKET') else {'host':'cache','password':readkey('cache')}
            self.cache=Valkey(**opts,socket_timeout=3,decode_responses=True)
            await self.cache.ping()
            await self.pg.execute('CREATE TABLE IF NOT EXISTS synthetic_sessions (sid uuid PRIMARY KEY, expires timestamptz NOT NULL, body jsonb NOT NULL)')
            await self.pg.execute('CREATE INDEX IF NOT EXISTS synthetic_expiry ON synthetic_sessions (expires)')
        await self.sweep()
    async def disconnect(self):
        if self.cache is not None:await self.cache.aclose()
        if self.pg is not None:await self.pg.close()
    async def sweep(self):
        async with self.lock:
            if self.pg:
                removed=await self.pg.fetch('DELETE FROM synthetic_sessions WHERE expires<=now() RETURNING sid')
                for row in removed:await self.cache.delete('alive:'+str(row['sid']))
            else:
                for k in list(self.items):
                    if datetime.fromisoformat(self.items[k]['until'])<=now():self.items.pop(k,None)
    async def _save(self,d):
        sid=d['sid']
        if self.pg:
            ttl=max(1,int((datetime.fromisoformat(d['until'])-now()).total_seconds()))
            # The cache is deliberately disposable. No applicant information or token goes into it.
            await self.cache.set('alive:'+sid,'1',ex=ttl)
            await self.pg.execute('INSERT INTO synthetic_sessions(sid,expires,body) VALUES ($1,$2,$3) ON CONFLICT(sid) DO UPDATE SET body=excluded.body',
                    sid,datetime.fromisoformat(d['until']),json.dumps(d,ensure_ascii=False))
        else:self.items[sid]=copy.deepcopy(d)
    async def _erase(self,sid):
        if self.pg:
            await self.pg.execute('DELETE FROM synthetic_sessions WHERE sid=$1',sid)
            await self.cache.delete('alive:'+sid)
        self.items.pop(sid,None)
    async def insert(self,d):
        async with self.lock:await self._save(d)
    @asynccontextmanager
    async def open(self,sid,token,write=False):
        if not token or len(token)>150:reject(401,'SESSION','需要当前会话，请重新开始演示。')
        async with self.lock:
            if self.pg:
                value=await self.pg.fetchval('SELECT body FROM synthetic_sessions WHERE sid=$1',sid)
                d=json.loads(value)if value else None
            else:d=copy.deepcopy(self.items.get(sid))
            if not d or not hmac.compare_digest(d['digest'],token_id(token)):
                reject(401,'SESSION','演示会话已失效，请重新开始。')
            if datetime.fromisoformat(d['until'])<=now():
                await self._erase(sid);reject(410,'EXPIRED','本次演示的保存期限已过。')
            yield d
            if d.get('purge'):await self._erase(sid)
            elif write:await self._save(d)
    def emit(self,d,kind):
        # Synthetic webhook receiver, intentionally no network delivery.
        obj={'event':kind,'candidate_id':d['candidate']['id'],'version':d['version'],'at':now().isoformat()}
        raw=json.dumps(obj,sort_keys=True,separators=(',',':')).encode()
        sig=hmac.new(self.key,raw,'sha256').hexdigest()
        if not hmac.compare_digest(hmac.digest(self.key,raw,'sha256').hex(),sig):raise RuntimeError('Fixture signature mismatch')
        d['outbox'].append({'body':obj,'signature':sig,'state':'verified_by_local_fixture'})

