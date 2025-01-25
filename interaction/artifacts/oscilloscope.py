import pyxel
import math

from utils.geometry import Point2D
from ux.button import Button, ButtonMode
from artifacts.enigma import Enigma
from artifacts.translator import Word, Translator


class Oscilloscope:
    def __init__(self, position: Point2D, size: float):
        self.position = position
        self._width = size
        self._height = size
        self.size = size
        self.color = pyxel.COLOR_GREEN
        self.energy = 0
        self.screen_size = self.size * 1.25

    def set_energy(self, energy: int):
        self.energy = energy

    def update(self):
        return

    def draw(self):
        # draw outer screen
        pyxel.rectb(
            self.position.x - self.screen_size / 2,
            self.position.y - self.screen_size / 2,
            self.screen_size,
            self.screen_size,
            pyxel.COLOR_RED,
        )

        if self.energy == 0:
            return

        # draw Lissajous curve
        # x = sin(a * t), y = sin(b * t + pi / 2)
        sample_size = self.size * 5
        energy = self.energy % 36
        a = self.energy // 6 + 1
        b = self.energy % 6 + 1
        for i in range(sample_size):
            t = 2 * math.pi * i / sample_size
            x = self.position.x - 0.5 * self._width * math.sin(a * t)
            y = self.position.y - 0.5 * self._height * math.sin(b * t)
            pyxel.pset(x, y, self.color)


class OscilloscopeUnittest:
    def __init__(self, width=1920, height=1080) -> None:
        self._width = width
        self._height = height
        self._oscilloscope = Oscilloscope(
            position=Point2D(width / 2, height / 2), size=200
        )
        self._buttons = []
        self._enigma = None

    def _init_buttons(self):
        translator = Translator(self._enigma)
        # there are 36 buttons around the Oscilloscope screen
        for i in range(6):
            for j in range(6):
                button_size = (
                    self._oscilloscope.screen_size / 9.4
                )  # 8 * 1 + 7 * (1.2 - 1)
                button_interval = button_size * 1.2

                index = i * 6 + j
                button_index_i = index // 9
                button_index_j = index % 9

                if button_index_i == 0:
                    button_position = Point2D(
                        self._width * 0.5
                        - self._oscilloscope.screen_size * 0.5
                        - button_interval,
                        self._height * 0.5
                        - self._oscilloscope.screen_size * 0.5
                        - button_interval,
                    )
                    button_position.x += button_index_j * button_interval
                elif button_index_i == 1:
                    button_position = Point2D(
                        self._width * 0.5
                        - self._oscilloscope.screen_size * 0.5
                        + button_interval * 8,
                        self._height * 0.5
                        - self._oscilloscope.screen_size * 0.5
                        - button_interval,
                    )
                    button_position.y += button_index_j * button_interval
                elif button_index_i == 2:
                    button_position = Point2D(
                        self._width * 0.5
                        - self._oscilloscope.screen_size * 0.5
                        + button_interval * 8,
                        self._height * 0.5
                        - self._oscilloscope.screen_size * 0.5
                        + button_interval * 8,
                    )
                    button_position.x -= button_index_j * button_interval
                elif button_index_i == 3:
                    button_position = Point2D(
                        self._width * 0.5
                        - self._oscilloscope.screen_size * 0.5
                        - button_interval,
                        self._height * 0.5
                        - self._oscilloscope.screen_size * 0.5
                        + button_interval * 8,
                    )
                    button_position.y -= button_index_j * button_interval

                button = Button(
                    button_position,
                    size=[button_size, button_size],
                    mode=ButtonMode.FRAME,
                    is_visible=True,
                )
                button.set_word(
                    translator.translate_text(self._enigma.decode(index + 1))
                )
                self._buttons.append(button)

    def init(self, enigma):
        self._enigma = enigma
        self._init_buttons()

    def reset(self):
        self._enigma = None
        self._buttons = []

    def draw(self) -> None:
        self._oscilloscope.draw()

        for button in self._buttons:
            button.draw()

    def update(self) -> None:
        for button in self._buttons:
            button.update()
            if button.is_active:
                button.set_active(False)
                energy = self._enigma.encode(button.word.decode_word())
                self._oscilloscope.set_energy(energy)
                break
