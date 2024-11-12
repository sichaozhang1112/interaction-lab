import pyxel

from artifacts.energy_transmitter import EnergyRingUnittest, EnergyTransmitterUnittest
from artifacts.butterfly import ButterflyUnittest, ButterflyEnvironmentUnittest
from artifacts.translator import TranslatorUnittest
from ux.selector import SelectorUnittest
from utils.geometry import GeometryUnitTest

from artifacts.enigma import Enigma
from artifacts.translator import Translator
from ux.selector import Selector


class Unittest:
    def __init__(self) -> None:
        self.width = 1920
        self.height = 1080
        pyxel.init(self.width, self.height, title="Unittest")
        pyxel.mouse(True)

        self.unittests = {}
        self.selector = None
        self.enigma = None
        self.translator = None
        self.selected_unittest = ""

        self.init()

        pyxel.run(self.update, self.draw)

    def init(self):
        self.unittests = self.generate_unittests()

        self.enigma = Enigma()
        self.translator = Translator(self.enigma)
        words = []
        for key in self.unittests.keys():
            words.append(key)

        self.selector = Selector(
            self.width / 2 - self.width / 32 * 11,
            self.height / 2 - self.height / 32 * 11,
            self.width / 4,
            self.height / 2,
            self.translator.translate_text_list(words),
        )

        self.selected_unittest = self.translator.translate_word(
            self.selector.get_selected_word()
        )

    def generate_unittests(self):
        unittests = {
            "translator": TranslatorUnittest(),
            "butterfly": ButterflyUnittest(),
            "butterfly environment": ButterflyEnvironmentUnittest(),
            "energy ring": EnergyRingUnittest(),
            "energy transmitter": EnergyTransmitterUnittest(),
            "geometry": GeometryUnitTest(),
        }
        return unittests

    def update(self):
        if len(self.unittests) == 0:
            return

        self.selector.update()

        current_selected_unittest = self.translator.translate_word(
            self.selector.get_selected_word()
        )

        if self.selected_unittest != current_selected_unittest:
            self.unittests[self.selected_unittest].reset()
            self.selected_unittest = current_selected_unittest
            print(f"Selected Unittest: {self.selected_unittest}")
            self.unittests[self.selected_unittest].init()

        self.unittests[self.selected_unittest].update()

    def draw_background(self):
        default_rect_size = 30
        default_rect_color = pyxel.COLOR_GREEN
        pyxel.rectb(
            self.width / 2 + self.width / 32 * 11 - default_rect_size,
            self.height / 2 - self.height / 32 * 11,
            default_rect_size,
            default_rect_size,
            default_rect_color,
        )
        pyxel.rectb(
            self.width / 2 + self.width / 32 * 11 - default_rect_size,
            self.height / 2 + self.height / 32 * 11 - default_rect_size,
            default_rect_size,
            default_rect_size,
            default_rect_color,
        )
        pyxel.rectb(
            self.width / 2 - self.width / 32 * 11,
            self.height / 2 + self.height / 32 * 11 - default_rect_size,
            default_rect_size,
            default_rect_size,
            default_rect_color,
        )

    def draw(self):
        pyxel.cls(0)

        self.draw_background()

        self.unittests[self.selected_unittest].draw()

        self.selector.draw()


Unittest()
