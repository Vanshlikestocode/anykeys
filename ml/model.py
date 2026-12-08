import torch, torch.nn as nn, torch.nn.functional as F
from common import NP_, STOP, K, NG, NGAP
class Net(nn.Module):
    """One GRU step per press. Small on purpose: hand-written JS runs it inside the key handler."""
    def __init__(s, d=384, e=192, layers=2, drop=0.15):
        super().__init__(); s.cfg = dict(d=d, e=e, layers=layers)
        s.pitch = nn.Embedding(NP_ + 1, e); s.topemb = nn.Embedding(NP_ + 1, e)
        s.gemb = nn.Embedding(NG, e); s.demb = nn.Embedding(NGAP, e)
        s.rnn = nn.GRU(e * 2, d, layers, batch_first=True, dropout=drop if layers > 1 else 0); s.drop = nn.Dropout(drop)
        s.top = nn.Linear(d + e, NP_)                       # highest note, given state and gesture
        s.low1 = nn.Linear(d + e, e); s.low2 = nn.Linear(e, NP_ + 1)  # next lower note or STOP
        s.nx1 = nn.Linear(d + e, e); s.nxg = nn.Linear(e, NG); s.nxd = nn.Linear(e, NGAP)   # duet: next gesture and gap
    def chord(s, c):  # c [...,K] -> summary of a press
        m = (c != STOP).unsqueeze(-1)
        return s.topemb(c[..., 0]) + (s.pitch(c) * m).sum(-2)
    def forward(s, prev, d, g, c=None, h=None):
        x = torch.cat([s.chord(prev), s.gemb(g) + s.demb(d)], -1)
        o, h = s.rnn(s.drop(x), h); o = s.drop(o)
        top = s.top(torch.cat([o, s.gemb(g)], -1))
        if c is None: return o, top, h
        acc = torch.zeros_like(s.pitch(c[..., 0])); low = []
        for k in range(K - 1):
            acc = acc + s.pitch(c[..., k]) * (c[..., k] != STOP).unsqueeze(-1)
            low.append(s.lower(o, acc))
        n = F.relu(s.nx1(torch.cat([o, s.chord(c)], -1)))
        return top, torch.stack(low, -2), s.nxg(n), s.nxd(n)
    def lower(s, o, acc): return s.low2(F.relu(s.low1(torch.cat([o, acc], -1))))
