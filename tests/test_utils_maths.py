from utils.maths import Range


def test_range_check_and_clamp():
    r = Range(0, 10)
    assert r.check_range(5.0)
    assert not r.check_range(-1)
    assert r.clamp(20) == 10
    assert r.clamp(-5) == 0
    assert str(r).startswith("(")
