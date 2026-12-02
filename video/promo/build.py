import re, sys, pathlib
L = pathlib.Path(sys.argv[1])
src = pathlib.Path('stage/src.html').read_text()
def rep(m):
    s = (L / f'{m.group(1)}.svg').read_text()
    s = re.sub(r'<!--.*?-->', '', s, flags=re.S).strip()
    s = re.sub(r'\s(width|height|class)="[^"]*"', '', s, count=3)
    return s
out = re.sub(r'\{\{icon:([a-z0-9-]+)\}\}', rep, src)
pathlib.Path('stage/index.html').write_text(out)
print('ok', len(out))
