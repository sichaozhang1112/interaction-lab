# Lissajous curves

Let one tuning fork control a spot of light horizontally and a second control it vertically. Two simple oscillations can draw circles, ellipses, figure eights and interlocking loops. Jules Lissajous studied these paths in the nineteenth century using perpendicular vibrations and reflected light. Two signals connected to the X and Y inputs of an oscilloscope make a spot display their simultaneous values. [BCIT oscilloscope demonstration and photographs](https://commons.bcit.ca/physics-resources/physics-demonstration-manual/electromagnetism/dem11-lissajous-figures/)

## How two signals determine a line

At time $t$ in seconds the horizontal and vertical displacements are

$$
x(t)=A\sin(2\pi f_x t+\delta),\qquad
y(t)=B\sin(2\pi f_y t).
$$

The amplitudes $A$ and $B$ set width and height. The frequencies $f_x$ and $f_y$ count oscillations per second, and $\delta$ is the initial horizontal phase in radians. At equal frequencies it is also the constant phase difference. The examples use $A=B=1$ and equal scales on both axes.

| Horizontal and vertical frequency | $\delta$ | Complete trajectory |
| --- | --- | --- |
| 1 Hz, 1 Hz | $0$ | A diagonal segment traversed back and forth |
| 1 Hz, 1 Hz | $\pi/4$ | A tilted ellipse |
| 1 Hz, 1 Hz | $\pi/2$ | A circle, since $x^2+y^2=1$ |
| 1 Hz, 2 Hz | $0$ | A horizontal figure eight crossing the center in two directions |

## How long does a curve take to draw?

When the ratio of the two positive frequencies is a reduced rational number $p/q$, a common period is $T=p/f_x=q/f_y$. At 2 Hz horizontally and 3 Hz vertically both phases return to their starts after one second. With the vertical frequency at 3.01 Hz, successive one-second traces shift a little and the complete pattern repeats after 100 seconds. An ideal continuous trajectory at an irrational ratio has no finite common period.

In an interactive sketch, fade old traces after one second and alternate between 3 and 3.01 Hz. Individual frames look similar, but a few seconds reveal stability or drift. All the tabulated shapes and periods can be checked by substitution in the equations.
