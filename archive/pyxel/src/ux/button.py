import pyxel
from enum import Enum
from typing import List, Optional

from utils.geometry import Point2D
from artifacts.translator import Word


class ButtonMode(Enum):
    INVISIBLE = 0
    FRAME = 1


class Button:
    def __init__(
        self,
        position: Point2D,
        size: Optional[List[int]] = None,
        mode: ButtonMode = ButtonMode.FRAME,
        is_visible: bool = True,
    ):
        self.position = position
        # avoid mutable default arguments
        if size is None:
            size = [30, 30]
        # ensure size components are integers for pyxel drawing APIs
        try:
            self.size = [int(size[0]), int(size[1])]
        except (TypeError, ValueError, IndexError):
            # fallback to defaults if invalid
            self.size = [30, 30]
        self.word = None
        self.mode = mode
        self.is_active = False
        self.is_visible = is_visible
        self.is_touched = False
        self.is_selected = False
        self.color = pyxel.COLOR_GREEN
        self.background_color = pyxel.COLOR_BLACK

    def set_word(self, word: Word):
        self.word = word
        if self.word is None:
            return
        center_position = Point2D(
            self.position.x + self.size[1] / 2, self.position.y + self.size[0] / 2
        )
        self.word.set_center_position(center_position)
        # set_size expects a numeric value; ensure it's an int when necessary
        self.word.set_size(int(self.size[0] * 0.4))

    def set_active(self, is_active):
        self.is_active = is_active

    def set_visible(self, is_visible):
        self.is_visible = is_visible

    def set_selected(self, is_selected):
        self.is_selected = is_selected

    def update(self):
        if not self.is_visible:
            return

        self.is_touched = (
            self.position.x <= pyxel.mouse_x <= self.position.x + self.size[1]
            and self.position.y <= pyxel.mouse_y <= self.position.y + self.size[0]
        )

        if self.is_touched and pyxel.btnp(pyxel.MOUSE_BUTTON_LEFT):
            self.set_active(True)

    def draw(self):
        if not self.is_visible:
            return

        if self.mode == ButtonMode.FRAME:
            pyxel.rect(
                self.position.x,
                self.position.y,
                self.size[1],
                self.size[0],
                self.background_color if not self.is_touched else self.color,
            )
            pyxel.rectb(
                self.position.x, self.position.y, self.size[1], self.size[0], self.color
            )
        elif self.mode == ButtonMode.INVISIBLE:
            pyxel.rect(
                self.position.x + 1,
                self.position.y,
                self.size[1] - 2,
                self.size[0] - 2,
                self.background_color,
            )
            if self.is_selected or self.is_touched:
                pyxel.rectb(
                    self.position.x,
                    self.position.y,
                    self.size[1],
                    self.size[0],
                    self.color,
                )

        if self.word is not None:
            self.word.draw()
