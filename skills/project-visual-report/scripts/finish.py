"""Mount shared responsive controls in a self-contained document without rebuilding its content."""
import argparse
from pathlib import Path
import re

ASSETS = Path(__file__).resolve().parents[1] / 'assets'
MARK = '<!--pv:viewport:2.5-->'


def mount(html):
    if MARK in html and '<script id="pv-controller">' in html:
        return html
    if re.search(r'''(?i)\bid\s*=\s*["']pv-(?:view|controller|auto|responsive)["']''', html):
        raise ValueError('Reserved pv-view/pv-auto/pv-controller/pv-responsive ID')
    # Work from the last closing body. Do not reserialize scripts, text or JSON.
    end = list(re.finditer(r'</body\s*>', html, re.I))
    head = re.search(r'</head\s*>', html, re.I)
    if not (end and head and head.start() < end[-1].start()):
        raise ValueError('Provide a complete document including </head> and </body>')
    css = (ASSETS / 'viewport.css').read_text(encoding='utf-8')
    js = (ASSETS / 'viewport.js').read_text(encoding='utf-8')
    meta = '' if re.search(r'''(?i)<meta\b[^>]*\bname\s*=\s*["']?viewport\b''', html[:head.start()]) else (
        '<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">')
    i, j = head.start(), end[-1].start()
    return (html[:i] + MARK + meta + '<style id="pv-responsive">' + css + '</style>\n' +
            html[i:j] + '<script id="pv-controller">' + js + '</script>\n' + html[j:])


def main():
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument('source', type=Path)
    ap.add_argument('output', type=Path)
    args = ap.parse_args()
    try:
        if (args.output.suffix.lower() != '.html' or args.output.is_symlink()
                or args.source.resolve() == args.output.resolve()):
            raise ValueError('Choose a different, new .html output')
        result = mount(args.source.read_bytes().decode('utf-8-sig'))
        args.output.parent.mkdir(parents=True, exist_ok=True)
        with args.output.open('x', encoding='utf-8', newline='') as dest:
            dest.write(result)
    except (ValueError, OSError) as exc:
        ap.error(str(exc))


if __name__ == '__main__':
    main()
