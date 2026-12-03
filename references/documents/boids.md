# The Boids algorithm

A flock's turn could be animated by drawing a path for each bird or by specifying how each bird steers when it encounters neighbors. Craig Reynolds chose local steering for Boids in 1986 and published it at SIGGRAPH in 1987. Each simulated individual carries its own position and velocity. Its next move depends on nearby individuals. As neighborhoods change, a local turn propagates through the flock. [Reynolds's paper and animation](https://www.red3d.com/cwr/papers/1987/boids.html)

## How one individual chooses a direction

| Behavior | Information used | Steering effect |
| --- | --- | --- |
| Separation | Which neighbors are too close, and on which side | Turn away from crowding to restore short-range spacing |
| Alignment | Average heading of nearby individuals | Adjust velocity so neighbors gradually travel in a common direction |
| Cohesion | Average position of neighbors | Approach the local center to stay with the group |

Perception distance and field of view can define a neighborhood. Each bird may see a different center. Imagine a flock flying right with two birds almost touching on its left. They separate a little while continuing to follow the other birds to the right. A common heading leaves room for individual spacing. [The author's diagrams of the three behaviors](https://www.red3d.com/cwr/boids/)

## A two-dimensional implementation

Use the tip of a triangle to show heading. At each time step, freeze all positions and velocities before finding neighbors. Convert the three behaviors into steering accelerations, combine them with weights to obtain $\mathbf a$, and limit its magnitude. One possible velocity and position update is

$$
\mathbf v' = \operatorname{limitSpeed}(\mathbf v+\mathbf a\,\Delta t),
\qquad \mathbf p' = \mathbf p+\mathbf v'\,\Delta t.
$$

An individual without neighbors continues along its current heading. Write back the entire flock together so the first and last birds see neighbors from the same instant. For a wrapping canvas, use the shortest displacement across each boundary or a neighbor that just crossed the edge will appear a canvas-width away. Weighted summation is convenient for debugging. The original paper also discusses allocating steering capacity by priority when behaviors conflict. [Reynolds on combining behaviors and priorities, 1987](https://www.cs.toronto.edu/~dt/siggraph97-course/cwr87/)

## Comparing runs

Fix the seed and initial velocities. Save one run with all three rules, then set each weight to zero in turn. Without separation, examine nearest-neighbor distances. Without alignment, compare the angles between adjacent triangle tips. Without cohesion, watch whether small groups reunite after separating. The comparison reveals each rule's contribution more clearly than a single attractive flock image.

For butterflies, Boids can determine where the thorax moves. Wingbeats, perching and takeoff need their own motion rules. Using the simulation to explain a species would also require testing its perception and steering assumptions against measured trajectories.
