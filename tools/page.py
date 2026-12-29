"""Packs both brains, the renderer and the page into web/index.html. Run tools/build.sh first."""
import base64, gzip, json, pathlib, shutil, subprocess
root = pathlib.Path(__file__).resolve().parent.parent
wasm, small = root / 'blood/afondo.wasm', root / 'blood/afondo.min.wasm'
opt = shutil.which('wasm-opt')
if opt and wasm.exists():
    subprocess.run([opt, wasm, '-O3', '--all-features', '--converge', '--strip-debug', '--strip-producers', '-o', small], check=True)
elif wasm.exists():
    shutil.copy(wasm, small)
z = gzip.compress(small.read_bytes(), 9, mtime=0)
read = lambda p: (root / p).read_text()
brain = read('js/core.js') + read('js/mesh.js')
lines = lambda t: sum(1 for l in t.splitlines() if l.strip() and not l.strip().startswith('//'))
fact = {'jk': round(len(gzip.compress(brain.encode(), 9)) / 1000, 1), 'bk': round(len(z) / 1000, 1), 'jl': lines(brain), 'bl': lines('\n'.join(p.read_text() for p in sorted((root / 'blood/src').glob('*.blood'))))}
page = read('web/page.src.html')
for k, v in {'__CORE__': read('js/core.js'), '__MESH__': read('js/mesh.js'), '__GFX__': read('web/gfx.js'), '__SIGNS__': read('web/signs.js'), '__SOUND__': read('web/sound.js'), '__WASM__': base64.b64encode(z).decode(), '__ART__': base64.b64encode((root / 'art/car.bin.gz').read_bytes()).decode(), '__FACT__': json.dumps(fact)}.items():
    page = page.replace(k, v.strip())
(root / 'web/index.html').write_text(page)
print(fact, 'page', len(page.encode()))
