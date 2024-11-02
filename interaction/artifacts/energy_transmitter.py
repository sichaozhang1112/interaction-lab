import pyxel
import random
import math
from typing import List, Tuple
from utils.geometry import Oval, Point2D
from utils.maths import Range


class EnergyRing(Oval):
    def __init__(
        self, a: float, a_range: Range, position: Point2D, angle: float = 0.0
    ) -> None:
        super().__init__(a, a * 0.3, position.x, position.y, angle)
        self.color = pyxel.COLOR_GREEN
        self.update_ratio = 0.5
        self.update_direction = 1
        self.a_max = a_range.max
        self.a_min = a_range.min

    def draw(self) -> None:
        for i in range(len(self.points)):
            pyxel.line(
                self.points[i].x,
                self.points[i].y,
                self.points[(i + 1) % len(self.points)].x,
                self.points[(i + 1) % len(self.points)].y,
                self.color,
            )

    def update(self) -> None:
        if self.update_ratio == 0:
            return

        if abs(self.update_ratio) >= 1:
            updated_a = self.a + self.update_direction * self.update_ratio
            if updated_a < self.a_min or updated_a > self.a_max:
                self.update_direction = -self.update_direction
            self.set_geometry(updated_a, self.b)
        else:
            update_frame = int(1 / self.update_ratio)
            if pyxel.frame_count % update_frame == 0:
                updated_a = self.a + self.update_direction
                if updated_a < self.a_min or updated_a > self.a_max:
                    self.update_direction = -self.update_direction
                self.set_geometry(updated_a, self.b)


class EnergyTransmitter:
    def __init__(self, positions: List[Point2D], a_range: Range) -> None:
        self.a_max = a_range.max
        self.a_min = a_range.min
        self.energy_rings = self.create_energy_rings(self.downsample_points(positions))

    def downsample_points(self, positions: List[Point2D]) -> List[Point2D]:
        distance = 0
        distance_threshold = 5
        downsampled_positions = [positions[0]]
        for i in range(1, len(positions)):
            distance += (positions[i] - positions[i - 1]).norm()
            if distance >= distance_threshold or i == len(positions) - 1:
                downsampled_positions.append(positions[i])
                distance = 0
        return downsampled_positions

    def create_energy_rings(self, positions) -> List[EnergyRing]:
        current_a = self.a_min
        change_a = 5
        energy_rings = []
        for i in range(len(positions)):
            position = positions[i]
            if i == len(positions) - 1:
                position_diff = positions[i] - positions[i - 1]
            else:
                position_diff = positions[i + 1] - positions[i]
            angle = math.atan2(position_diff.y, position_diff.x) + math.pi / 2
            a = current_a
            energy_ring = EnergyRing(a, Range(self.a_min, self.a_max), position, angle)
            energy_rings.append(energy_ring)
            if current_a + change_a > self.a_max or current_a + change_a < self.a_min:
                change_a = -change_a
            current_a += change_a
        return energy_rings

    def draw(self) -> None:
        for energy_ring in self.energy_rings:
            energy_ring.draw()

    def update(self) -> None:
        for energy_ring in self.energy_rings:
            energy_ring.update()


class EnergyRingUnittest:
    def __init__(self) -> None:
        self.width = 1920
        self.height = 1080
        pyxel.init(self.width, self.height, title="EnergyRingUnittest")
        pyxel.mouse(False)
        self.init_random_energy_ring()
        pyxel.run(self.update, self.draw)

    def init_random_energy_ring(self):
        a = 40
        a_range = Range(25, 50)
        position = Point2D(pyxel.width / 2, pyxel.height / 2)
        angle = random.uniform(0, 2 * math.pi)
        self.energy_ring = EnergyRing(a, a_range, position, angle)

    def draw(self) -> None:
        pyxel.cls(0)
        self.energy_ring.draw()

    def update(self) -> None:
        self.energy_ring.update()


class EnergyTransmitterUnittest:
    def __init__(self) -> None:
        self.width = 1920
        self.height = 1080
        pyxel.init(self.width, self.height, title="EnergyRingUnittest")
        pyxel.mouse(False)
        self.init_random_energy_transimitter()
        pyxel.run(self.update, self.draw)

    def init_random_energy_transimitter(self):
        positionCenter = Point2D(pyxel.width / 2, pyxel.height / 2)
        positionNum = 1000
        ratio = 1 / positionNum
        positions = []
        radius = 100
        for i in range(positionNum):
            position = positionCenter + Point2D(
                math.cos(2 * math.pi * i * ratio) * radius,
                math.sin(2 * math.pi * i * ratio) * radius,
            )
            positions.append(position)
        self.energy_transmitter = EnergyTransmitter(positions, Range(50, 100))

    def draw(self) -> None:
        pyxel.cls(0)
        self.energy_transmitter.draw()

    def update(self) -> None:
        self.energy_transmitter.update()
