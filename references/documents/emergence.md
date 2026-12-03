# Emergence

Twenty-two cars travel forward around a ring while a traffic jam travels backward. The heading of a car belongs to an individual. The direction of the jam belongs to a dense region formed by many vehicles. To describe **emergence**, identify both scales and explain how interactions at the first produce a recognizable property at the second. In *More Is Different* (1972), physicist P. W. Anderson discussed why each level of organization may require its own descriptive concepts. [Anderson's paper](https://doi.org/10.1126/science.177.4047.393)

## A jam moving backward

In Sugiyama and colleagues' 2008 experiment, 22 cars entered a ring road 230 m in circumference, with approximately equal initial spacing and a target speed of about 30 km/h. At that density, small changes in spacing grew until some cars briefly stopped. The dense region moved against the traffic at roughly 20 km/h. Cars accelerated out at the front while others slowed and joined at the back, continually changing the membership of the jam. Figure 4 plots both individual positions and the propagation of congestion. [Original experiment and figure 4](https://ir.library.osaka-u.ac.jp/repo/ouka/all/93262/NewJPhys_10_033001.pdf)

Spacing and speed are local quantities. One driver adjusting speed to the vehicle ahead supplies the interaction. Position and propagation speed describe the dense region collectively. With a different density a disturbance may decay or amplify. The experiment shows that congestion can form without a fixed bottleneck. Explaining a jam on a particular road still requires local trajectories and road conditions. [Follow-up ring-road experiments at different densities](https://doi.org/10.1088/1367-2630/15/10/103034)

## Identifying the two scales on screen

Open *Traffic Basic* in NetLogo. Follow the red car and record where it slows down. Then ignore individual vehicles and track the tail of the slow-moving queue. The first observation point travels with a car. The second may pass from a car to the one behind. Keep acceleration and deceleration fixed, rerun with sparse and dense traffic, and count how many cars a single slowdown reaches. [NetLogo model and instructions](https://ccl.northwestern.edu/netlogo/models/TrafficBasic)

In a visual work, mark individuals with points and overlay a continuous band for local density. Play the layers separately to follow the same point and the same density peak. A common flock heading arises from steering between neighbors, and a characteristic pattern spacing from reaction and diffusion of two fields. Both can be examined at two scales. [Boids and common headings](boids.md) · [Turing patterns and characteristic spacing](turing-patterns.md)
