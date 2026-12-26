# python src/build.py  ->  index.html (one file, works offline)
import base64, pathlib
h = pathlib.Path(__file__).parent; r = lambda n: (h / n).read_text(encoding='utf-8')
js = '{\n' + '\n'.join(r(n) for n in ['earcut.js', 'engine.js', 'view3d.js', 'app.js']) + '\n}'
page = r('page.html').replace('__FONT__', base64.b64encode((h / 'fredoka.woff2').read_bytes()).decode()).replace('__JS__', js)
for n in ['index.html', 'snow-studio.html']: (h.parent / n).write_text(page, encoding='utf-8')  # the website, and a copy for USB
print(len(page))
