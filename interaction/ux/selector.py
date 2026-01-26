import pyxel
from typing import List, Optional
from utils.geometry import Point2D
from artifacts.translator import Word, Translator
from artifacts.enigma import Enigma
from ux.button import Button, ButtonMode


class Selector:
    def __init__(
        self, x: float, y: float, width: float, height: float, selections: Optional[List[Word]] = None, color: int = pyxel.COLOR_GREEN
    ):
        self.position = Point2D(x, y)
        self.width = float(width)
        self.height = float(height)
        self.color = color
        self.default_button_size = 30

        self.collapse_button = Button(
            Point2D(self.position.x, self.position.y),
            size=[self.default_button_size, int(self.default_button_size)],
            mode=ButtonMode.FRAME,
            is_visible=True,
        )
        self.is_collapsed = True
        # [scroll_up_button, scroll_down_button]
        self.scroll_buttons = [
            Button(
                Point2D(self.position.x + self.default_button_size, self.position.y),
                size=[
                    self.default_button_size,
                    int((width - self.default_button_size) * 0.5),
                ],
                mode=ButtonMode.FRAME,
                is_visible=False,
            ),
            Button(
                Point2D(
                    self.position.x
                    + self.default_button_size
                    + (width - self.default_button_size) * 0.5,
                    self.position.y,
                ),
                size=[self.default_button_size, int((width - self.default_button_size) * 0.5)],
                mode=ButtonMode.FRAME,
                is_visible=False,
            ),
        ]

        # avoid mutable default
        self.selections = selections if selections is not None else []
        self.show_selection_start = 0
        self.selected_index = 0

        self.blocks = []
        self.block_num = int(
            (self.height - self.default_button_size) // self.default_button_size
        )
        for i in range(self.block_num):
            self.blocks.append(
                Button(
                    Point2D(
                        self.position.x,
                        self.position.y
                        + self.default_button_size
                        + i * self.default_button_size,
                    ),
                    size=[self.default_button_size, int(width)],
                    mode=ButtonMode.INVISIBLE,
                    is_visible=False,
                )
            )

    def get_selected_word(self):
        return self.selections[self.selected_index]

    def draw_background(self):
        pyxel.rect(
            self.position.x, self.position.y, self.width, self.height, pyxel.COLOR_BLACK
        )
        pyxel.rectb(
            self.position.x, self.position.y, self.width, self.height, self.color
        )

    def draw(self):
        if not self.is_collapsed:
            self.draw_background()

        self.collapse_button.draw()
        for button in self.scroll_buttons:
            button.draw()
        for block in self.blocks:
            block.draw()

    def update_collapse_button(self):
        self.collapse_button.update()

        if self.collapse_button.is_active:
            self.collapse_button.set_active(False)
            self.is_collapsed = not self.is_collapsed

    def update_scroll_button(self):
        if self.is_collapsed:
            for button in self.scroll_buttons:
                button.set_visible(False)
            return

        for button in self.scroll_buttons:
            button.set_visible(True)
            button.update()
            if button.is_active:
                button.set_active(False)
                if button == self.scroll_buttons[1]:
                    if self.show_selection_start + self.block_num >= len(
                        self.selections
                    ):
                        self.show_selection_start = 0
                    else:
                        self.show_selection_start += self.block_num
                else:
                    if self.show_selection_start - self.block_num < 0:
                        self.show_selection_start = (
                            len(self.selections) // self.block_num
                        ) * self.block_num
                    else:
                        self.show_selection_start -= self.block_num

    def update_blocks(self):
        if self.is_collapsed:
            for block in self.blocks:
                block.set_visible(False)
            return

        for block in self.blocks:
            block.set_word(None)
            block.set_visible(True)
            block.update()
            if self.blocks.index(block) + self.show_selection_start >= len(
                self.selections
            ):
                continue

            if block.is_active:
                block.set_active(False)
                self.selected_index = (
                    self.blocks.index(block) + self.show_selection_start
                )

        for block in self.blocks:
            block.set_selected(False)

        if (
            self.show_selection_start
            <= self.selected_index
            < self.show_selection_start + self.block_num
        ):
            self.blocks[self.selected_index - self.show_selection_start].set_selected(
                True
            )

        for i in range(
            self.show_selection_start, self.show_selection_start + self.block_num
        ):
            if i >= len(self.selections):
                break
            self.blocks[i - self.show_selection_start].set_word(self.selections[i])

    def update(self):
        self.update_collapse_button()
        self.update_scroll_button()
        self.update_blocks()


class SelectorUnittest:
    def __init__(self, width=1920, height=1080) -> None:
        self.width = width
        self.height = height
        self.selector = None

    def init(self, enigma):
        self.reset()
        translator = Translator(enigma)
        words = []
        for i in range(0, 6):
            words += ["hello", "butterfly", "this", "is", "selector", "unittest"]

        self.selector = Selector(
            self.height / 4,
            self.height / 8,
            self.width / 4,
            self.height / 2,
            translator.translate_text_list(words),
        )

    def reset(self):
        self.selector = None

    def update(self):
        self.selector.update()

    def draw(self):
        self.selector.draw()
