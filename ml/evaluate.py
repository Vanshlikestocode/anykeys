"""The kill gate, marks 1-6 (PRD.md). python evaluate.py -> data/proof.json. Test sets are touched only here."""
import pickle, json, sys, collections, numpy as np, torch
from common import *; from model import Net
D = pickle.load(open('data/proc/all.pkl', 'rb')); dev = 'cpu'; torch.set_num_threads(4)
q = torch.load('data/best.pt', weights_only=False); net = Net(**q['cfg']); net.load_state_dict(q['net']); net.eval()
rng = np.random.default_rng(7); torch.manual_seed(7)
TEMP = .6            # shipped sampling temperature (top note)
MAJ = np.array([6.35,2.23,3.48,2.33,4.38,4.09,2.52,5.19,2.39,3.66,2.29,2.88]); MIN = np.array([6.33,2.68,3.52,5.38,2.60,3.53,2.54,4.75,3.98,2.69,3.34,3.17])
PROF = np.stack([np.roll((p - p.mean()) / p.std(), k) for p in (MAJ, MIN) for k in range(12)])
SC = {0: [0,2,4,5,7,9,11], 1: [0,2,3,5,7,8,10]}
def arrs(p):
    C = p['C'].astype(int); return C[:-1], gap_bin(np.diff(p['T'])), gesture(np.diff(C[:, 0])), C[1:]
def keys(C):
    """Key before each press, from the last 64 presses' notes."""
    pc = np.zeros((len(C), 12))
    for k in range(K):
        ok = C[:, k] < STOP; np.add.at(pc, (np.where(ok)[0], (C[ok, k] + LO) % 12), 1)
    cs = np.vstack([np.zeros(12), np.cumsum(pc, 0)]); out = []
    for t in range(1, len(C) + 1):
        h = cs[t] - cs[max(0, t - 64)]; out.append(int(np.argmax(PROF @ (h - h.mean()))))
    return np.array(out)     # key known after presses 0..t-1 -> used for press t (index t-1)
def scale_notes(key): return [i for i in range(NP_) if ((i + LO - key % 12) % 12) in SC[key // 12]]
SN = [scale_notes(k) for k in range(24)]
def snap(prev, g, key, deg):
    if g == 3: return prev
    n = SN[key]; s = 1 if g > 3 else -1
    c = [x for x in n if x > prev] if s > 0 else [x for x in n if x < prev][::-1]
    return c[min(deg[abs(g - 3)], len(c)) - 1] if c else prev
tune = [D['train'][i] for i in rng.choice(len(D['train']), min(400, len(D['train'])), False)]
def fit():
    hit = {m: np.zeros(13) for m in (1, 2, 3)}; tab = collections.defaultdict(collections.Counter)
    for p in tune:
        prev, d, g, c = arrs(p); ks = keys(p['C'].astype(int))
        for t in range(len(g)):
            key = ks[t]; m = abs(g[t] - 3)
            tab[(key // 12, (prev[t, 0] + LO - key) % 12, g[t])][c[t, 0] - prev[t, 0]] += 1
            if m and t % 5 == 0:
                for n in range(1, 13): hit[m][n] += snap(prev[t, 0], g[t], key, {m: n}) == c[t, 0]
    return {m: int(hit[m].argmax()) for m in hit}, {k: v.most_common(1)[0][0] for k, v in tab.items()}
DEG, TAB = fit(); print('baseline degrees', DEG, 'rules', len(TAB), flush=True)
t = lambda a: torch.tensor(np.asarray(a))[None]
@torch.no_grad()
def forward(p, pg=None, pd=None):
    prev, d, g, c = arrs(p); g2 = g if pg is None else pg(g); d2 = d if pd is None else pd(d)
    top, low, ng, nd = net(t(prev), t(d2), t(g2), t(c)); return top[0], low[0], c, prev, d, g
def recording(p):
    top, low, c, prev, d, g = forward(p); y = torch.tensor(c[:, 0]); lp = top.log_softmax(-1); ks = keys(p['C'].astype(int))
    A = np.array([snap(prev[i, 0], g[i], ks[i], DEG) for i in range(len(g))])
    Bb = np.array([prev[i, 0] + TAB.get((ks[i] // 12, (prev[i, 0] + LO - ks[i]) % 12, g[i]), 0) for i in range(len(g))])
    perm = rng.permutation(len(g))
    nll = -lp[range(len(y)), y].numpy()
    l2 = -forward(p, pg=lambda z: z[perm])[0].log_softmax(-1)[range(len(y)), y].numpy()
    l3 = -forward(p, pd=lambda z: z[perm])[0].log_softmax(-1)[range(len(y)), y].numpy()
    # harmony: greedy lower notes given the true top note, vs scale triad under it
    H = np.zeros(3); Hb = np.zeros(3)
    with torch.no_grad():
        prevt, dd, gg = t(prev), t(d), t(g); o, _, _ = net(prevt, dd, gg); o = o[0]
        acc = net.pitch(y); alive = torch.ones(len(y), dtype=torch.bool); last = y.clone(); got = []
        for k in range(K - 1):
            lo = net.lower(o, acc); idx = torch.arange(NP_ + 1)[None]; lo = lo.masked_fill((idx >= last[:, None]) & (idx != STOP), -1e9)
            n = lo.argmax(-1); alive &= n != STOP; got.append(torch.where(alive, n, STOP)); acc = acc + net.pitch(n) * alive[:, None]; last = torch.where(alive, n, last)
        got = torch.stack(got, -1).numpy()
    for i in range(len(y)):
        f = lambda xs: {(x + LO) % 12 for x in xs if x < STOP}
        real = f(c[i, 1:])
        m = f(got[i]); sc = [x for x in SN[ks[i]] if x < c[i, 0]]; b = f([sc[-2], sc[-4]]) if len(sc) > 4 else set()
        if not real: b = set()        # generous: the triad baseline is told when the pianist played one note
        for z, acc_ in ((m, H), (b, Hb)): acc_ += [len(z & real), len(z), len(real)]
    return dict(n=len(y), M=(lp.argmax(-1) == y).float().sum().item(), A=(A == c[:, 0]).sum(), B=(Bb == c[:, 0]).sum(),
        mv=(g != 3).sum(), Mm=((lp.argmax(-1).numpy() == c[:, 0]) & (g != 3)).sum(), Am=((A == c[:, 0]) & (g != 3)).sum(), Bm=((Bb == c[:, 0]) & (g != 3)).sum(),
        nll=nll.sum(), nllg=l2.sum(), nlld=l3.sum(), H=H, Hb=Hb)
def boot(rs, f, n=2000):
    i = rng.integers(0, len(rs), (n, len(rs))); v = [f([rs[j] for j in r]) for r in i]; return [float(f(rs)), *map(float, np.percentile(v, [2.5, 97.5]))]
S = lambda rs, k: sum(r[k] for r in rs)
def table(ps):
    rs = [recording(p) for p in ps if len(p['T']) > 30]
    f1 = lambda h: 2 * h[0] / (h[1] + h[2] + 1e-9)
    return dict(recordings=len(rs), presses=int(S(rs, 'n')), **{k: boot(rs, lambda r, k=k: S(r, k) / S(r, 'n')) for k in 'MAB'},
        M_minus_A=boot(rs, lambda r: (S(r, 'M') - S(r, 'A')) / S(r, 'n')), M_minus_B=boot(rs, lambda r: (S(r, 'M') - S(r, 'B')) / S(r, 'n')),
        moves_only={k: S(rs, k + 'm') / S(rs, 'mv') for k in 'MAB'},
        shuffled_gesture_loss=float(S(rs, 'nllg') / S(rs, 'nll') - 1), shuffled_gap_loss=boot(rs, lambda r: S(r, 'nlld') / S(r, 'nll') - 1), nll=float(S(rs, 'nll') / S(rs, 'n')),
        harmony=boot(rs, lambda r: f1(S(r, 'H'))), harmony_triad=boot(rs, lambda r: f1(S(r, 'Hb'))), harmony_gap=boot(rs, lambda r: f1(S(r, 'H')) - f1(S(r, 'Hb'))))
@torch.no_grad()
def play(prime, d, g, seed, temp=TEMP, strict=False):
    """Free-running: primed with 24 real presses, then only gestures. prime (prev,d,g)."""
    G = torch.Generator().manual_seed(seed); pv, pd_, pg = prime
    _, _, h = net(t(pv[:-1]), t(pd_[:-1]), t(pg[:-1])); prev = pv[-1].tolist(); out = []
    for i in range(len(g)):
        o, top, h = net(t([prev]), t([d[i]]), t([g[i]]), None, h); o = o[0, 0]; lo = top[0, 0] / temp
        if strict:
            ok = allowed(prev[0], int(g[i]))
            if ok: mk = torch.full_like(lo, -1e9); mk[ok] = 0; lo = lo + mk
        n = torch.multinomial(lo.softmax(-1), 1, generator=G).item(); ch = [n]; acc = net.pitch.weight[n].clone()
        for _ in range(K - 1):
            l = net.lower(o, acc); l[ch[-1]:NP_] = -1e9; x = torch.multinomial((l / temp).softmax(-1), 1, generator=G).item()
            if x == STOP: break
            ch.append(x); acc = acc + net.pitch.weight[x]
        prev = ch + [STOP] * (K - len(ch)); out.append(prev)
    return np.array(out)
if __name__ == '__main__':
    R = dict(step=q['step'], temp=TEMP, performances=table(D['test']), heldout_scores=table(D['held']))
    for c in ('Beethoven', 'Schubert'): R[c] = table([p for p in D['test'] if p['composer'] == c])
    print(json.dumps(R, indent=1), flush=True)
    # marks 3,5,6: free-running on held-out performance gestures
    idx = set(g for p in D['train'] for g in grams(p['C'][:, 0])); real = []
    ok = mv = 0; corr = []; copied = 0; nrun = 0; same = tot = 0; src = [p for p in D['test'] if len(p['T']) > 300]
    for n in range(300):
        p = src[n % len(src)]; prev, d, g, c = arrs(p); s = rng.integers(0, len(g) - 226); pr = (prev[s:s + 25], d[s:s + 25], g[s:s + 25])
        a = play(pr, d[s + 24:s + 224], g[s + 24:s + 224], n); gg = g[s + 24:s + 224]; path = np.r_[prev[s + 24, 0], a[:, 0]]
        sg = np.sign(np.diff(path)); ok += (sg == np.sign(gg - 3)).sum(); mv += len(gg)
        copied += any(x in idx for x in grams(a[:, 0])); real.append(any(x in idx for x in grams(c[s + 24:s + 224, 0]))); nrun += 1
        if n < 100:
            b = play(pr, d[s + 24:s + 56], g[s + 24:s + 56], 5000 + n); corr.append(np.corrcoef(a[:32, 0], b[:, 0])[0, 1])
    R['free'] = dict(direction=float(ok / mv), copied=copied / nrun, real_copied=float(np.mean(real)), runs=nrun, replay_corr=float(np.nanmedian(corr)))
    for p in src:
        top, *_ = forward(p); pr = (top / TEMP).softmax(-1); same += (pr ** 2).sum().item(); tot += len(pr)
    R['free']['same_note'] = same / tot
    print(R['free']); json.dump(R, open('data/proof.json', 'w'), indent=1)
