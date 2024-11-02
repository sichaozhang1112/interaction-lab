import pyxel
import math
import random
from typing import List


class Point2D:
    def __init__(self, x: float, y: float) -> None:
        self.x = x
        self.y = y

    def __add__(self, other):
        return Point2D(self.x + other.x, self.y + other.y)

    def __sub__(self, other):
        return Point2D(self.x - other.x, self.y - other.y)

    def __mul__(self, other):
        return Point2D(self.x * other, self.y * other)

    def norm(self):
        return math.sqrt(self.x**2 + self.y**2)

    def __str__(self):
        return f"({self.x}, {self.y})"


class LineSegment:
    def __init__(self, start: Point2D, end: Point2D) -> None:
        self.start = start
        self.end = end

    def get_start(self) -> Point2D:
        return self.start

    def get_end(self) -> Point2D:
        return self.end

    def get_point(self, t) -> Point2D:
        return self.start + (self.end - self.start) * t

    def get_length(self) -> float:
        return (self.end - self.start).norm()


class Oval:
    def __init__(self, a, b, x, y) -> None:
        self.a = a
        self.b = b
        self.origin = Point2D(x, y)

    def set_geometry(self, a, b):
        self.a = a
        self.b = b

    def get_points(self) -> List[Point2D]:
        points = []
        n = max(self.a, self.b)
        for i in range(n):
            angle = 2 * math.pi * i / n
            point = Point2D(
                self.origin.x + self.a * math.cos(angle),
                self.origin.y + self.b * math.sin(angle),
            )
            points.append(point)
        return points

    def __str__(self):
        points = self.get_points()
        return " ".join([str(p) for p in points])


class GeometryUnitTest:
    def __init__(self) -> None:
        self.width = 240
        self.height = 180
        pyxel.init(self.width, self.height, title="Geometry Unittest")
        pyxel.mouse(False)
        self.init_random_oval()
        pyxel.run(self.update, self.draw)

    def init_random_oval(self):
        a = 10
        b = 5
        x = pyxel.width / 2
        y = pyxel.height / 2
        self.oval = Oval(a, b, x, y)
        self.oval_a_change = 1

    def update_oval(self):
        oval_a = self.oval.a + self.oval_a_change
        if oval_a > 20 or oval_a < 5:
            self.oval_a_change = -self.oval_a_change
        self.oval.set_geometry(oval_a, self.oval.b)

    def draw(self) -> None:
        pyxel.cls(0)
        self.update_oval()
        points = self.oval.get_points()
        for i in range(len(points)):
            pyxel.line(
                points[i].x,
                points[i].y,
                points[(i + 1) % len(points)].x,
                points[(i + 1) % len(points)].y,
                7,
            )

    def update(self) -> None:
        pass


GeometryUnitTest()
