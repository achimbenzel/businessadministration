#!/usr/bin/env python3
"""Folienbilder und Sprechernotizen aus einer PowerPoint – für die Präsentationen im Dashboard.

    python3 praesentationen/build.py praesentationen/mitarbeiterbindung

Liest die .pptx im Ordner (oder "source" aus presentation.json), wandelt sie mit
LibreOffice in ein PDF und mit pdftoppm in Bilder um und schreibt:

    folien/folie-01.png …   1920 × 1080 für Referenten- und Publikumsansicht
    folien/klein/folie-01.jpg …   480 × 270 für die Übersicht
    folien.json             Dateien und Sprechernotizen je Folie (in Präsentationsreihenfolge)

Danach "version" in presentation.json hochzählen, damit Browser die neuen Bilder laden.
Braucht: LibreOffice (soffice), poppler-utils (pdftoppm), Python 3 – nur hier zum Bauen,
nicht auf dem Server.
"""
import json
import pathlib
import re
import shutil
import subprocess
import sys
import tempfile
import zipfile
import xml.etree.ElementTree as ET

NS = {
    'a': 'http://schemas.openxmlformats.org/drawingml/2006/main',
    'p': 'http://schemas.openxmlformats.org/presentationml/2006/main',
    'r': 'http://schemas.openxmlformats.org/officeDocument/2006/relationships',
}


def rels(z, part):
    folder, name = part.rsplit('/', 1)
    try:
        root = ET.fromstring(z.read(f'{folder}/_rels/{name}.rels'))
    except KeyError:
        return {}
    out = {}
    for r in root:
        target = r.get('Target')
        if not target.startswith('/'):
            target = str(pathlib.PurePosixPath(folder, target))
            parts = []
            for p in target.split('/'):
                if p == '..':
                    parts.pop()
                elif p != '.':
                    parts.append(p)
            target = '/'.join(parts)
        out[r.get('Id')] = (target.lstrip('/'), r.get('Type').rsplit('/', 1)[-1])
    return out


def notes_of(z, notes_part):
    """The text of the notes placeholder, paragraphs as lines."""
    root = ET.fromstring(z.read(notes_part))
    for sp in root.iter(f"{{{NS['p']}}}sp"):
        ph = sp.find('.//p:nvPr/p:ph', NS)
        if ph is None or ph.get('type') != 'body':
            continue
        lines = []
        for para in sp.iter(f"{{{NS['a']}}}p"):
            text = ''.join((t.text or '') for t in para.iter(f"{{{NS['a']}}}t"))
            lines.append(text)
        return '\n'.join(lines).strip()
    return ''


def slides_with_notes(pptx):
    """[(slide part, notes)] in the order of the presentation, hidden slides left out."""
    with zipfile.ZipFile(pptx) as z:
        pres = ET.fromstring(z.read('ppt/presentation.xml'))
        pr = rels(z, 'ppt/presentation.xml')
        out = []
        for sld in pres.find('p:sldIdLst', NS):
            part = pr[sld.get(f"{{{NS['r']}}}id")][0]
            root = ET.fromstring(z.read(part))
            if root.get('show') == '0':
                continue  # hidden: LibreOffice leaves it out of the PDF, too
            notes = ''
            for target, kind in rels(z, part).values():
                if kind == 'notesSlide':
                    notes = notes_of(z, target)
            out.append((part, notes))
        return out


def main():
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    folder = pathlib.Path(sys.argv[1]).resolve()
    config = json.loads((folder / 'presentation.json').read_text('utf-8'))
    pptx = folder / config['source'] if config.get('source') else next(folder.glob('*.pptx'))
    slides = slides_with_notes(pptx)

    out = folder / 'folien'
    small = out / 'klein'
    with tempfile.TemporaryDirectory() as tmp:
        tmp = pathlib.Path(tmp)
        subprocess.run(['soffice', '--headless', f'-env:UserInstallation=file://{tmp}/profil', '--convert-to', 'pdf',
                        '--outdir', str(tmp), str(pptx)], check=True, capture_output=True, timeout=600)
        pdf = tmp / (pptx.stem + '.pdf')
        pages = int(re.search(r'Pages:\s+(\d+)', subprocess.run(['pdfinfo', str(pdf)], capture_output=True, text=True, check=True).stdout).group(1))
        if pages != len(slides):
            sys.exit(f'PDF hat {pages} Seiten, die PowerPoint {len(slides)} sichtbare Folien – bitte prüfen.')
        shutil.rmtree(out, ignore_errors=True)
        small.mkdir(parents=True)
        subprocess.run(['pdftoppm', '-png', '-scale-to-x', '1920', '-scale-to-y', '1080', str(pdf), str(tmp / 'g')], check=True)
        subprocess.run(['pdftoppm', '-jpeg', '-jpegopt', 'quality=82', '-scale-to-x', '480', '-scale-to-y', '270', str(pdf), str(tmp / 'k')], check=True)
        width = len(str(pages))
        for i in range(1, pages + 1):
            shutil.move(tmp / f'g-{i:0{width}d}.png', out / f'folie-{i:02d}.png')
            shutil.move(tmp / f'k-{i:0{width}d}.jpg', small / f'folie-{i:02d}.jpg')

    data = {
        'source': pptx.name,
        'slides': [{'file': f'folie-{i:02d}.png', 'thumb': f'klein/folie-{i:02d}.jpg', 'notes': notes}
                   for i, (_, notes) in enumerate(slides, 1)],
    }
    (folder / 'folien.json').write_text(json.dumps(data, ensure_ascii=False, indent=2) + '\n', 'utf-8')
    size = sum(f.stat().st_size for f in out.rglob('*') if f.is_file())
    print(f'{len(slides)} Folien → {out.relative_to(folder.parent)} ({size / 1e6:.1f} MB), Notizen in folien.json')


if __name__ == '__main__':
    main()
