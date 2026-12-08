"""Busca en un volcado de uiautomator el nodo cuyo text o content-desc coincide y escribe "x y" de su centro.

Uso: python -I find_node.py <ui.xml> <texto>
Primero busca coincidencia exacta; si no hay, la primera que contenga el texto (sin distinguir mayúsculas).
"""

import re
import sys
import xml.etree.ElementTree as ET


def center(bounds: str) -> str:
    x1, y1, x2, y2 = map(int, re.findall(r"\d+", bounds))
    return f"{(x1 + x2) // 2} {(y1 + y2) // 2}"


def main() -> None:
    path, wanted = sys.argv[1], sys.argv[2]
    try:
        nodes = list(ET.parse(path).iter("node"))
    except (ET.ParseError, OSError):
        return
    labels = [(n, (n.get("text") or "", n.get("content-desc") or "")) for n in nodes]
    # Con varias coincidencias exactas (etiqueta de texto + campo con accessibilityLabel igual),
    # gana el nodo que se puede tocar o enfocar: tocar la etiqueta no enfoca el campo.
    exact = [n for n, (text, desc) in labels if wanted in (text, desc)]
    exact.sort(key=lambda n: not (n.get("clickable") == "true" or n.get("focusable") == "true"))
    if exact:
        print(center(exact[0].get("bounds", "")))
        return
    low = wanted.lower()
    for node, (text, desc) in labels:
        if low in text.lower() or low in desc.lower():
            print(center(node.get("bounds", "")))
            return


if __name__ == "__main__":
    main()
