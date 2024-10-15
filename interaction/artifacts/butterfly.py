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
    def __init__(self, position: Point2D):
        self.size = 15
        self.status = BufferflyStatus.STOP
        self.wing_angle = math.pi / 2
        self.wing_flap_speed = 0.1
        self.position = position
        self.fly_path = []
        self.is_loop = False
        self.color = pyxel.COLOR_LIGHT_BLUE

    def set_destination(self, destination: Point2D, is_loop=False):
        self.fly_path = [self.position, self.destination]
        self.is_loop = is_loop

    def check_touched(self):
        touch_distance_threshold = 30
        mouse_position = Point2D(pyxel.mouse_x, pyxel.mouse_y)
        if (mouse_position - self.position).norm() < touch_distance_threshold:
            return True
        return False

    def update_status(self):
        if self.status == BufferflyStatus.STOP:
            if self.check_touched():
                self.status = BufferflyStatus.TO_FLY
                self.color = random.randint(1, 15)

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

    def update(self):
        self.update_status()
        self.update_wing_angle()

    def draw(self):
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
