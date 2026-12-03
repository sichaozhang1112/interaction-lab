# Turing patterns

Divide a ring into cells that start at almost the same shade of gray. In an isolated cell a small difference decays. When neighboring cells exchange two quantities, bands of certain widths can become clearer. **A locally stable equilibrium becomes unstable to some spatial disturbances through diffusion.** Alan Turing's 1952 ring model analyzed how this instability can produce stationary spatial peaks. [Turing, *The Chemical Basis of Morphogenesis*](https://web.mit.edu/~kardar/www/teaching/IITS/lectures/lec8/TuringPhilTransB1952.pdf)

## How diffusion can leave a pattern

Each position has two time-dependent quantities, $u$ and $v$. Each diffuses down its own gradients, while local reactions couple the two. When their diffusion rates differ, neighborhood feedback can amplify a band of wavelengths and establish a characteristic spacing between peaks. In two dimensions, competing waves in different directions can form stripes or hexagonally arranged spots. Noise textures or manual placement can yield similar appearances, so the finished image alone cannot identify its mechanism. [Study of stripes and hexagons in the Brusselator](https://journals.aps.org/pre/abstract/10.1103/PhysRevE.64.056213)

## A reproducible band experiment

Use the later **Brusselator** model. The parameters $a,b$ control local change, $D_u,D_v$ are diffusion coefficients, and $\nabla^2$ describes spatial variation around a position. [Model equations and stability study](https://www.sciencedirect.com/science/article/abs/pii/S0378475415001111)

$$
\begin{aligned}
\partial_t u &= a-(b+1)u+u^2v+D_u\nabla^2u,\\
\partial_t v &= bu-u^2v+D_v\nabla^2v.
\end{aligned}
$$

Use 96 periodic cells with $a=1$, $b=1.8$ and $D_u=1$. Initialize cell $i$ with $u_i=1+0.001\sin(2\pi i/12)$ and $v_i=1.8$. Set the spacing to one and compute the discrete Laplacian as left neighbor plus right neighbor minus twice the central value. Evaluate every cell from the same old state and advance them together by explicit Euler steps of 0.01.

Map $u$ to brightness and compare the same initial image in two runs. Both start with a peak-to-trough difference of 0.002. After 8,000 steps the difference is down to numerical roundoff for $D_v=1$ and about 1.98 for $D_v=20$. Use a shared fixed scale. Automatic per-frame contrast enhancement would re-amplify a decaying disturbance.

The experiment specifies a wavelength of 12 cells to test whether a disturbance at that scale grows. To observe the system selecting its own spacing, replace the sinusoid with independent small random perturbations in each cell. Keep the boundary and parameters fixed and compare distances between adjacent peaks across seeds.
