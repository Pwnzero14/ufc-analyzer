#!/usr/bin/env python3
"""GLOW-UP 642 · prints the parts of a FightingStats matchup report the add-scouting
skill reads: the brief (sections 1-5), the betting snapshot, and each fighter's injury
and style dossier. Run on the text of one report:

    pdftotext -layout "<report>.pdf" report.txt
    python3 scripts/scouting-digest.py report.txt

Read-only: it prints, and writes nothing. The notes are written in our own words."""
import re
import sys


def clean(t):
    t = re.sub(r'Fighting Stats · Customer Matchup Package · Confidential\s+Page \d+', '', t)
    t = re.sub(r'\n\s*FIGHTING STATS\s+[^\n]*', '', t)
    t = re.sub(r'[ \t]{2,}', '  ', t)
    return re.sub(r'\n\s*\n+', '\n', t)


def section(t, start, ends, maxc):
    i = t.find(start)
    if i < 0:
        return ''
    j = min([k for k in (t.find(e, i + len(start)) for e in ends) if k > 0] or [len(t)])
    return t[i:j][:maxc]


def main(path):
    t = clean(open(path, encoding='utf-8', errors='replace').read())
    out = [section(t, '1. Quick Tape', ['6. Betting Snapshot'], 14000),
           section(t, '6. Betting Snapshot', ['7. Social'], 900)]
    for hdr, nxt, mx in [('3. Injury History', '4. Professional Fight', 900), ('6. Fighting Style', '7. Community', 1100)]:
        pos = 0
        for _ in range(2):
            i = t.find(hdr, pos)
            if i < 0:
                break
            j = t.find(nxt, i)
            out.append(t[i:(j if j > 0 else i + mx)][:mx])
            pos = i + 10
    print('\n'.join(x for x in out if x))


if __name__ == '__main__':
    if len(sys.argv) != 2:
        sys.exit('usage: scouting-digest.py <report.txt>')
    main(sys.argv[1])
