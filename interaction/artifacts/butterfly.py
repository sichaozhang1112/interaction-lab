import pyxel
import math
import random
from enum import Enum
from typing import List
from utils.geometry import Point2D
from utils.maths import Range


class BufferflyStatus(Enum):
    STOP = 0
    TO_FLY = 1
    FLY = 2


class Butterfly:
    def __init__(self, position: Point2D, debug=False):
        self.size = 15
        self.status = BufferflyStatus.STOP
        self.wing_angle = math.pi / 2
        self.wing_flap_speed = 0.1
        self.position = position
        self.fly_path: List[Point2D] = []
        self.fly_path_index = 0
        self.is_loop = False
        self.color = pyxel.COLOR_LIGHT_BLUE
        self.fly_color = random.randint(1, 15)
        self.stop_color = pyxel.COLOR_LIGHT_BLUE
        self.debug = debug

    def set_destination(self, destination: Point2D, is_loop=False):
        angle = math.atan2(destination.y - self.position.y, destination.x - self.position.x)
        forward_path: List[Point2D] = self.generate_fly_path(self.position, destination, angle)
        self.fly_path = forward_path
        if is_loop:
            backward_path: List[Point2D] = self.generate_fly_path(destination, self.position, angle)
            for point in backward_path:
                self.fly_path.append(point)
        self.is_loop = is_loop

    def generate_fly_path(self, start: Point2D, end: Point2D, angle) -> List[Point2D]:
        path = []

        distance = (end - start).norm()
        default_single_cycle_distance = 60
        default_maginitude = 10
        cycle_num = max(1, int(distance / default_single_cycle_distance))
        single_cycle_distance = distance / float(cycle_num)
        magnitude = default_maginitude * (single_cycle_distance / default_single_cycle_distance)

        point_count_per_cycle = 100
        for i in range(cycle_num):
            for j in range(point_count_per_cycle):
                t = (i * point_count_per_cycle + j) / (cycle_num * point_count_per_cycle)
                k = j / point_count_per_cycle
                path.append(
                    start
                    + (end - start) * t
                    + Point2D(
                        0,
                        magnitude * math.sin(2 * math.pi * k),
                    ).rotate(Point2D(0, 0), angle)
                )
        return path

    def check_touched(self):
        touch_distance_threshold = 30
        mouse_position = Point2D(pyxel.mouse_x, pyxel.mouse_y)
        if (mouse_position - self.position).norm() < touch_distance_threshold:
            return True
        return False

    def calculate_destination(self) -> Point2D:
        angle = math.atan2(self.position.y - pyxel.mouse_y, self.position.x - pyxel.mouse_x)
        distance = 120
        destination = Point2D(
            self.position.x + distance * math.cos(angle), self.position.y + distance * math.sin(angle)
        )
        return destination

    def update_status(self):
        if self.status == BufferflyStatus.STOP:
            self.color = self.stop_color
            self.fly_path = []
            self.fly_path_index = 0
            if self.check_touched():
                self.status = BufferflyStatus.TO_FLY
                self.set_destination(self.calculate_destination(), is_loop=False)
        elif self.status == BufferflyStatus.TO_FLY:
            self.color = self.fly_color
        elif self.status == BufferflyStatus.FLY:
            self.color = self.fly_color
            if self.fly_path_index >= len(self.fly_path):
                self.status = BufferflyStatus.STOP


    def update_wing_angle(self):
        fly_wing_angle_range = Range(0, 5 * math.pi / 12)
        to_fly_wing_flap_speed = -0.3

        if self.status == BufferflyStatus.STOP:
            self.wing_angle = math.pi / 2
        elif self.status == BufferflyStatus.TO_FLY:
            self.wing_angle += to_fly_wing_flap_speed
            if self.wing_angle <= 0:
                self.status = BufferflyStatus.FLY
        elif self.status == BufferflyStatus.FLY:
            self.wing_angle = fly_wing_angle_range.clamp(self.wing_angle)
            self.wing_angle += self.wing_flap_speed
            if not fly_wing_angle_range.check_range(self.wing_angle):
                self.wing_flap_speed *= -1

    def update_position(self):
        if self.status == BufferflyStatus.TO_FLY or self.status == BufferflyStatus.STOP:
            return

        if len(self.fly_path) == 0:
            return

        if self.status == BufferflyStatus.FLY:
            if self.fly_path_index < len(self.fly_path):
                self.position = self.fly_path[self.fly_path_index]
                self.fly_path_index += 1
            if self.fly_path_index >= len(self.fly_path) and self.is_loop:
                self.fly_path_index = 0

    def update(self):
        self.update_status()
        self.update_wing_angle()
        self.update_position()

    def draw_wings(self):
        wing_ratio = 0.7
        right_wing_angle = self.wing_angle + math.pi
        right_wing_start = (
            self.position
            + Point2D(
                self.size * math.cos(math.pi + right_wing_angle),
                self.size * math.sin(math.pi + right_wing_angle),
            )
            * wing_ratio
        )
        right_wing_end = self.position + Point2D(
            self.size * math.cos(right_wing_angle),
            self.size * math.sin(right_wing_angle),
        )
        pyxel.line(
            right_wing_start.x,
            right_wing_start.y,
            right_wing_end.x,
            right_wing_end.y,
            self.color,
        )

        left_wing_angle = 2 * math.pi - self.wing_angle
        left_wing_start = (
            self.position
            + Point2D(
                self.size * math.cos(math.pi + left_wing_angle),
                self.size * math.sin(math.pi + left_wing_angle),
            )
            * wing_ratio
        )
        left_wing_end = self.position + Point2D(
            self.size * math.cos(left_wing_angle), self.size * math.sin(left_wing_angle)
        )
        pyxel.line(
            left_wing_start.x,
            left_wing_start.y,
            left_wing_end.x,
            left_wing_end.y,
            self.color,
        )


    def draw_fly_path(self):
        for i in range(len(self.fly_path)):
            pyxel.pset(self.fly_path[i].x, self.fly_path[i].y, self.color)

    def draw(self):
        self.draw_wings()
        if self.debug:
            self.draw_fly_path()


class ButterflyUnittest:
    def __init__(self) -> None:
        self.width = 1920
        self.height = 1080
        pyxel.init(self.width, self.height, title="EnergyRingUnittest")
        pyxel.mouse(True)
        self.butterflies = []
        self.init_random_butterflies()
        pyxel.run(self.update, self.draw)

    def init_random_butterflies(self):
        butterfly_lateral_cnt = 20
        butterfly_vertical_cnt = 10
        butterfly_distance = 50
        position_center = Point2D(self.width / 2, self.height / 2)
        for i in range(butterfly_lateral_cnt):
            for j in range(butterfly_vertical_cnt):
                position = Point2D(
                    position_center.x
                    + i * butterfly_distance
                    - butterfly_distance * butterfly_lateral_cnt / 2,
                    position_center.y
                    + j * butterfly_distance
                    - butterfly_distance * butterfly_vertical_cnt / 2,
                )
                butterfly = Butterfly(position)
                self.butterflies.append(butterfly)

    def draw(self) -> None:
        pyxel.cls(0)
        for butterfly in self.butterflies:
            butterfly.draw()

    def update(self) -> None:
        for butterfly in self.butterflies:
            butterfly.update()
