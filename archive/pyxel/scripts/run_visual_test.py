"""CLI for running individual Pyxel visual tests."""

from __future__ import annotations

import argparse
import importlib
import logging
import sys
from pathlib import Path
from types import ModuleType


ALLOWED_MODULE_PREFIXES = ("ux.", "artifacts.", "nature.")
MIN_SCREEN_SIZE = 64
MAX_SCREEN_SIZE = 4096


def configure_logging() -> None:
    logging.basicConfig(
        level=logging.INFO, format="%(asctime)s %(levelname)s: %(message)s"
    )


def ensure_src_on_path() -> None:
    src_path = Path(__file__).resolve().parents[1] / "src"
    if src_path.exists() and str(src_path) not in sys.path:
        sys.path.insert(0, str(src_path))


def resolve_class(dotted_path: str) -> type:
    module_path, dot, class_name = dotted_path.rpartition(".")
    if not dot:
        raise ValueError(
            "Provide the test class as a dotted path, e.g. module.ClassName"
        )
    if not module_path.startswith(ALLOWED_MODULE_PREFIXES):
        raise ValueError(
            "test class module must start with ux., artifacts., or nature."
        )

    module: ModuleType = importlib.import_module(module_path)
    module_file = getattr(module, "__file__", None)
    if module_file is None:
        raise ImportError(f"module '{module_path}' has no file path")

    src_root = (Path(__file__).resolve().parents[1] / "src").resolve()
    module_file_path = Path(module_file).resolve()
    if src_root not in module_file_path.parents and module_file_path != src_root:
        raise ImportError(f"module '{module_path}' is outside src/")

    if not hasattr(module, class_name):
        raise ImportError(f"module '{module_path}' does not export '{class_name}'")
    return getattr(module, class_name)


def validate_screen_size(width: int, height: int) -> None:
    if not (MIN_SCREEN_SIZE <= width <= MAX_SCREEN_SIZE):
        raise ValueError(
            f"width must be between {MIN_SCREEN_SIZE} and {MAX_SCREEN_SIZE}"
        )
    if not (MIN_SCREEN_SIZE <= height <= MAX_SCREEN_SIZE):
        raise ValueError(
            f"height must be between {MIN_SCREEN_SIZE} and {MAX_SCREEN_SIZE}"
        )


def instantiate_test_class(cls: type, width: int, height: int) -> object:
    try:
        return cls(width=width, height=height)
    except TypeError:
        try:
            return cls()
        except TypeError as exc:
            raise RuntimeError("Cannot instantiate the provided test class") from exc


def main() -> None:
    configure_logging()
    parser = argparse.ArgumentParser(description="Run a Pyxel visual unittest")
    parser.add_argument(
        "--class",
        dest="test_class",
        default="ux.selector.SelectorUnittest",
        help="Dotted path to the visual unittest class",
    )
    parser.add_argument("--width", type=int, default=1920, help="Screen width")
    parser.add_argument("--height", type=int, default=1080, help="Screen height")
    parser.add_argument(
        "--seed", type=int, default=0, help="Optional deterministic seed"
    )
    args = parser.parse_args()

    try:
        validate_screen_size(args.width, args.height)
    except ValueError as exc:
        raise SystemExit(f"invalid screen size: {exc}") from exc

    ensure_src_on_path()

    try:
        import pyxel
    except ImportError:
        raise SystemExit("pyxel is required (pip install pyxel) to run visual tests")

    from ux.cursor import Cursor

    from artifacts.enigma import Enigma

    try:
        test_cls = resolve_class(args.test_class)
    except (ImportError, ValueError) as exc:
        raise SystemExit(f"failed to resolve test class: {exc}") from exc

    enigma = Enigma(seed=args.seed)
    test_instance = instantiate_test_class(test_cls, args.width, args.height)
    if hasattr(test_instance, "init"):
        init_fn = getattr(test_instance, "init")
        if callable(init_fn):
            init_fn(enigma)

    update_fn = getattr(test_instance, "update", None)
    draw_fn = getattr(test_instance, "draw", None)
    if not callable(update_fn) or not callable(draw_fn):
        raise SystemExit(
            "Test instance must expose callable update() and draw() methods"
        )

    logging.info("Launching %s (%sx%s)", args.test_class, args.width, args.height)
    pyxel.init(args.width, args.height, title=args.test_class)
    pyxel.mouse(False)

    cursor = Cursor()

    def wrapped_draw() -> None:
        pyxel.cls(0)
        draw_fn()
        cursor.draw(pyxel.mouse_x, pyxel.mouse_y)

    pyxel.run(update_fn, wrapped_draw)


if __name__ == "__main__":
    main()
