"""Shared: turning notes into press events, and gestures. Mirrored by web/src/engine (parity-tested)."""
import numpy as np
LO, HI = 21, 108            # piano range; pitch index = midi - LO
NP_ = HI - LO + 1           # 88
STOP = NP_                  # "no more notes in this press"
K = 4                       # at most 4 notes per press
# gap since last press, seconds: log bins
GAPS = np.geomspace(0.06, 4.0, 15)
NG = 7                      # -leap -skip -step same step skip leap
def gap_bin(dt): return np.searchsorted(GAPS, dt)          # 0..15
NGAP = len(GAPS) + 1
def gesture(iv):
    a = np.abs(iv); m = np.where(a == 0, 0, np.where(a <= 2, 1, np.where(a <= 5, 2, 3)))
    return 3 + np.sign(iv) * m
def allowed(prev, g):
    """Pitch indices the gesture strictly describes, from a previous top index."""
    s, m = np.sign(g - 3), abs(g - 3)
    lo, hi = [(0, 0), (1, 2), (3, 5), (6, 24)][m]
    r = [prev + s * d for d in range(lo, hi + 1)]
    return [p for p in r if 0 <= p < NP_]

def events(notes, win):
    """notes: [(onset_s, midi)] -> arrays times[T], chords[T,K] (descending pitch index, padded with STOP)."""
    notes = sorted((t, p) for t, p in notes if LO <= p <= HI)
    T, C, i = [], [], 0
    while i < len(notes):
        t0 = notes[i][0]; s = set()
        while i < len(notes) and notes[i][0] - t0 <= win: s.add(notes[i][1] - LO); i += 1
        s = sorted(s, reverse=True)
        # keep the top, the bass, and the nearest inner notes
        if len(s) > K: s = s[:K - 1] + [s[-1]]
        T.append(t0); C.append(s + [STOP] * (K - len(s)))
    return np.array(T, np.float32), np.array(C, np.int16).reshape(-1, K)

N = 16
def grams(top, n=N):
    """Non-trivial transposition-free runs of n top-note intervals (5+ distinct), as hashes."""
    iv = np.diff(np.asarray(top, int)).astype(np.int8)
    out = []
    for i in range(len(iv) - n + 1):
        w = iv[i:i + n]
        if len(set(w.tolist())) >= 5: out.append(w.tobytes())
    return out
