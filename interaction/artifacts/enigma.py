import random
from typing import Dict, List, Optional


# Enigma: maps textual info (A-Z,0-9) to an integer energy (1..36) and back.
class Enigma:
    def __init__(self, seed: Optional[int] = None) -> None:
        # deterministic ordering by default; pass a seed for a shuffled mapping
        base = [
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
        if seed is None:
            # keep deterministic mapping unless caller requests randomness
            self._alphabet = base
        else:
            rnd = random.Random(seed)
            self._alphabet = base[:]
            rnd.shuffle(self._alphabet)

        self._encode_map: Dict[str, int] = self._generate_encode_map()
        self._decode_map: Dict[int, str] = self._generate_decode_map()

    def _generate_encode_map(self):
        encode_map = {}
        for i in range(0, len(self._alphabet)):
            encode_map[self._alphabet[i]] = i + 1
        return encode_map

    def _generate_decode_map(self):
        decode_map = {}
        for i in range(0, len(self._alphabet)):
            decode_map[i + 1] = self._alphabet[i]
        return decode_map

    def encode(self, info: str) -> int:
        """Encode a single character into an energy value (1..36).

        Raises ValueError for unknown characters.
        """
        if info.islower():
            info = info.upper()
        if info not in self._encode_map:
            raise ValueError(f"[Enigma::encode] Unknown character: {info!r}")
        return self._encode_map[info]

    def encode_to_vec(self, info: str) -> List[int]:
        """Return a 2-element vector [q, r] such that energy = q*6 + r.

        Raises ValueError for unknown characters.
        """
        val = self.encode(info)
        # val is within 1..36
        q = val // 6
        r = val % 6
        return [q, r]

    def decode(self, energy: int) -> str:
        if energy not in self._decode_map:
            # print error message and raise for explicit failures
            raise ValueError(f"[Enigma::decode] ERROR: energy: {energy} must be within 1 to 36.")
        return self._decode_map[energy]

    def decode_from_vec(self, energy_list: List[int]) -> str:
        if not isinstance(energy_list, (list, tuple)) or len(energy_list) != 2:
            raise ValueError("energy_list must be a 2-element list/tuple")
        try:
            q = int(energy_list[0])
            r = int(energy_list[1])
        except (TypeError, ValueError):
            raise ValueError("energy_list elements must be integers")
        energy = q * 6 + r
        if energy not in self._decode_map:
            raise ValueError(f"[Enigma::decode_from_vec] invalid energy: {energy}")
        return self._decode_map[energy]
