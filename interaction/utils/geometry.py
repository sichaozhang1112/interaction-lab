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

    def rotate(self, point, angle):
        relative_point = self - point
        rotated_point = Point2D(
            relative_point.x * math.cos(angle) - relative_point.y * math.sin(angle),
            relative_point.x * math.sin(angle) + relative_point.y * math.cos(angle),
        )
        return rotated_point + point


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
    def __init__(self, a, b, x, y, angle=0.0) -> None:
        self.a = a
        self.b = b
        self.origin = Point2D(x, y)
        self.angle = angle
        self.points = self.get_points()

    def set_geometry(self, a, b):
        self.a = a
        self.b = b
        self.points = self.get_points()

    def get_points(self) -> List[Point2D]:
        points = []
        n = 100
        for i in range(n):
            angle = 2 * math.pi * i / n
            point = Point2D(
                self.origin.x + self.a * math.cos(angle),
                self.origin.y + self.b * math.sin(angle),
            )
            rotated_point = point.rotate(self.origin, self.angle)
            points.append(rotated_point)
        return points

    def get_origin(self) -> Point2D:
        return self.origin

    def __str__(self):
        return " ".join([str(p) for p in self.points])


class GeometryUnitTest:
    def __init__(self) -> None:
        self.width = 240
        self.height = 180
        pyxel.init(self.width, self.height, title="GeometryUnittest")
        pyxel.mouse(False)
        self.init_random_oval()
        pyxel.run(self.update, self.draw)

    def init_random_oval(self):
        a = random.randint(5, 20)
        b = random.randint(5, 20)
        x = pyxel.width / 2
        y = pyxel.height / 2
        angle = random.uniform(0, 2 * math.pi)
        self.oval = Oval(a, b, x, y, angle)

    def draw(self) -> None:
        pyxel.cls(0)
        points = self.oval.points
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
