"""Renders the sound of the game to wav files and measures it. python3 tools/listen.py <folder>"""
import asyncio, base64, pathlib, sys, wave
import numpy as np
from playwright.async_api import async_playwright
root = pathlib.Path(__file__).resolve().parent.parent; out = pathlib.Path(sys.argv[1]); out.mkdir(parents=True, exist_ok=True); SR = 44100
JS = '''async ([what, sec, seed]) => {
  const c = new OfflineAudioContext(2, sec * 44100, 44100), a = new Sound(c, c.destination); a.seed = seed; let log = [];
  if (what !== 'race') { const t = 0.1; ({ near: () => a.near(t, 1, 0.9), crash: () => a.crash(t), bump: () => a.bump(t), scrape: () => a.scrape(t, 1), shift: () => a.shift(t), ignite: () => a.ignite(t), check: () => a.check(t), copOut: () => a.copOut(t), over: () => a.over(t), passBy: () => a.passBy(t, -1) })[what](); }
  else {
    const g = new Core(62); g.step(1 / 60, 0, 1, 0, 0, 1);
    for (let f = 0; f < sec * 60; f++) { g.s[TIME] = 60; const cut = f > 60 * 25 ? 1 : 0; g.step(1 / 60, cut ? 0 : Math.sin(f * 0.045) * (f % 240 < 120 ? 0.5 : 0.15), 1, f > 900 && f < 908 ? 1 : 0, f > 600 && f < 780 ? 1 : 0, 0); g.render(1.7); if (g.s[EV]) log.push([f / 60, g.s[EV]]); a.update(g.o, f / 60 + 0.01, 1, true); }
  }
  const b = await c.startRendering(), n = b.length, L = b.getChannelData(0), R = b.getChannelData(1), i16 = new Int16Array(n * 2); let peak = 0;
  for (let i = 0; i < n; i++) { peak = Math.max(peak, Math.abs(L[i]), Math.abs(R[i])); i16[i * 2] = Math.max(-1, Math.min(1, L[i])) * 32767; i16[i * 2 + 1] = Math.max(-1, Math.min(1, R[i])) * 32767; }
  const u = new Uint8Array(i16.buffer); let s = ''; for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode(...u.subarray(i, i + 32768)); return [btoa(s), peak, log];
}'''
def rms(x): return float(np.sqrt((x ** 2).mean() + 1e-12))
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome'); pg = await b.new_page(); await pg.set_content('<p>')
        await pg.add_script_tag(content=(root / 'js/core.js').read_text() + (root / 'js/mesh.js').read_text() + (root / 'web/sound.js').read_text())
        loud = {}
        for what in ['near', 'passBy', 'crash', 'bump', 'scrape', 'shift', 'ignite', 'check', 'copOut', 'over']:
            V = []
            for seed in (11, 222, 3333, 44444):
                s, peak, _ = await pg.evaluate(JS, [what, 2, seed]); x = np.frombuffer(base64.b64decode(s), np.int16).reshape(-1, 2) / 32767; V.append((x, peak))
            x = V[0][0]; e = np.abs(x).max(1); on = np.argmax(e > e.max() * 0.08) / SR - 0.1; w = max(rms(x[i:i + SR // 10]) for i in range(0, len(x) - SR // 10, SR // 40)); loud[what] = w
            same = max(float(np.corrcoef(V[0][0][:, 0], V[k][0][:, 0])[0, 1]) for k in (1, 2, 3))
            print(f'{what:8} peak {max(v[1] for v in V):.2f}  loudest tenth {20 * np.log10(w):6.1f} dB  starts {on * 1000:5.1f} ms  likeness between takes {same:.2f}')
            save(out / f'{what}.wav', x)
        print('loudest one-shot:', max(loud, key=loud.get))
        s, peak, log = await pg.evaluate(JS, ['race', 30, 7]); x = np.frombuffer(base64.b64decode(s), np.int16).reshape(-1, 2) / 32767; save(out / 'race.wav', x)
        sec = [20 * np.log10(rms(x[i * SR:(i + 1) * SR])) for i in range(30)]; print('race peak', round(peak, 2), 'dB per second', [round(v) for v in sec]); print('events', [(round(t, 1), int(e)) for t, e in log][:40]); await b.close()
def save(p, x):
    with wave.open(str(p), 'wb') as w: w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((x * 32767).astype(np.int16).tobytes())
asyncio.run(main())
