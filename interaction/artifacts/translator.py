import pyxel
import math
import random
from typing import List
from artifacts.enigma import Enigma
from utils.geometry import Point2D


class Word:
    def __init__(self, text, enigma: Enigma):
        self.enigma = enigma
        self.text = text
        self.info = self.encode_text()
        self.size = 0
        self.position = Point2D(0, 0)
        # self.colors = self.randomnize_colors()
        self.colors = self.default_colors()

    def default_colors(self):
        return [pyxel.COLOR_RED, pyxel.COLOR_GREEN]

    def randomnize_colors(self):
        colors = []
        color_0 = random.randint(1, 15)
        # color_1 should be different from color_0 and 0
        color_1 = random.randint(1, 15)
        while color_1 == color_0 or color_1 == 0:
            color_1 = random.randint(1, 15)
        colors.append(color_0)
        colors.append(color_1)
        return colors

    def encode_text(self) -> List[List[int]]:
        info = []
        for t in self.text:
            info.append(self.enigma.encode_to_vec(t))
        return info

    def decode_word(self) -> str:
        return self.text

    def set_left_position(self, position: Point2D):
        self.position = position

    def set_center_position(self, position: Point2D):
        if self.length() % 2 == 0:
            self.position = position - Point2D(self.size * (self.length() / 2 - 0.5), 0)
        else:
            self.position = position - Point2D(self.size * (self.length() // 2), 0)

    def set_size(self, size: int):
        self.size = size

    def length(self):
        return len(self.info)

    def draw(self):
        prev_positions = []
        for i in range(0, len(self.info)):
            info = self.info[i]
            position_center = self.position + Point2D(i * self.size, 0)
            position_info_0 = position_center + Point2D(
                self.size * math.cos(info[0] * math.pi / 6),
                self.size * math.sin(info[0] * math.pi / 6),
            )
            pyxel.line(
                position_center.x,
                position_center.y,
                position_info_0.x,
                position_info_0.y,
                self.colors[0],
            )
            position_info_1 = position_center + Point2D(
                self.size * math.cos(info[1] * math.pi / 6),
                self.size * math.sin(info[1] * math.pi / 6),
            )
            pyxel.line(
                position_center.x,
                position_center.y,
                position_info_1.x,
                position_info_1.y,
                self.colors[1],
            )
            current_positions = [position_center, position_info_0, position_info_1]
            if len(prev_positions) > 0:
                for j in range(0, len(prev_positions)):
                    for k in range(0, len(current_positions)):
                        if (prev_positions[j] - current_positions[k]).norm() < 1e-3:
                            pyxel.circb(
                                prev_positions[j].x,
                                prev_positions[j].y,
                                self.size // 4,
                                self.colors[1],
                            )
            prev_positions = current_positions


class Translator:
    def __init__(self, enigma: Enigma):
        self.enigma = enigma

    def translate_text(self, text: str) -> Word:
        return Word(text, self.enigma)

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
        self.width = width
        self.height = height
        self.enigma = Enigma()
        self.translator = Translator(self.enigma)

    def init(self):
        pass

    def reset(self):
        pass

    def update(self):
        pass

    def draw(self):
        position = Point2D(self.width / 2, self.height / 4)
        size = 20
        word_num = 15
        for i in range(0, word_num):
            text = ""
            for j in range(0, random.randint(5, 10)):
                text = text + chr(random.randint(65, 90))
            word = self.translator.translate_text(text)
            word.set_size(size)
            word.set_center_position(position)
            word.draw()
            position = position + Point2D(0, size * 2)
