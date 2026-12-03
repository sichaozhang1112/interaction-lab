# Conway's Game of Life

Place five counters on graph paper and update them using only the number of adjacent counters. Four rounds later the same shape can reappear diagonally displaced. John Horton Conway designed this two-dimensional cellular automaton. Martin Gardner introduced it in his October 1970 *Scientific American* column. The initial configuration determines every later generation. [Gardner's original column](https://www.scientificamerican.com/article/mathematical-games-1970-10/)

## Updating one cell

The board can extend infinitely in all directions. Each cell is alive or dead. Count the eight cells above, below, beside and diagonally adjacent to it, excluding the cell itself. The rule is **B3/S23**, where B means birth and S means survival. [Full article and rules](https://www.ibiblio.org/lifepatterns/october1970.html)

| Current state | Live neighbors | Next state |
| --- | --- | --- |
| Dead | Exactly 3 | Alive |
| Alive | 2 or 3 | Alive |
| All other cases | | Dead |

All cells update simultaneously. By hand, draw the next generation on a second sheet before setting the first aside. If neighbors read a newly updated value immediately, the scanning direction changes the outcome.

## Five counters gliding down and right

The diagrams show five generations of a glider in the same 5 × 5 window. All cells outside it start dead. `#` marks a live cell and `.` a dead one. Read down one diagram to see the shape and across the sequence to follow one location over time.

```text
t=0    t=1    t=2    t=3    t=4
.#...  .....  .....  .....  .....
..#..  #.#..  ..#..  .#...  ..#..
###..  .##..  #.#..  ..##.  ...#.
.....  .#...  .##..  .##..  .###.
.....  .....  .....  .....  .....
```

Number rows and columns from one at the upper left. At first, row 2 column 1 touches one live cell diagonally above and two below, so it is born. Row 1 column 2 starts alive with only one live neighbor, so it dies. Three more updates give the initial shape shifted one cell right and one down at generation four. The board's locations stay fixed while the five-cell pattern travels. This distinction is one way to observe emergence. [Emergence](emergence.md)

## Comparing three trajectories

On equivalent boards place a filled 2 × 2 block, three adjacent live cells in a row, and the glider. The block persists, the row alternates between horizontal and vertical, and the glider translates every four generations. Leave a faint trace of previously lit cells to distinguish stillness, oscillation and motion. Count neighbors only in the current generation. [Gardner on still lifes, oscillators and gliders](https://www.ibiblio.org/lifepatterns/october1970.html)

Boundaries are experimental conditions on a finite screen. A permanently dead exterior truncates a glider at the edge. Wrapping both pairs of edges brings it back on the opposite side. Life and death here denote the two cell states. Studying real populations also requires accounts of resources, growth and competition.
