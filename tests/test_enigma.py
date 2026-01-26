import pytest

from artifacts.enigma import Enigma


def test_encode_decode_roundtrip_all_chars():
    e = Enigma()
    # test all valid characters in the mapping
    for ch in list("ABCDEFGHIJKLMNOPQRSTUVWXYZ1234567890"):
        val = e.encode(ch)
        assert isinstance(val, int)
        assert 1 <= val <= 36
        decoded = e.decode(val)
        assert decoded == ch


def test_encode_invalid_raises():
    e = Enigma()
    with pytest.raises(ValueError):
        e.encode(" ")
    with pytest.raises(ValueError):
        e.encode("!")


def test_encode_to_vec_and_decode_from_vec():
    e = Enigma()
    v = e.encode_to_vec("A")
    assert isinstance(v, list) and len(v) == 2
    # roundtrip via vec
    energy = v[0] * 6 + v[1]
    assert e.decode(energy) == "A"


def test_decode_from_vec_invalid_inputs():
    e = Enigma()
    with pytest.raises(ValueError):
        e.decode_from_vec([1])
    with pytest.raises(ValueError):
        e.decode_from_vec(["a", 1])
    # out of range
    with pytest.raises(ValueError):
        e.decode_from_vec([100, 100])
