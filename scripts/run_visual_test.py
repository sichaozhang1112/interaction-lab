"""CLI for running individual Pyxel visual tests."""

from __future__ import annotations

import argparse
import importlib
import logging
import sys
from pathlib import Path
from types import ModuleType


def configure_logging() -> None:
    logging.basicConfig(
        level=logging.INFO, format="%(asctime)s %(levelname)s: %(message)s"
    )


def ensure_interaction_on_path() -> None:
    repo_root = Path(__file__).resolve().parents[1]
    interaction_path = repo_root / "interaction"
    if str(repo_root) not in sys.path:
        sys.path.insert(0, str(repo_root))
    if interaction_path.exists() and str(interaction_path) not in sys.path:
        sys.path.insert(0, str(interaction_path))


def resolve_class(dotted_path: str) -> type:
    module_path, dot, class_name = dotted_path.rpartition(".")
    if not dot:
        raise ValueError(
            "Provide the test class as a dotted path, e.g. module.ClassName"
        )
    module: ModuleType = importlib.import_module(module_path)
    if not hasattr(module, class_name):
        raise ImportError(f"module '{module_path}' does not export '{class_name}'")
    return getattr(module, class_name)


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
        default="interaction.ux.selector.SelectorUnittest",
        help="Dotted path to the visual unittest class",
    )
    parser.add_argument("--width", type=int, default=1920, help="Screen width")
    parser.add_argument("--height", type=int, default=1080, help="Screen height")
    parser.add_argument(
        "--seed", type=int, default=0, help="Optional deterministic seed"
    )
    args = parser.parse_args()

    ensure_interaction_on_path()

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
