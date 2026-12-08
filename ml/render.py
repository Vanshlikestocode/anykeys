"""review/clips.json -> blind A/B mp3s + a listening page. Both sides: same gestures, same sampled piano, same loudness."""
import json, subprocess, numpy as np, random, os
SR = 44100; N = "A0,C1,Ds1,Fs1,A1,C2,Ds2,Fs2,A2,C3,Ds3,Fs3,A3,C4,Ds4,Fs4,A4,C5,Ds5,Fs5,A5,C6,Ds6,Fs6,A6,C7,Ds7,Fs7,A7,C8".split(',')
S = {}
for i, n in enumerate(N):
    x = np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-i', f'data/raw/salamander/{n}.mp3', '-f', 'f32le', '-ac', '1', '-ar', str(SR), '-'], capture_output=True, check=True).stdout, np.float32)
    S[21 + 3 * i] = x[max(0, np.argmax(np.abs(x) > .004) - 40):]
def mix(ev):
    L = int((ev[-1]['at'] + 5) * SR); y = np.zeros(L + SR)
    for e in ev:
        for n in e['notes']:
            b = min(S, key=lambda m: abs(m - n)); x = S[b]; r = 2 ** ((n - b) / 12); k = int(min(len(x) / r, 4 * SR)) - 2; z = np.interp(np.arange(k) * r, np.arange(len(x)), x)
            f = e['force']; z = z * (.1 + .75 * f ** 1.5) * np.exp(-np.maximum(0, np.arange(k) / SR - 2.6) / .45)
            a = int(e['at'] * SR); q = min(k, len(y) - a); y[a:a + q] += z[:q]
    y = y[:L]; rms = np.sqrt((y ** 2).mean()); y = y * (.08 / rms); return np.tanh(y)
R = random.Random(20261208); key = []; os.makedirs('review/clips', exist_ok=True); C = json.load(open('review/clips.json'))
for i, c in enumerate(C, 1):
    flip = R.random() < .5; key.append('A' if flip else 'B')          # which side is the AI
    for side, k in (('A', 'ai' if flip else 'snap'), ('B', 'snap' if flip else 'ai')):
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '1', '-i', '-', '-b:a', '160k', f'review/clips/{i:02d}{side}.mp3'], input=mix(c[k]).astype(np.float32).tobytes(), check=True)
json.dump(key, open('review/clips/answers.json', 'w'))
row = ''.join(f'<section><h2>{i}. {c["mood"]}</h2>' + ''.join(f'<p><b>{s}</b> <audio controls preload=none src="clips/{i:02d}{s}.mp3"></audio> <label><input type=radio name=q{i} value={s}> more like music</label></p>' for s in 'AB') + '</section>' for i, c in enumerate(C, 1))
open('review/listen.html', 'w').write(f'''<!doctype html><meta charset=utf-8><title>Blind listening</title><style>body{{font:17px/1.5 Georgia;max-width:640px;margin:40px auto;padding:0 16px}}h2{{font-size:19px;margin-bottom:0}}audio{{vertical-align:middle}}</style>
<h1>Which sounds more like music?</h1><p>The same untrained taps played twice: once by the AI, once by a fixed scale. Sides are shuffled. Pick one each time, then check.</p>{row}
<button onclick="const k={json.dumps(key)};let n=0,t=0;k.forEach((a,i)=>{{const c=document.querySelector('[name=q'+(i+1)+']:checked');if(c){{t++;n+=c.value===a}}}});document.getElementById('r').textContent='You picked the AI '+n+' of '+t+' times.'">Check my picks</button> <b id=r></b>''')
print('ok', len(C))
