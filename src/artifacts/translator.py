import pyxel
import math
import random
from typing import List
from artifacts.enigma import Enigma
from utils.geometry import Point2D


class Word:
    def __init__(self, text, enigma: Enigma):
        self._enigma = enigma
        self._text = text
        self._info = self._encode_text()
        self._size = 0
        self._position = Point2D(0, 0)
        self._colors = self._default_colors()

    def _default_colors(self):
        return [pyxel.COLOR_RED, pyxel.COLOR_GREEN]

    def _randomnize_colors(self):
        colors = []
        color_0 = random.randint(1, 15)
        # color_1 should be different from color_0 and 0
        color_1 = random.randint(1, 15)
        while color_1 == color_0 or color_1 == 0:
            color_1 = random.randint(1, 15)
        colors.append(color_0)
        colors.append(color_1)
        return colors

    def _encode_text(self) -> List[List[int]]:
        info = []
        for t in self._text:
            try:
                info.append(self._enigma.encode_to_vec(t))
            except ValueError as e:
                # skip characters that can't be encoded (spaces, punctuation)
                # but warn so the user knows something was dropped
                import logging

                logging.getLogger("interaction.translator").warning(
                    "skipped character %r in %r: %s",
                    t,
                    self._text,
                    e,
                )
                continue
        return info

    def _length(self):
        return len(self._info)

    def decode_word(self) -> str:
        return self._text

    def set_left_position(self, position: Point2D):
        self._position = position

    def set_center_position(self, position: Point2D):
        if self._length() % 2 == 0:
            self._position = position - Point2D(
                self._size * (self._length() / 2 - 0.5), 0
            )
        else:
            self._position = position - Point2D(self._size * (self._length() // 2), 0)

    def set_size(self, size: int):
        # sizes may be floats from layout calculations; store as float for
        # accurate geometric drawing
        self._size = float(size)

    def get_info(self) -> List[List[int]]:
        return self._info

    def draw(self):
        prev_positions = []
        for i in range(0, len(self._info)):
            info = self._info[i]
            # positions may be floats; keep arithmetic precise
            position_center = self._position + Point2D(i * self._size, 0)
            position_info_0 = position_center + Point2D(
                self._size * math.cos(info[0] * math.pi / 6),
                self._size * math.sin(info[0] * math.pi / 6),
            )
            pyxel.line(
                position_center.x,
                position_center.y,
                position_info_0.x,
                position_info_0.y,
                self._colors[0],
            )
            position_info_1 = position_center + Point2D(
                self._size * math.cos(info[1] * math.pi / 6),
                self._size * math.sin(info[1] * math.pi / 6),
            )
            pyxel.line(
                position_center.x,
                position_center.y,
                position_info_1.x,
                position_info_1.y,
                self._colors[1],
            )
            current_positions = [position_center, position_info_0, position_info_1]
            if len(prev_positions) > 0:
                for j in range(0, len(prev_positions)):
                    for k in range(0, len(current_positions)):
                        if (prev_positions[j] - current_positions[k]).norm() < 1e-3:
                            pyxel.circb(
                                prev_positions[j].x,
                                prev_positions[j].y,
                                int(self._size // 4),
                                self._colors[1],
                            )
            prev_positions = current_positions


class Translator:
    def __init__(self, enigma: Enigma):
        self._enigma = enigma

    def translate_text(self, text: str) -> Word:
        return Word(text, self._enigma)

    def translate_text_list(self, texts: List[str]) -> List[Word]:
        words = []
        for text in texts:
            words.append(self.translate_text(text))
        return words

    def translate_word(self, word: Word) -> str:
        return word.decode_word()

    def translate_word_list(self, words: List[Word]) -> List[str]:
        texts = []
        for word in words:
            texts.append(word.decode_word())
        return texts


class TranslatorUnittest:
    def __init__(self, width=1920, height=1080) -> None:
        self._width = width
        self._height = height
        self._enigma = None
        self._translator = None

    def init(self, enigma):
        self._enigma = enigma
        # translator is only used in draw; guard in case enigma is None
        self._translator = Translator(self._enigma) if self._enigma is not None else None

    def reset(self):
        self._enigma = None
        self._translator = None

    def update(self):
        pass

    def draw(self):
        position = Point2D(self._width / 2, self._height / 4)
        size = 20
        word_num = 15
        for i in range(0, word_num):
            text = ""
            for j in range(0, random.randint(5, 10)):
                text = text + chr(random.randint(65, 90))
            if self._translator is None:
                continue
            word = self._translator.translate_text(text)
            word.set_size(size)
            word.set_center_position(position)
            word.draw()
            position = position + Point2D(0, size * 2)
