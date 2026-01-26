**Agent Guide**
- Purpose: quick onboarding for agentic coding tools working on this repository.
- Location: repository root; this file is authoritative for build, run and style guidance.
- Scope: how to run the app and the interactive "unittests", recommended lint/format/test commands, and code style rules agents must follow.

- **Repository layout (important files)**
  - `interaction/main.py` — main application entry (Pyxel app)
  - `interaction/unittest.py` — interactive unittest runner; selects and runs small visual tests
  - `interaction/ux/` — UI widgets (`button.py`, `selector.py`)
  - `interaction/utils/` — geometry & maths utilities


**Build / Install / Run**
- Python version: use 3.10+ (code uses modern typing and syntax). Create a venv first:

  ```bash
  python3 -m venv .venv
  source .venv/bin/activate
  ```

- Install runtime dependency (Pyxel) and recommended dev tools:

  ```bash
  pip install pyxel          # required to run the visual app
  pip install black isort flake8 mypy pytest
  ```

- Run the main app (from repository root):

  ```bash
  cd interaction
  python3 main.py
  ```

- Run the interactive unittest runner (starts the in-repo visual tests):

  ```bash
  cd interaction
  python3 unittest.py
  ```

- Run a single visual "unit" (quick technique agents can use): the codebase does not use pytest or unittest.TestCase — visual tests are classes that expose `init`, `update`, and `draw`. You can run a single test in a quick one-liner (example runs `SelectorUnittest`):

  ```bash
  cd interaction
  python3 - <<'PY'
from ux.selector import SelectorUnittest
import pyxel
su = SelectorUnittest()
su.init(None)               # init expects an `enigma` object in general; None is tolerated for many visual tests
pyxel.run(su.update, su.draw)
PY
  ```

  - If a particular test requires the `Enigma`/`Translator` objects, construct them the same way the `unittest.py` runner does (see `interaction/unittest.py`).
  - If you will run single visual tests frequently, add a simple script `scripts/run_test.py` to parameterize which test to run.


**Lint / Format / Static Analysis**
- Formatting: use `black` with default settings. Run over the whole package:

  ```bash
  black interaction
  ```

- Import ordering: use `isort` (compatible with `black`).

  ```bash
  isort interaction
  ```

- Linting: run `flake8` for style errors. Configure `max-line-length` to 100 if you prefer wider lines.

  ```bash
  flake8 interaction --max-line-length=100
  ```

- Type checking: use `mypy` for gradual static typing checks. Project is lightly typed — enable strictness incrementally.

  ```bash
  mypy interaction --ignore-missing-imports
  ```

- Running tests: there are no pytest-style automated tests in the repo. Visual unit classes are launched directly (see "Run a single visual unit"). If you add pytest tests, run with:

  ```bash
  pytest -q
  ```


**Code Style & Conventions (for agents)**
- Formatting and tooling
  - Always run `black` and `isort` before committing changes.
  - Keep line length ~88–100 characters. Prefer readability over cramming.

- The Zen of Python
  - Follow the principles in "The Zen of Python" (import this) as a lightweight
    design and style guide for readable, explicit, and maintainable code. The
    aphorisms are included here for convenience:
    - Beautiful is better than ugly.
    - Explicit is better than implicit.
    - Simple is better than complex.
    - Complex is better than complicated.
    - Flat is better than nested.
    - Sparse is better than dense.
    - Readability counts.
    - Special cases aren't special enough to break the rules.
    - Although practicality beats purity.
    - Errors should never pass silently.
    - Unless explicitly silenced.
    - In the face of ambiguity, refuse the temptation to guess.
    - There should be one-- and preferably only one --obvious way to do it.
    - Although that way may not be obvious at first unless you're Dutch.
    - Now is better than never.
    - Although never is often better than right now.
    - If the implementation is hard to explain, it's a bad idea.
    - If the implementation is easy to explain, it may be a good idea.
    - Namespaces are one honking great idea -- let's do more of those.


- Imports
  - Use top-level absolute imports relative to the `interaction` package when writing inside the package (the repository places `interaction/` as the package root when running from that directory). Examples seen in codebase:
    - `from utils.geometry import Point2D` (current pattern used by files in `interaction/`)
  - Group imports in this order: standard library, third-party, local application. Leave one blank line between groups.
  - Avoid wildcard imports (`from module import *`).

- Types & function signatures
  - Use type hints for public functions and class attributes. The codebase already uses annotations; keep explicit return types (`-> None`, `-> float`, etc.).
  - Avoid overly loose `Any` unless unavoidable; prefer specific types (`Point2D`, `List[Word]`, etc.).

- Naming conventions
  - Use snake_case for functions, variables, and methods (consistent with Python conventions and existing code).
  - Use PascalCase for classes (e.g., `Selector`, `Button`, `Oval`).
  - Enum members should be ALL_CAPS (existing `ButtonMode.FRAME`/`INVISIBLE` follows this).

- Mutability and defaults
  - Do NOT use mutable objects as default parameter values. Example to fix in `interaction/ux/button.py`:

    ```py
    # avoid this
    def __init__(..., size=[30, 30]):
        ...

    # prefer this
    def __init__(..., size: Optional[List[int]] = None):
        if size is None:
            size = [30, 30]
    ```

- Small methods and single-responsibility
  - Keep `update` and `draw` small and focused — they map to Pyxel frame loop. Heavy logic should be factored into helpers.

- Error handling
  - Use explicit exceptions and fail fast for invalid internal state. Avoid broad bare `except:`; prefer `except Exception as e:` and re-raise where appropriate.
  - For agent-run scripts, surface actionable error messages (which test failed, what input was missing).
  - Use the `logging` module instead of `print` for non-trivial projects; current codebase uses `print` for informative runtime messages — preserve prints in quick patches but prefer `logging` in new code.

- Side effects and globals
  - UI code (Pyxel) has global-like side effects (calls `pyxel.init` and `pyxel.run`). When writing library code aim to keep pure logic separate from the visual loop so unit tests can run headless.

- Resource/cleanup
  - When adding resources (images, sounds), ensure they are loaded once during init and cleaned up if reloaded. Keep resource paths under `interaction/artifacts` or a new `assets/` folder.


**Testing guidance for agents**
- Because visual tests require a display and `pyxel.run`, prefer these approaches when adding automated tests:
  1. Extract pure logic (geometry/math/word transformations) into functions that have no pyxel dependency and write `pytest` unit tests against them.
 2. Keep visual tests manual (launch with `python3 interaction/unittest.py`) or in CI use headless strategies (Xvfb) if you must automate Pyxel UI tests.


**Repository-specific notes & gotchas**
- Many imports assume the working directory is `interaction/` (e.g., `from utils.geometry import GeometryUnitTest`). When running scripts from repo root, set `PYTHONPATH` or `cd interaction` first.
  - Example: `PYTHONPATH=./interaction python3 -c "from utils.geometry import Point2D; print(Point2D(1,2))"`

- The project currently uses `print(...)` for debug/log messages — do not remove prints without replacing with `logging` if the output is relied on by test runners or by humans.


**Cursor / Copilot rules**
- Cursor rules: none found in `.cursor/rules/` or `.cursorrules`.
- Copilot rules: none found in `.github/copilot-instructions.md`.


**Recommended next steps for maintainers (optional tasks for agents)**
1. Add an explicit `requirements.txt` and `dev-requirements.txt` listing `pyxel`, `black`, `isort`, `flake8`, `mypy`, and `pytest`.
2. Add a small script `scripts/run_visual_test.py` that accepts the test class name and runs it (wrap the `pyxel.run` invocation). This makes "run single test" robust.
3. Add `pre-commit` config to run `black`, `isort`, and `flake8` to keep CI stable.

If you want, I can add `scripts/run_visual_test.py` and a `requirements.txt` as a follow-up change.
