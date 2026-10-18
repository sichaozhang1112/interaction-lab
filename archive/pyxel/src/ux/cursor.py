"""Custom cursor drawings for Pyxel scenes."""

from __future__ import annotations

import math

import pyxel


class Cursor:
    """Render a dual-line animated cursor around the mouse center."""

    def __init__(
        self,
        color: int = pyxel.COLOR_RED,
        secondary_color: int = pyxel.COLOR_GREEN,
        size: int = 12,
        speed_a: float = 0.09,
        speed_b: float = -0.15,
    ) -> None:
        self.color = color
        self.secondary_color = secondary_color
        self.size = size
        self.speed_a = speed_a
        self.speed_b = speed_b

    @staticmethod
    def _segment_endpoints(
        center_x: int,
        center_y: int,
        radius: int,
        angle: float,
    ) -> tuple[int, int, int, int]:
        dx = math.cos(angle) * radius
        dy = math.sin(angle) * radius
        return (
            int(center_x - dx),
            int(center_y - dy),
            int(center_x + dx),
            int(center_y + dy),
        )

    def draw(self, x: float, y: float) -> None:
        center_x = int(x)
        center_y = int(y)
        radius = max(1, self.size)
        frame = pyxel.frame_count

        angle_a = frame * self.speed_a
        angle_b = frame * self.speed_b + (math.pi / 4)

        x1, y1, x2, y2 = self._segment_endpoints(center_x, center_y, radius, angle_a)
        x3, y3, x4, y4 = self._segment_endpoints(center_x, center_y, radius, angle_b)

        pyxel.line(x1, y1, x2, y2, self.color)
        pyxel.line(x3, y3, x4, y4, self.secondary_color)
