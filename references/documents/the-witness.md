# Discovering a rule in The Witness

*The Witness* is a first-person exploration and puzzle game by Jonathan Blow and Thekla, released in 2016. On an island, players encounter panels marked with line networks. The basic gesture is easy to learn. Start at a circle and trace the grid to an exit. The difficulty is discerning which paths are valid and which change on the next panel invalidates a previous solution. [Release page](https://store.steampowered.com/app/210970/The_Witness/) · [Blow on the early blue mazes](https://www.the-witness.net/news/2010/10/about-the-blue-mazes/)

## Testing what you have understood

Reaching an exit once may just mean that one path happened to work. Move the exit to the opposite side while keeping the symbols and repeating the gesture may fail. Predict whether a path will be accepted before tracing it. A failed prediction points to a difference between the panels worth revisiting. Blow explains that the game checks drawn paths against rules, allowing different valid paths where a panel admits several solutions. [Developer's answer on solution checking](https://www.the-witness.net/news/2016/01/the-witness-is-now-up-on-psn-in-the-americas-and-europe/)

This also explains the importance of the setting. The team developed panel materials, supports and locations together and consulted architects about how to build them on the island. Players need to read the grid and also have reason to step back and examine the space containing it. [Team notes on panel design](https://the-witness.net/news/2012/04/panel-art-update/)

## Teaching an oscilloscope in the same sequence

The project's reading notes describe a progression from observation and reflection to understanding and application. Three short interactions can use the player's prediction as a test. [Project reading notes on The Witness](https://app.notion.com/p/38c4db87e0b24407876d8d19d625a78d)

1. **Observe.** Set equal horizontal and vertical amplitudes and frequencies. Let the player turn the only available phase knob and watch a diagonal line open into an ellipse and then a circle.
2. **Predict.** Reset the knob and ask which phase difference will restore the circle before the player acts. A confident prediction gives stronger evidence of understanding than landing on the value by chance.
3. **Change a condition.** Double the horizontal amplitude and keep phase adjustable. Phase can change the shape but cannot remove the difference in axis scale, so a circle is out of reach. Introduce the second knob when the player identifies amplitude as the missing adjustment.

These oscilloscope exercises were devised for Interaction Lab using the game's method of changing conditions gradually. All three paths can be checked using the same parametric equations. [Lissajous formulas and parameter table](lissajous-curves.md)
