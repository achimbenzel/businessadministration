#!/usr/bin/env python3
"""Folienbilder und Sprechernotizen aus einer PowerPoint – für die Präsentationen im Dashboard.

    python3 praesentationen/build.py praesentationen/mitarbeiterbindung

Liest die .pptx im Ordner (oder "source" aus presentation.json), wandelt sie mit
LibreOffice in ein PDF und mit pdftoppm in Bilder um und schreibt:

    folien/folie-01.png …   1920 × 1080 für Referenten- und Publikumsansicht
    folien/klein/folie-01.jpg …   480 × 270 für die Übersicht
    folien.json             Nummer, Dateien und Sprechernotizen je Folie (in Präsentationsreihenfolge)

Ausgeblendete Folien (PowerPoint: "Folie ausblenden") fehlen, die übrigen behalten ihre Nummer
wie in PowerPoint – Dateinamen und Nummern in der App passen also zu den Nummern auf den Folien.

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
    """([(number, notes)] of the visible slides in the order of the presentation, number of all slides).

    Hidden slides are left out; the others keep their number, as in PowerPoint."""
    with zipfile.ZipFile(pptx) as z:
        pres = ET.fromstring(z.read('ppt/presentation.xml'))
        pr = rels(z, 'ppt/presentation.xml')
        out = []
        ids = list(pres.find('p:sldIdLst', NS))
        for number, sld in enumerate(ids, 1):
            part = pr[sld.get(f"{{{NS['r']}}}id")][0]
            root = ET.fromstring(z.read(part))
            if root.get('show') == '0':
                continue  # hidden: LibreOffice leaves it out of the PDF, too
            notes = ''
            for target, kind in rels(z, part).values():
                if kind == 'notesSlide':
                    notes = notes_of(z, target)
            out.append((number, notes))
        return out, len(ids)


def main():
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    folder = pathlib.Path(sys.argv[1]).resolve()
    config = json.loads((folder / 'presentation.json').read_text('utf-8'))
    pptx = folder / config['source'] if config.get('source') else next(folder.glob('*.pptx'))
    slides, total = slides_with_notes(pptx)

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
        for page, (number, _) in enumerate(slides, 1):
            shutil.move(tmp / f'g-{page:0{width}d}.png', out / f'folie-{number:02d}.png')
            shutil.move(tmp / f'k-{page:0{width}d}.jpg', small / f'folie-{number:02d}.jpg')

    data = {
        'source': pptx.name,
        'total': total,
        'slides': [{'n': number, 'file': f'folie-{number:02d}.png', 'thumb': f'klein/folie-{number:02d}.jpg', 'notes': notes}
                   for number, notes in slides],
    }
    (folder / 'folien.json').write_text(json.dumps(data, ensure_ascii=False, indent=2) + '\n', 'utf-8')
    size = sum(f.stat().st_size for f in out.rglob('*') if f.is_file())
    hidden = f', {total - len(slides)} ausgeblendet' if total > len(slides) else ''
    print(f'{len(slides)} Folien{hidden} → {out.relative_to(folder.parent)} ({size / 1e6:.1f} MB), Notizen in folien.json')


if __name__ == '__main__':
    main()
