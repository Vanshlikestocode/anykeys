"""python train.py MINUTES  -- resumes from data/ckpt.pt; keeps best on val."""
import sys, time, pickle, os, numpy as np, torch, torch.nn.functional as F
from common import *; from model import Net
dev = 'mps'; L, B = 192, 64; mins = float(sys.argv[1]); t_end = time.time() + 60 * mins
D = pickle.load(open('data/proc/all.pkl', 'rb'))
rng = np.random.default_rng(int(time.time()))
def seq(p, i, aug):
    T, C = p['T'][i:i + L + 2], p['C'][i:i + L + 2].astype(int)
    dt = np.diff(T)
    if aug:
        # a person's tapping: overall tempo, drift, jitter
        dt = dt * rng.uniform(.6, 1.6) * np.exp(rng.normal(0, .12, len(dt)))
        lo, hi = C[C < STOP].min(), C[C < STOP].max()
        s = rng.integers(max(-6, -lo), min(6, NP_ - 1 - hi) + 1) if rng.random() < .9 else 0
        C = np.where(C < STOP, C + s, STOP)
    g = gesture(np.diff(C[:, 0])); d = gap_bin(dt)
    n = len(g); out = [np.zeros((L + 1, K), int) + STOP, np.zeros(L + 1, int), np.full(L + 1, 3), np.zeros((L + 1, K), int) + STOP, np.zeros(L + 1)]
    out[0][:n] = C[:-1]; out[1][:n] = d; out[2][:n] = g; out[3][:n] = C[1:]; out[4][:n] = 1
    return out
tr = D['train']; w = np.array([len(p['T']) ** .75 for p in tr]); w /= w.sum()
def batch(ps, aug):
    xs = [seq(p, rng.integers(0, max(1, len(p['T']) - L)), aug) for p in ps]
    return [torch.tensor(np.stack(z)).to(dev) if i < 4 else torch.tensor(np.stack(z), dtype=torch.float32).to(dev) for i, z in enumerate(zip(*xs))]
def losses(net, b):
    prev, d, g, c, m = b
    top, low, ng, nd = net(prev, d, g, c)
    ce = lambda lo, y, mm: (F.cross_entropy(lo.reshape(-1, lo.shape[-1]), y.reshape(-1), reduction='none') * mm.reshape(-1)).sum() / mm.sum().clamp(min=1)
    lt = ce(top, c[..., 0].clamp(max=NP_ - 1), m)   # padding is masked out
    ml = m.unsqueeze(-1) * torch.cat([torch.ones_like(m).unsqueeze(-1), (c[..., 1:K - 1] != STOP).float()], -1)
    ll = ce(low, c[..., 1:], ml)
    m2 = m[:, 1:]; lg = ce(ng[:, :-1], g[:, 1:], m2); ld = ce(nd[:, :-1], d[:, 1:], m2)
    acc = ((top.argmax(-1) == c[..., 0]) * m).sum() / m.sum()
    return lt + ll + .4 * lg + .4 * ld, (lt, ll, lg, ld, acc)
net = Net().to(dev); opt = torch.optim.AdamW(net.parameters(), 1.5e-3, weight_decay=.02); st = dict(step=0, best=9)
total = 8000   # shared GPU, about 2 steps/s
if os.path.exists('data/ckpt.pt'):
    q = torch.load('data/ckpt.pt', weights_only=False); net.load_state_dict(q['net']); opt.load_state_dict(q['opt']); st = q['st']
keep, rng = rng, np.random.default_rng(1)   # same validation windows in every chunk
vb = [batch([D['val'][i] for i in rng.integers(0, len(D['val']), B)], False) for _ in range(6)]; rng = keep
if not st.get('fixed_val'): st.update(best=9, fixed_val=True)
t0 = time.time(); s0 = st['step']
while time.time() < t_end and st['step'] < total:
    lr = 1.5e-3 * min(1, st['step'] / 500) * (.5 + .5 * np.cos(np.pi * st['step'] / total)) + 1e-5
    for pg in opt.param_groups: pg['lr'] = lr
    net.train(); loss, _ = losses(net, batch([tr[i] for i in rng.choice(len(tr), B, p=w)], True))
    opt.zero_grad(); loss.backward(); torch.nn.utils.clip_grad_norm_(net.parameters(), 1.); opt.step(); st['step'] += 1
    if st['step'] % 500 == 0:
        net.eval()
        with torch.no_grad(): v = np.mean([[x.item() for x in losses(net, b)[1]] for b in vb], 0)
        print(st['step'], f"{(st['step']-s0)/(time.time()-t0):.1f}/s train {loss.item():.3f} val top {v[0]:.3f} low {v[1]:.3f} g {v[2]:.3f} d {v[3]:.3f} acc {v[4]:.3f}", flush=True)
        if v[0] + v[1] < st['best'] : st['best'] = v[0] + v[1]; torch.save(dict(net=net.state_dict(), cfg=net.cfg, step=st['step']), 'data/best.pt')
        torch.save(dict(net=net.state_dict(), opt=opt.state_dict(), st=st), 'data/ckpt.pt')
torch.save(dict(net=net.state_dict(), opt=opt.state_dict(), st=st), 'data/ckpt.pt'); print('params', sum(p.numel() for p in net.parameters()))
