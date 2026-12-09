#!/usr/bin/env python3
"""Genera sport/equilibrata.css da strumenti/equilibrata.src.css.
Ogni selettore che inizia con «E» vale solo per lo stile Pit Wall: E diventa html[data-style="pitwall"].
Uso (dalla cartella sport/): python3 strumenti/genequi.py"""
import re, pathlib
here = pathlib.Path(__file__).resolve().parent
src = (here / "equilibrata.src.css").read_text(encoding="utf-8")
P = 'html[data-style="pitwall"]'
# «E» isolata all'inizio di un selettore: a inizio riga (con spazi), dopo una virgola o dopo «{» di una @media
out = re.sub(r'(^|[,{}]\s*|^\s+)E(?=[ \[{:.])', lambda m: m.group(1) + P, src, flags=re.M)
out = out.replace(P + ':root', P)
(here.parent / "equilibrata.css").write_text("/* generato da strumenti/genequi.py: si modifica strumenti/equilibrata.src.css */\n" + out, encoding="utf-8")
print("equilibrata.css:", out.count(P), "selettori")
