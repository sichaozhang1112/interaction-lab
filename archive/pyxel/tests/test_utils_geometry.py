from utils.geometry import Point2D, LineSegment, Oval


def test_point2d_operations():
    a = Point2D(1, 2)
    b = Point2D(3, 4)
    c = a + b
    assert c.x == 4 and c.y == 6
    d = b - a
    assert d.x == 2 and d.y == 2
    e = a * 2
    assert e.x == 2 and e.y == 4


def test_norm_and_rotate():
    p = Point2D(3, 4)
    assert abs(p.norm() - 5.0) < 1e-6
    origin = Point2D(0, 0)
    r = Point2D(1, 0).rotate(origin, 3.14159265 / 2)
    # rotated should be near (0,1)
    assert abs(r.x) < 0.1 and abs(r.y - 1) < 0.1


def test_line_segment_and_oval_points():
    a = Point2D(0, 0)
    b = Point2D(10, 0)
    seg = LineSegment(a, b)
    mid = seg.get_point(0.5)
    assert abs(mid.x - 5.0) < 1e-6
    assert abs(seg.get_length() - 10.0) < 1e-6

    oval = Oval(10, 5, 0, 0, angle=0.0)
    pts = oval.get_points()
    assert len(pts) == 100
