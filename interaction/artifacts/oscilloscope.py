import pyxel
import math

from utils.geometry import Point2D


class Oscilloscope:
    def __init__(self, position: Point2D, size: float):
        self._position = position
        self._width = size
        self._height = size
        self._size = size
        self._color = pyxel.COLOR_GREEN
        self._energy = 0

    def set_energy(self, energy: int):
        self._energy = energy

    def get_energy(self):
        return self._energy

    def update(self):
        return

    def draw(self):
        if self._energy == 0:
            return

        sample_size = self._size * 5

        energy = self._energy % 36
        a = self._energy // 6 + 1
        b = self._energy % 6 + 1
        # draw Lissajous curve
        # x = sin(a * t), y = sin(b * t + pi / 2)
        for i in range(sample_size):
            t = 2 * math.pi * i / sample_size
            x = self._position.x - 0.5 * self._width * math.sin(a * t)
            y = self._position.y - 0.5 * self._height * math.sin(b * t)
            pyxel.pset(x, y, self._color)


class OscilloscopeUnittest:
    def __init__(self, width=1920, height=1080) -> None:
        self._width = width
        self._height = height
        self._oscilloscope_position = Point2D(width / 2, height / 2)
        self._oscilloscope_size = 200
        self._oscilloscope = Oscilloscope(
            self._oscilloscope_position, self._oscilloscope_size
        )

    def init(self, enigma):
        pass

    def reset(self):
        pass

    def draw(self) -> None:
        self._oscilloscope.draw()
        # draw rectb
        pyxel.rectb(
            self._oscilloscope_position.x - self._oscilloscope_size / 2,
            self._oscilloscope_position.y - self._oscilloscope_size / 2,
            self._oscilloscope_size,
            self._oscilloscope_size,
            pyxel.COLOR_RED,
        )

    def update(self) -> None:
        if pyxel.frame_count % 5 != 0:
            return

        self._oscilloscope.set_energy(self._oscilloscope.get_energy() % 36 + 1)
