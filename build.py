"""Build the optional self-contained offline edition with Python 3."""
from pathlib import Path
from sys import argv
import re

base = Path(__file__).resolve().parent

def read(filename):
    return (base / filename).read_text(encoding='utf-8')

html = read('index.html').replace('<link rel="stylesheet" href="style.css">',
                                  '<style>\n' + read('style.css') + '</style>')
html = re.sub(r'<script src="([^"]+)"></script>',
              lambda m: '<script>\n' + read(m[1]) + '</script>', html)
html += '\n<!--\n' + read('LICENSE') + '\n-->\n'
output = Path(argv[1]) if len(argv) > 1 else base / 'LinesBuilder.html'
output.write_text(html, encoding='utf-8')
print(output)
