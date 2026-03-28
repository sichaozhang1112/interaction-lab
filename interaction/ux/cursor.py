"""Custom cursor drawings for Pyxel scenes."""

from __future__ import annotations

import pyxel


class Cursor:
    """Thin helper to render a crosshair + dot pointer."""

    def __init__(self, color: int = pyxel.COLOR_RED, size: int = 6) -> None:
        self.color = color
        self.size = size

    def draw(self, x: float, y: float) -> None:
        center_x = int(x)
        center_y = int(y)
        offset = self.size
        pyxel.line(center_x - offset, center_y, center_x + offset, center_y, self.color)
        pyxel.line(center_x, center_y - offset, center_x, center_y + offset, self.color)
        pyxel.circ(center_x, center_y, max(1, self.size // 2), self.color)
