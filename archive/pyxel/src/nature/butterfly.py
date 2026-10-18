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
    TO_STOP = 3


class Butterfly:
    def __init__(self, position: Point2D, debug=False):
        self.size = 15
        self.status = BufferflyStatus.STOP
        self.wing_angle = math.pi / 2
        self.wing_flap_speed = random.uniform(0.05, 0.15)
        self.position = position
        self.fly_path: List[Point2D] = []
        self.fly_path_index = 0
        self.is_loop = False
        self.color = pyxel.COLOR_LIGHT_BLUE
        self.fly_color = random.randint(1, 15)
        self.stop_color = pyxel.COLOR_LIGHT_BLUE
        self.debug = debug
        self.stop_nodes = []
        self.destination = None
        self.base_angle = self.select_base_angle()
        self.boring_counter = 0
        self.boring_threshold = random.randint(500, 600)
        self.attracted_posibility = random.uniform(0.0, 0.01)

    def select_base_angle(self):
        base_angle_cnt = 6
        base_angles = []
        for i in range(base_angle_cnt):
            base_angles.append(i * 2 * math.pi / base_angle_cnt)
        return random.choice(base_angles)

    def set_stop_nodes(self, stop_nodes: List[Point2D]):
        self.stop_nodes = stop_nodes

    def set_destination(self, destination: Point2D, is_loop=False):
        self.destination = destination if not is_loop else None
        angle = math.atan2(
            destination.y - self.position.y, destination.x - self.position.x
        )
        forward_path: List[Point2D] = self.generate_fly_path(
            self.position, destination, angle
        )
        self.fly_path = forward_path
        if is_loop:
            backward_path: List[Point2D] = self.generate_fly_path(
                destination, self.position, angle
            )
            for point in backward_path:
                self.fly_path.append(point)
        self.is_loop = is_loop
        self.fly_path_index = 0

    def generate_fly_path(self, start: Point2D, end: Point2D, angle) -> List[Point2D]:
        path = []

        distance = (end - start).norm()
        default_single_cycle_distance = 60
        default_maginitude = 10
        cycle_num = max(1, int(distance / default_single_cycle_distance))
        single_cycle_distance = distance / float(cycle_num)
        magnitude = default_maginitude * (
            single_cycle_distance / default_single_cycle_distance
        )

        point_count_per_cycle = random.randint(50, 200)
        for i in range(cycle_num):
            for j in range(point_count_per_cycle):
                t = (i * point_count_per_cycle + j) / (
                    cycle_num * point_count_per_cycle
                )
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

    def update_boring_counter(self):
        if self.status == BufferflyStatus.STOP:
            self.boring_counter += 1
        else:
            self.boring_counter = 0

    def check_bored(self):
        if self.boring_counter > self.boring_threshold:
            return True
        return False

    def get_closest_stop_node(self, fly_direction_angle) -> Point2D:
        visible_range = Range(
            fly_direction_angle - math.pi / 4, fly_direction_angle + math.pi / 4
        )

        closest_stop_node = None
        distance_threshold = 1e-3
        for stop_node in self.stop_nodes:
            if (stop_node - self.position).norm() < distance_threshold:
                continue
            stop_node_angle = math.atan2(
                stop_node.y - self.position.y, stop_node.x - self.position.x
            )
            if not visible_range.check_range(stop_node_angle):
                continue
            if closest_stop_node is None:
                closest_stop_node = stop_node
            elif (stop_node - self.position).norm() < (
                closest_stop_node - self.position
            ).norm():
                closest_stop_node = stop_node

        if closest_stop_node is not None:
            return closest_stop_node

        return None

    def get_attracted_stop_node(self, fly_direction_angle) -> Point2D:
        visible_range = Range(
            fly_direction_angle - math.pi / 4, fly_direction_angle + math.pi / 4
        )

        closest_stop_node = None
        distance_threshold = 1e-3
        for stop_node in self.stop_nodes:
            if random.random() > self.attracted_posibility:
                continue
            if (stop_node - self.position).norm() < distance_threshold:
                continue
            stop_node_angle = math.atan2(
                stop_node.y - self.position.y, stop_node.x - self.position.x
            )
            if not visible_range.check_range(stop_node_angle):
                continue
            if closest_stop_node is None:
                closest_stop_node = stop_node
            elif (stop_node - self.position).norm() < (
                closest_stop_node - self.position
            ).norm():
                closest_stop_node = stop_node

        if closest_stop_node is not None:
            return closest_stop_node

        return None

    def get_destination_when_touched(self) -> Point2D:
        fly_direction_angle = math.atan2(
            self.position.y - pyxel.mouse_y, self.position.x - pyxel.mouse_x
        )

        closest_stop_node = self.get_attracted_stop_node(fly_direction_angle)

        if closest_stop_node is not None:
            return closest_stop_node

        return None

    def get_destination_default(self) -> Point2D:
        fly_direction_angle = math.atan2(
            self.position.y - pyxel.mouse_y, self.position.x - pyxel.mouse_x
        )
        distance = 180
        destination = Point2D(
            self.position.x + distance * math.cos(fly_direction_angle),
            self.position.y + distance * math.sin(fly_direction_angle),
        )
        return destination

    def get_destination_when_fly(self) -> Point2D:
        if len(self.fly_path) < 2:
            return None

        if self.destination is not None:
            return None

        fly_direction_angle = math.atan2(
            self.fly_path[(self.fly_path_index + 1) % len(self.fly_path)].y
            - self.position.y,
            self.fly_path[(self.fly_path_index + 1) % len(self.fly_path)].x
            - self.position.x,
        )
        closest_stop_node = self.get_attracted_stop_node(fly_direction_angle)

        if closest_stop_node is not None:
            return closest_stop_node

        return None

    def update_color(self):
        if self.status == BufferflyStatus.STOP:
            self.color = self.stop_color
        else:
            self.color = self.fly_color

    def clear_fly_path(self):
        self.fly_path = []
        self.fly_path_index = 0
        self.destination = None

    def update_status(self):
        if self.status == BufferflyStatus.STOP:
            self.clear_fly_path()
            if self.check_touched() or self.check_bored():
                self.status = BufferflyStatus.TO_FLY
                destination = self.get_destination_when_touched()
                if destination is not None:
                    self.set_destination(destination, is_loop=False)
                else:
                    self.set_destination(self.get_destination_default(), is_loop=True)
        elif self.status == BufferflyStatus.FLY:
            if self.destination is None:
                destination = self.get_destination_when_fly()
                if destination is not None:
                    self.set_destination(destination, is_loop=False)
            if self.fly_path_index >= len(self.fly_path) and not self.is_loop:
                self.status = BufferflyStatus.TO_STOP
        elif self.status == BufferflyStatus.TO_STOP:
            self.position = self.destination

    def update_wing_angle(self):
        fly_wing_angle_range = Range(0, 5 * math.pi / 12)
        to_fly_wing_flap_speed = -0.3
        to_stop_wing_flap_speed = 0.1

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
        elif self.status == BufferflyStatus.TO_STOP:
            self.wing_angle += to_stop_wing_flap_speed
            if self.wing_angle > math.pi / 2:
                self.status = BufferflyStatus.STOP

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
        self.update_color()
        self.update_wing_angle()
        self.update_position()
        self.update_boring_counter()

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
        right_wing_start = right_wing_start.rotate(self.position, self.base_angle)
        right_wing_end = self.position + Point2D(
            self.size * math.cos(right_wing_angle),
            self.size * math.sin(right_wing_angle),
        )
        right_wing_end = right_wing_end.rotate(self.position, self.base_angle)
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
        left_wing_start = left_wing_start.rotate(self.position, self.base_angle)
        left_wing_end = self.position + Point2D(
            self.size * math.cos(left_wing_angle), self.size * math.sin(left_wing_angle)
        )
        left_wing_end = left_wing_end.rotate(self.position, self.base_angle)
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
    def __init__(self, width=1920, height=1080) -> None:
        self.width = width
        self.height = height
        self.butterflies = []

    def reset(self):
        self.butterflies = []

    def init(self, enigma):
        self.reset()
        self.init_random_butterflies()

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
        for butterfly in self.butterflies:
            butterfly.draw()

    def update(self) -> None:
        for butterfly in self.butterflies:
            butterfly.update()


class ButterflyEnvironmentUnittest:
    def __init__(self, width=1920, height=1080) -> None:
        self.width = width
        self.height = height
        self.stop_nodes = []
        self.butterflies = []

    def init(self, enigma):
        self.reset()
        self.init_stop_nodes()
        self.init_random_butterflies(stop_nodes=self.stop_nodes)

    def reset(self):
        self.stop_nodes = []
        self.butterflies = []

    def init_stop_nodes(self):
        circle_cont = 6
        base_stop_node_cnt = 12
        base_radius = 50
        position_center = Point2D(self.width / 2, self.height / 2)
        for i in range(circle_cont):
            stop_node_cnt = base_stop_node_cnt + i * 6
            for j in range(stop_node_cnt):
                position = position_center + Point2D(
                    math.cos(j * 2 * math.pi / stop_node_cnt),
                    math.sin(j * 2 * math.pi / stop_node_cnt),
                ) * base_radius * (i + 1)
                self.stop_nodes.append(position)

    def init_random_butterflies(self, stop_nodes: List[Point2D]):
        # put butterflies on stop nodes
        for stop_node in stop_nodes:
            butterfly = Butterfly(stop_node)
            butterfly.set_stop_nodes(stop_nodes)
            self.butterflies.append(butterfly)

    def draw(self) -> None:
        for stop_node in self.stop_nodes:
            pyxel.circb(stop_node.x, stop_node.y, 5, pyxel.COLOR_RED)
        for butterfly in self.butterflies:
            butterfly.draw()

    def update(self) -> None:
        for butterfly in self.butterflies:
            butterfly.update()
