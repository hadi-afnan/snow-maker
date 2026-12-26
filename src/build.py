# python src/build.py  ->  index.html (one file, works offline)
import base64, json, pathlib, zlib
h = pathlib.Path(__file__).parent; r = lambda n: (h / n).read_text(encoding='utf-8')
z = zlib.compressobj(9, zlib.DEFLATED, -15); cfg = z.compress(json.dumps(json.loads(r('bambu-a1.json')), indent=1).encode()) + z.flush()  # Bambu Studio settings: A1, 0.4 mm nozzle, PLA, 5% lightning infill, no supports
js = '{\nconst BAMBU = "' + base64.b64encode(cfg).decode() + '";\n' + '\n'.join(r(n) for n in ['earcut.js', 'engine.js', 'class.js', 'view3d.js', 'app.js', 'classpage.js']) + '\n}'
page = r('page.html').replace('__FONT__', base64.b64encode((h / 'fredoka.woff2').read_bytes()).decode()).replace('__JS__', js)
for n in ['index.html', 'snow-studio.html']: (h.parent / n).write_text(page, encoding='utf-8')  # the website, and a copy for USB
print(len(page))
