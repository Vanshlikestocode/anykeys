"""best.pt -> web/public/model.bin (int8, one scale per row) + parity fixture for the JS test."""
import json, struct, numpy as np, torch, pickle
from common import *; from model import Net
q = torch.load('data/best.pt', weights_only=False); net = Net(**q['cfg']); sd = q['net']
body, ts, quant = b'', [], {}
for k, v in sd.items():
    w = v.detach().cpu().numpy().astype(np.float32); m = w.reshape(w.shape[0], -1)
    s = np.abs(m).max(1) / 127 + 1e-12; i8 = np.round(m / s[:, None]).clip(-127, 127).astype(np.int8)
    quant[k] = torch.tensor((i8 * s[:, None]).reshape(w.shape), dtype=torch.float32)
    at = len(body); body += i8.tobytes(); body += b'\0' * (-len(body) % 4); sc = len(body); body += s.astype('<f4').tobytes()
    ts.append(dict(name=k, shape=list(w.shape), at=at, scaleAt=sc))
cfg = {k: q['cfg'][k] for k in ('d', 'e', 'layers')}
head = json.dumps(dict(cfg=cfg, tensors=ts, bytes=len(body)), separators=(',', ':')).encode(); head += b' ' * (-(len(head)) % 4)
open('web/public/model.bin', 'wb').write(struct.pack('<I', len(head)) + head + body); print('bytes', len(head) + len(body))
net.load_state_dict(quant); net.eval()
D = pickle.load(open('data/proc/all.pkl', 'rb')); p = D['held'][0]; C = p['C'][:21].astype(int); d = gap_bin(np.diff(p['T'][:21])); g = gesture(np.diff(C[:, 0]))
t = lambda a: torch.tensor(np.asarray(a))[None]
with torch.no_grad():
    top, low, ng, nd = net(t(C[:-1]), t(d), t(g), t(C[1:]))
fix = dict(prev=[[int(x) for x in c if x < STOP] for c in C[:-1]], cur=[[int(x) for x in c if x < STOP] for c in C[1:]], d=d.tolist(), g=g.tolist(),
    top=top[0].numpy().round(4).tolist(), low0=low[0, :, 0].numpy().round(4).tolist(), ng=ng[0].numpy().round(4).tolist(), nd=nd[0].numpy().round(4).tolist())
json.dump(fix, open('web/tests/parity.json', 'w'))
