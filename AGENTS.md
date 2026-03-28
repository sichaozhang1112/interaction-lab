1: **Agent Guide**
2: - Purpose: onboard agentic tools (and humans) quickly by documenting repo-specific workflows, testing rituals, and style guardrails.
3: - Location: repository root; this is the authoritative reference for build/lint/test commands plus coding conventions.
4: - Scope: cover Python setup, running the Pyxel innovation app, visual/unittest runners, lint/format tooling, and stylistic expectations for every code change.

5: **Repository layout (key paths for agents)**
6: - `interaction/main.py` — Pyxel application entry point that wires `pyxel.init`/`pyxel.run` and exposes the visual experience.
7: - `interaction/unittest.py` — driver that builds `Enigma`, `Translator`, and every `*Unittest` visual scene; follow its setup when you need to mimic test plumbing.
8: - `interaction/ux/` — Pyxel UI widgets (`button.py`, `selector.py`, etc.) that should be kept focused, tiny, and testable.
9: - `interaction/utils/` — pure geometry, maths, and helper utilities (ideal place to add pytest-friendly logic).
10: - `interaction/artifacts/` — domain-specific models (Enigma components, translator, descriptors); treat them as data + logic bundles.
11: - `tests/` — existing `pytest` modules (`test_utils_geometry.py`, `test_utils_maths.py`, `test_enigma.py`, `test_artifacts_descriptor.py`); expand when logic can be unit tested without Pyxel.

12: **Python setup**
13: - Python 3.10+ required (code uses modern typing, `match`, and __future__-style features); prefer the official interpreter in dev environments.
14: - Typical setup sequence (from repo root):

15:   ```bash
   python3 -m venv .venv
   source .venv/bin/activate
   pip install -r requirements.txt  # if requirements exist
   ```

16: - If `requirements.txt`/`dev-requirements.txt` are missing, install dependencies manually:

17:   ```bash
   pip install pyxel
   pip install black isort flake8 mypy pytest
   ```

18: - Keep virtualenvs isolated per branch to avoid dependency drift.

19: **Build / Run / Visual tests**
20: - Run the main Pyxel application:

21:   ```bash
   cd interaction
   python3 main.py
   ```

22: - Launch the bundled visual unit test runner (spins up many `*Unittest` scenes):

23:   ```bash
   cd interaction
   python3 unittest.py
   ```

24: - Execute a single visual test without the runner (example uses `SelectorUnittest`):

25:   ```bash
   cd interaction
   python3 - <<'PY'
from ux.selector import SelectorUnittest
import pyxel

su.init(None)  # None is tolerated for many visual tests
pyxel.run(su.update, su.draw)
PY
   ```

26: - If a test requires `Enigma`, `Translator`, or other artifacts, replicate the initialization performed in `interaction/unittest.py` (it builds shared objects once and passes them in). Use the same method calls so the runtime environment matches production.
27: - Consider adding `scripts/run_visual_test.py` that accepts a test class name and wraps `pyxel.run` (mirrors the `python3 - <<'PY'` snippet) to standardize single-test execution.

28: **Tests (pytest)**
29: - Existing pytest modules live under `tests/`; run them with:

30:   ```bash
   pytest -q
   ```

31: - Tests currently cover the `utils` helpers and core artifacts (e.g., Enigma wiring); add tests for pure logic as you refactor, keeping Pyxel UI code out of pytest-friendly modules.

32: - When adding visual tests, keep the heavy logic in helper functions under `interaction/utils/` so the visual scene only glues already-tested pieces.

33: **Lint / Format / Static analysis**
34: - Formatting: use `black` with default configuration over the `interaction` package.

35:   ```bash
   black interaction
   ```

36: - Imports: run `isort` (default profile) after formatting to keep groups tidy.

37:   ```bash
   isort interaction
   ```

38: - Linting: run `flake8` and optionally set `--max-line-length=100` if necessitated by readability needs.

39:   ```bash
   flake8 interaction --max-line-length=100
   ```

40: - Type checking: `mypy` ensures annotations align; keep `--ignore-missing-imports` unless you add new typed modules.

41:   ```bash
   mypy interaction --ignore-missing-imports
   ```

42: - Always run lint/format checks (either locally or via automation) before finalizing a change; these tools enforce consistent structure across classes, helpers, and tests.

43: **Code style & conventions**
44: - Formatting & readability
45:   - Run `black` + `isort` before pushing and keep line length near 88–100 characters for readability.
46:   - Break up long expressions across multiple lines with one argument per line when overloaded function calls (Pyxel drawing) occur; follow `black` formatting once complete.

47: - Imports and modules
48:   - Within `interaction/`, prefer top-level absolute imports (e.g., `from utils.geometry import Point2D`). Keep imports relative to the package root that is in `PYTHONPATH` at runtime.
49:   - Group imports: standard library first, third-party second, local modules last; leave one blank line between each group.
50:   - Avoid wildcard imports (no `from module import *`), and keep unused imports out of files to keep `flake8` happy.

51: - Typing & signatures
52:   - Annotate public functions, methods, and class attributes; include explicit return types (`-> None`, `-> float`, etc.).
53:   - Avoid overly broad `Any` unless there's no practical alternative; prefer `Point2D`, `List[Word]`, `Sequence[str]`, etc.
54:   - Never use mutable defaults (`size: Optional[List[int]] = None` + internal fallback) — the repo models this pattern in `interaction/ux/button.py`.

55: - Naming conventions
56:   - `snake_case` for functions/methods and `snake_case` variable names (matching Python style).
57:   - `PascalCase` for classes, dataclasses, and enums (e.g., `Selector`, `ButtonMode`).
58:   - Enum members stay `UPPER_SNAKE_CASE` (current values like `ButtonMode.FRAME`). Keep names descriptive; prefer clarity over abbreviation.
59:   - Module names are short and descriptive (`maths.py`, `geometry.py`, `selector.py`).

60: - Error handling & logging
61:   - Fail fast on invalid state: raise `ValueError`, `RuntimeError`, or specialized custom exceptions with clear messages.
62:   - Avoid bare `except:`; catch specific exception types and re-raise if you cannot handle them. Keep the traceback informative for agents.
63:   - Use `logging` (with `logging.getLogger(__name__)`) for anything important beyond quick debugging prints. The repo still uses `print` in places; leave them when they communicate a human-facing fact, but prefer logging for new instrumentation.

64: - Pure logic vs Pyxel
65:   - Keep geometry/math helpers free of Pyxel dependencies so they can be tested headlessly (`tests/` already targets these modules).
66:   - UI components can reference Pyxel constants (colors, `pyxel.mouse_*`), but ensure their `update`/`draw` remain thin wrappers around data transformations.
67:   - Avoid module-level side effects that call Pyxel (initialize inside functions/classes) so importing `interaction.utils` does not trigger graphics code.

68: - Resource management
69:   - Load assets (images/sounds) once per relevant module or scene; store them under `interaction/artifacts` or a dedicated `assets/` folder.
70:   - When reloading resources, clean up previous state (if Pyxel supports removal) or reuse caches with clear semantics.

71: - Methods & responsibilities
72:   - Keep `update` and `draw` methods short and resumable; heavy state manipulation belongs in helpers or in non-Pyxel modules.
73:   - Use helper methods for geometry, layout, and selection logic instead of cramming everything into `update` loops.
74:   - Avoid repeated calls to `self.blocks.index(block)` inside loops; store indexes in variables to reduce runtime overhead (noted pattern in `Selector.update_blocks`).

75: - Testing-friendly code
76:   - Pull pure math and transformation logic into `interaction/utils` so that pyro UI code (which requires Pyxel) remains thin.
77:   - Write pytest fixtures for repeatable data (e.g., `tests/conftest.py` is available if you need shared fixtures).
78:   - Unit tests should only rely on `tests/` path and not import Pyxel; when Pyxel is needed, guard entry points carefully or mock Pyxel APIs.

79: **Cursor / Copilot rules**
80: - Cursor rules: none found in `.cursor/rules/` or `.cursorrules` at the time of writing.
81: - Copilot rules: none found in `.github/copilot-instructions.md` at the time of writing.

82: **Maintenance notes for agents**
83: - Watch for dependencies on the repo root being `interaction/`; many imports assume ` interaction/` is in `PYTHONPATH`. When running scripts from the repo root, use:

84:   ```bash
   PYTHONPATH=./interaction python3 -c "from utils.geometry import Point2D; print(Point2D(1, 2))"
   ```

85: - The repo currently uses `print(...)` for runtime feedback; keep those prints if they are needed by humans or tests, but prefer `logging` when adding instrumentation or cleanup steps.

86: - Tests in `tests/` already cover the majority of pure logic; add new pytest modules when you refactor, and keep them fast by avoiding Pyxel dependencies.

87: **Recommended next steps for maintainers (optional)**
88: 1. Add explicit `requirements.txt` and `dev-requirements.txt` capturing `pyxel`, `black`, `isort`, `flake8`, `mypy`, `pytest`, and any future utilities.
89: 2. Add `scripts/run_visual_test.py` (or similar) that accepts a visual test class name and wraps `pyxel.run` so agents can quickly validate selectors, buttons, etc.
90: 3. Adopt a `pre-commit` configuration that runs `black`, `isort`, and `flake8` to keep CI consistent and avoid style drift.

91: - If follow-up help is needed, let me know and I can add the recommended scripts or requirement files.
