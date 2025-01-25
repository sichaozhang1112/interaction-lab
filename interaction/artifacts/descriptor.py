import pyxel
import random

from utils.geometry import Point2D
from artifacts.translator import Word


class Descriptor:
    def __init__(self, position: Point2D, size: float):
        self._position = position
        self._width = size
        self._height = size
        self._size = size
        self._word = None

    def set_word(self, word: Word):
        self._word = word

    def update(self):
        return

    def draw(self):
        if self._word is None:
            return

        word_info = self._word.get_info()  # List[List[int]]

        # draw base
        for i in range(0, 6):
            for j in range(0, 6):
                # draw circ
                x = self._position.x - self._width * 0.5 + i * self._width / 5
                y = self._position.y - self._height * 0.5 + j * self._height / 5
                pyxel.circ(x, y, max(self._size / 200, 1), pyxel.COLOR_GREEN)

        points = []
        for info in word_info:
            x = self._position.x - self._width * 0.5 + info[0] * self._width / 5
            y = self._position.y - self._height * 0.5 + info[1] * self._height / 5
            pyxel.circb(x, y, max(self._size / 40, 5), pyxel.COLOR_RED)
            points.append(Point2D(x, y))

        for i in range(len(points)):
            if i == len(points) - 1:
                break
            pyxel.line(
                points[i].x,
                points[i].y,
                points[(i + 1)].x,
                points[(i + 1)].y,
                pyxel.COLOR_RED,
            )


class DescriptorUnittest:
    def __init__(self, width=1920, height=1080) -> None:
        self._width = width
        self._height = height
        self._descriptor_position = Point2D(width / 2, height / 2)
        self._descriptor_size = 200
        self._descriptor = Descriptor(self._descriptor_position, self._descriptor_size)
        self._enigma = None

    def init(self, enigma):
        self._enigma = enigma

    def reset(self):
        self._enigma = None

    def update(self):
        if pyxel.frame_count % 5 != 0:
            return
        text = ""
        for _ in range(0, random.randint(5, 10)):
            text = text + chr(random.randint(65, 90))
        word = Word(text, self._enigma)
        self._descriptor.set_word(word)

    def draw(self):
        self._descriptor.draw()
