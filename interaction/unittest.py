import pyxel

from utils.geometry import GeometryUnitTest
from artifacts.energy_transmitter import EnergyRingUnittest, EnergyTransmitterUnittest
from artifacts.butterfly import ButterflyUnittest, ButterflyEnvironmentUnittest
from artifacts.translator import TranslatorUnittest
from artifacts.enigma import Enigma
from artifacts.translator import Translator
from artifacts.oscilloscope import OscilloscopeUnittest
from artifacts.descriptor import DescriptorUnittest
from ux.cursor import Cursor
from ux.selector import Selector, SelectorUnittest


class Unittest:
    def __init__(self) -> None:
        self.width = 1920
        self.height = 1080
        pyxel.init(self.width, self.height, title="Unittest")
        pyxel.mouse(False)

        self.unittests = {}
        self.selector = None
        self.enigma = None
        self.translator = None
        self.selected_unittest = ""
        self.cursor = Cursor()

        self._init()

        pyxel.run(self.update, self.draw)

    def _init(self):
        self.unittests = self._generate_unittests()

        # create a deterministic enigma mapping by default for repeatability
        self.enigma = Enigma(seed=0)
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

        import logging

        logging.getLogger("interaction.unittest").info(
            "Selected Unittest: %s", self.selected_unittest
        )
        self.unittests[self.selected_unittest].init(self.enigma)

    def _generate_unittests(self):
        unittests = {
            "oscilloscope": OscilloscopeUnittest(),
            "descriptor": DescriptorUnittest(),
            # "translator": TranslatorUnittest(),
            "butterfly": ButterflyUnittest(),
            "butterfly environment": ButterflyEnvironmentUnittest(),
            # "energy ring": EnergyRingUnittest(),
            "energy transmitter": EnergyTransmitterUnittest(),
            # "geometry": GeometryUnitTest(),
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
            import logging

            logging.getLogger("interaction.unittest").info(
                "Selected Unittest: %s", self.selected_unittest
            )
            self.unittests[self.selected_unittest].init(self.enigma)

        self.unittests[self.selected_unittest].update()

    def _draw_background(self):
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

    def _draw_center_aim(self):
        aim_size = 10
        pyxel.line(
            self.width / 2 - aim_size / 2,
            self.height / 2,
            self.width / 2 + aim_size / 2,
            self.height / 2,
            pyxel.COLOR_RED,
        )
        pyxel.line(
            self.width / 2,
            self.height / 2 - aim_size / 2,
            self.width / 2,
            self.height / 2 + aim_size / 2,
            pyxel.COLOR_RED,
        )

    def draw(self):
        pyxel.cls(0)

        self._draw_background()

        self.unittests[self.selected_unittest].draw()

        self.selector.draw()

        self._draw_center_aim()

        self.cursor.draw(pyxel.mouse_x, pyxel.mouse_y)


Unittest()
