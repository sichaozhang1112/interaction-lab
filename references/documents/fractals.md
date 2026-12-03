# Fractals

Magnify a contour threefold and what looked like a single corner may reveal smaller protrusions. Fractal geometry studies the relation between detail and viewing scale. A mathematical construction can reproduce a shape exactly at different scales. For natural contours such as coastlines, researchers usually look for statistical regularities over a range of scales, such as how measured length increases as the measuring step gets shorter. [Benoit Mandelbrot's 1967 paper on the British coastline](https://users.math.yale.edu/mandelbrot/web_pdfs/howLongIsTheCoastOfBritain.pdf)

## Deriving a dimension from a segment

Start with a segment of length one. Divide it into thirds. Build an equilateral triangle on the middle third and erase its base, leaving the two sloping sides. The pen now traverses four pieces, each of length $1/3$. Apply the same replacement to every piece, always constructing the peak on the same side relative to the direction of travel. The limit of infinite repetition is the Koch curve. [University of Florida construction diagram](https://web.mae.ufl.edu/uhk/KOCH.pdf)

At iteration $n$ there are $4^n$ segments of length $3^{-n}$, for a total length of $(4/3)^n$. The contour stays inside a bounded region while the distance along it grows. The limiting curve consists of four exact copies, each scaled to $1/3$ and touching its neighbors at endpoints. Its similarity dimension $D$ therefore satisfies

$$
4(1/3)^D=1,\qquad D=\frac{\log 4}{\log 3}\approx 1.262.
$$

The number describes how detail grows with resolution. At threefold magnification a straight line needs three pieces to cover the same interval. The Koch construction needs four scaled copies.

## Reading a natural image

In 1967 Mandelbrot analyzed Lewis Fry Richardson's measurements from maps. Shorter steps can enter bays that a longer ruler spans. He described the growth within a range of scales as statistical self-similarity. Map precision and observation scale limit the conclusion. [*How Long Is the Coast of Britain?*](https://users.math.yale.edu/mandelbrot/web_pdfs/howLongIsTheCoastOfBritain.pdf)

Draw a smooth arc and a five-iteration Koch polyline in equally sized images. Overlay grids with successively halved cells and count the cells touching each contour. Compare $\log(1/\varepsilon)$ and $\log N(\varepsilon)$, where $\varepsilon$ is cell width and $N$ is the count. The slopes differ over the scales where the polyline displays several levels of detail. Below its smallest segment even the five-iteration example resolves into straight lines. For photographs of branches, veins or coasts, report the fitted scale interval and the image resolution.
