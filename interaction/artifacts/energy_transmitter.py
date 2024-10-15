import pyxel
import random
import math
from typing import List, Tuple
from utils.geometry import Oval, Point2D
from utils.maths import Range


class EnergyRing(Oval):
    def __init__(
        self,
        initial_energy: float,
        position: Point2D,
        angle: float = 0.0,
        energy_capacity=1.0,
    ) -> None:
        self.oval_ratio = 0.3
        self.energy_capacity = energy_capacity
        self.energy = initial_energy * self.energy_capacity
        super().__init__(
            self.energy,
            self.energy * self.oval_ratio,
            position.x,
            position.y,
            angle,
        )
        self.color = pyxel.COLOR_GREEN
        self.update_ratio = 0.5
        self.update_direction = 1
        self.target_energy_list = []

    def draw(self) -> None:
        for i in range(len(self.points)):
            pyxel.line(
                self.points[i].x,
                self.points[i].y,
                self.points[(i + 1) % len(self.points)].x,
                self.points[(i + 1) % len(self.points)].y,
                self.color,
            )

    def add_target_energy(self, target_energy):
        self.target_energy_list.append(target_energy)

    def update(self) -> None:
        if self.update_ratio == 0:
            return

        if len(self.target_energy_list) == 0 and abs(self.energy) < 1e-3:
            self.energy = 0
            return

        target_energy = (
            self.target_energy_list[0] if len(self.target_energy_list) > 0 else 0
        )

        is_energy_updated = False
        if abs(self.update_ratio) >= 1:
            self.energy = self.energy + self.update_direction * self.update_ratio
            is_energy_updated = True
        else:
            update_frame = int(1 / self.update_ratio)
            if pyxel.frame_count % update_frame == 0:
                self.energy = self.energy + self.update_direction
                is_energy_updated = True

        if not is_energy_updated:
            return

        if (self.update_direction > 0 and self.energy >= target_energy) or (
            self.update_direction < 0 and self.energy <= target_energy
        ):
            if len(self.target_energy_list) > 0:
                self.target_energy_list.pop(0)
            else:
                self.energy = 0

            if len(self.target_energy_list) > 0:
                self.update_direction = (
                    1 if self.energy < self.target_energy_list[0] else -1
                )
            else:
                self.update_direction = 1 if self.energy <= 0 else -1

        self.set_geometry(
            self.energy * self.energy_capacity,
            self.energy * self.oval_ratio * self.energy_capacity,
        )


class EnergyTransmitter:
    def __init__(self, positions: List[Point2D]) -> None:
        self.energy_rings = self.create_energy_rings(self.downsample_points(positions))
        self.input_energy_list = []
        self.input_energy_index = []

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
        energy_rings = []
        base_energy_capacity = 1.3
        for i in range(len(positions)):
            position = positions[i]
            if i == len(positions) - 1:
                position_diff = positions[i] - positions[i - 1]
            else:
                position_diff = positions[i + 1] - positions[i]
            angle = math.atan2(position_diff.y, position_diff.x) + math.pi / 2
            energy_capacity = base_energy_capacity + math.sin(i * math.pi / 10)
            energy_ring = EnergyRing(0.0, position, angle, energy_capacity)
            energy_rings.append(energy_ring)
        return energy_rings

    def add_input_energy(self, input_energy: float) -> None:
        self.input_energy_list.append(input_energy)
        self.input_energy_index.append(0)

    def draw(self) -> None:
        for energy_ring in self.energy_rings:
            energy_ring.draw()

    def update(self) -> None:
        to_remove_cnt = 0
        for i in range(len(self.input_energy_list)):
            input_energy = self.input_energy_list[i]
            input_energy_index = self.input_energy_index[i]
            if input_energy_index >= len(self.energy_rings):
                to_remove_cnt += 1
                continue
            self.energy_rings[input_energy_index].add_target_energy(input_energy)
            self.input_energy_index[i] += 1

        for _ in range(to_remove_cnt):
            self.input_energy_list.pop(0)
            self.input_energy_index.pop(0)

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
        initial_energy = random.uniform(0, 100)
        position = Point2D(pyxel.width / 2, pyxel.height / 2)
        angle = random.uniform(0, 2 * math.pi)
        self.energy_ring = EnergyRing(initial_energy, position, angle)
        for _ in range(10):
            target_energy = random.uniform(1, 36)
            self.energy_ring.add_target_energy(target_energy)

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
        self.energy_transmitters = []
        self.init_random_energy_transimitters()
        pyxel.run(self.update, self.draw)

    def init_random_energy_transimitters(self):
        # Random energy transmitter ring
        ring_num = 5
        for ring_index in range(ring_num):
            positionCenter = Point2D(pyxel.width / 3, pyxel.height / 2)
            positionNum = 1000
            ratio = 1 / positionNum
            positions = []
            radius = 50 * (ring_index + 1)
            for i in range(positionNum):
                position = positionCenter + Point2D(
                    math.cos(2 * math.pi * i * ratio) * radius,
                    math.sin(2 * math.pi * i * ratio) * radius,
                )
                positions.append(position)
            self.energy_transmitters.append(EnergyTransmitter(positions))

        # Random energy transmitter string
        string_lateral_distance = 50
        string_num = 3
        for string_index in range(string_num):
            positionCenter = Point2D(
                2 * pyxel.width / 3
                - string_lateral_distance * string_num / 2
                + string_lateral_distance * string_index,
                pyxel.height / 2,
            )
            positionNum = 1000
            ratio = 1 / positionNum
            positions = []
            for i in range(positionNum):
                position = positionCenter + Point2D(
                    0, pyxel.height / 4 - pyxel.height / 2 * i * ratio
                )
                positions.append(position)
            self.energy_transmitters.append(EnergyTransmitter(positions))

    def draw(self) -> None:
        pyxel.cls(0)
        for energy_transmitter in self.energy_transmitters:
            energy_transmitter.draw()

    def update(self) -> None:
        key = self.check_keyboard_input()
        if key is not pyxel.KEY_NONE:
            for energy_transmitter in self.energy_transmitters:
                energy_transmitter.add_input_energy(self.encode_key_to_energy(key))
        for energy_transmitter in self.energy_transmitters:
            energy_transmitter.update()

    def encode_key_to_energy(self, key: int) -> float:
        if key >= pyxel.KEY_A and key <= pyxel.KEY_Z:
            return key - pyxel.KEY_A + 1
        if key >= pyxel.KEY_0 and key <= pyxel.KEY_9:
            return key - pyxel.KEY_0 + 27
        return 0.0

    def check_keyboard_input(self) -> int:
        for key in range(pyxel.KEY_A, pyxel.KEY_Z + 1):
            if pyxel.btnp(key):
                return key

        for key in range(pyxel.KEY_0, pyxel.KEY_9 + 1):
            if pyxel.btnp(key):
                return key

        return pyxel.KEY_NONE
