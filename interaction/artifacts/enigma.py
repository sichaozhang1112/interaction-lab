import random
from typing import List


# Enigma: info <-> energy
# variable: info: A-Z, 0-9
# variable: energy: 1-36
# function: encode: info -> energy
# function: decode: energy -> info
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
        self._encode_map = self._generate_encode_map()
        self._decode_map = self._generate_decode_map()

    def _generate_encode_map(self):
        encode_map = {}
        for i in range(0, len(self.list)):
            encode_map[self.list[i]] = i + 1
        return encode_map

    def _generate_decode_map(self):
        decode_map = {}
        for i in range(0, len(self.list)):
            decode_map[i + 1] = self.list[i]
        return decode_map

    def encode(self, info):
        if info.islower():
            info = info.upper()
        if info not in self._encode_map:
            return -1
        return self._encode_map[info]

    def encode_to_vec(self, info) -> List[int]:
        vec = []
        vec.append(self.encode(info) // 6)
        vec.append(self.encode(info) % 6)
        return vec

    def decode(self, energy: int) -> str:
        if energy not in self._decode_map:
            # print error message
            print(f"[Enigma::decode] ERROR: energy: {energy} must be within 1 to 36.")
            return ""
        return self._decode_map[energy]

    def decode_from_vec(self, energy_list: List[int]) -> str:
        return self._decode_map[energy_list[0] * 6 + energy_list[1]]
