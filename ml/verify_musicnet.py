"""Stream the 11 GB MusicNet archive, resuming dropped connections at the exact byte; check MD5; keep only the first 40 MB (the labels)."""
import hashlib, urllib.request, time, sys
U = 'https://zenodo.org/api/records/5120004/files/musicnet.tar.gz/content'; SIZE = 11097394998; MD5 = '844764911fa0d5b97c97da944a057590'
h = hashlib.md5(); n = 0; fails = 0; out = open('data/raw/musicnet/prefix.bin', 'wb')
while n < SIZE:
    start = n
    try:
        r = urllib.request.urlopen(urllib.request.Request(U, headers={'Range': f'bytes={n}-'}), timeout=60)
        if n and (r.status != 206 or not r.headers['Content-Range'].startswith(f'bytes {n}-')): sys.exit(f'no resume support: {r.status}')
        while b := r.read(1 << 20):
            h.update(b)
            if n < 40_000_000: out.write(b[:40_000_000 - n])
            n += len(b)
    except Exception as e: print(n, repr(e)[:100], flush=True)
    fails = 0 if n - start > 1_000_000 else fails + 1
    if fails > 20: sys.exit(f'gave up at {n}')
    if n < SIZE: time.sleep(min(60, 3 * (1 + fails)))
out.close(); print('bytes', n, 'md5', h.hexdigest(), 'OK' if n == SIZE and h.hexdigest() == MD5 else 'MISMATCH')
