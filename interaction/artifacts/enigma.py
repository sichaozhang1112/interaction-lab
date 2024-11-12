import random
from typing import List


class Enigma:
    def __init__(self):
        self.list = [
            "A",
            "B",
            "C",
            "D",
            "E",
            "F",
            "G",
            "H",
            "I",
            "J",
            "K",
            "L",
            "M",
            "N",
            "O",
            "P",
            "Q",
            "R",
            "S",
            "T",
            "U",
            "V",
            "W",
            "X",
            "Y",
            "Z",
            "1",
            "2",
            "3",
            "4",
            "5",
            "6",
            "7",
            "8",
            "9",
            "0",
        ]
        random.shuffle(self.list)
        self.encode_map = self.generate_encode_map()
        self.decode_map = self.generate_decode_map()

    def generate_encode_map(self):
        encode_map = {}
        for i in range(0, len(self.list)):
            encode_map[self.list[i]] = i
        return encode_map

    def generate_decode_map(self):
        decode_map = {}
        for i in range(0, len(self.list)):
            decode_map[i + 1] = self.list[i]
        return decode_map

    def encode(self, text):
        if text.islower():
            text = text.upper()
        if text not in self.encode_map:
            return -1
        return self.encode_map[text]

    def encode_to_vec(self, text) -> List[int]:
        vec = []
        vec.append(self.encode(text) // 6)
        vec.append(self.encode(text) % 6)
        return vec

    def decode(self):
        return self.decode_map[text]

    def decode_from_vec(self, vec: List[int]) -> str:
        return self.decode_map[vec[0] * 6 + vec[1]]
