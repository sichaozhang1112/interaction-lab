import os
import sys
import types


# Ensure the `interaction` package dir is importable when tests run from repo root
ROOT = os.path.dirname(os.path.dirname(__file__))
INTERACTION_PATH = os.path.join(ROOT, "interaction")
if INTERACTION_PATH not in sys.path:
    sys.path.insert(0, INTERACTION_PATH)


# Provide a minimal pyxel stub so modules that import pyxel at import-time
# can be imported in a headless test environment.
pyxel = types.ModuleType("pyxel")

# colors (arbitrary ints are fine for tests)
pyxel.COLOR_RED = 8
pyxel.COLOR_GREEN = 11
pyxel.COLOR_BLACK = 0
pyxel.COLOR_LIGHT_BLUE = 12

# minimal globals
pyxel.width = 800
pyxel.height = 600
pyxel.frame_count = 0
pyxel.mouse_x = 0
pyxel.mouse_y = 0
pyxel.MOUSE_BUTTON_LEFT = 0

# minimal drawing functions (no-ops)
def _noop(*args, **kwargs):
    return None


pyxel.rect = _noop
pyxel.rectb = _noop
pyxel.line = _noop
pyxel.pset = _noop
pyxel.circb = _noop
pyxel.btnp = lambda *_: False


sys.modules["pyxel"] = pyxel
