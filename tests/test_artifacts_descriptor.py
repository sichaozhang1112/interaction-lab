from artifacts.descriptor import Descriptor, DescriptorUnittest
from artifacts.translator import Translator
from artifacts.enigma import Enigma
from utils.geometry import Point2D


def test_descriptor_set_word_and_draw():
    enigma = Enigma()
    translator = Translator(enigma)
    word = translator.translate_text("HELLO")
    desc = Descriptor(Point2D(100, 100), 200)
    desc.set_word(word)
    # draw should not raise
    desc.draw()
