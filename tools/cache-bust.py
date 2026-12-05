"""Ajoute ?v=<empreinte> aux CSS/JS référencés par index.html.

GitHub Pages laisse les navigateurs garder ces fichiers 10 minutes en cache :
sans version, un visiteur peut recevoir le nouveau HTML avec l'ancien CSS/JS.
À lancer avant chaque commit qui modifie un fichier de assets/ :

    python tools/cache-bust.py
"""
import hashlib, io, os, re

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
INDEX = os.path.join(ROOT, 'index.html')

def digest(rel):
    with open(os.path.join(ROOT, rel), 'rb') as f:
        return hashlib.sha1(f.read()).hexdigest()[:8]

html = io.open(INDEX, encoding='utf-8').read()
pattern = re.compile(r'((?:src|href)=")(assets/(?:css|js)/[\w.-]+\.(?:css|js))(?:\?v=[0-9a-f]+)?(")')
html, n = pattern.subn(lambda m: f'{m.group(1)}{m.group(2)}?v={digest(m.group(2))}{m.group(3)}', html)
io.open(INDEX, 'w', encoding='utf-8', newline='\n').write(html)
print(f'{n} références versionnées')
