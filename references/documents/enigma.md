# Enigma and the changing alphabet

The historical Enigma was a family of electromechanical rotor cipher machines. Press the same key three times. Before each electrical contact the rightmost rotor advances one step, routing current through a new combination of wiring. The same input can light different lamps. Output depends both on **which key was pressed** and **how far the machine has advanced**. [Tony Sale's diagrams of the components](https://codesandciphers.org.uk/enigma/enigma2.htm)

## The outward and return paths of a keypress

On a three-rotor military model with a plugboard, the rotors step, then current passes through the plugboard, entry wheel and three rotors to the reflector. A different wire carries it back through the rotors in reverse order, then through the entry wheel and plugboard to a letter lamp. Sale illustrates a W keypress wired to X. Current returns from the rotor set at H, and another plug connects H to I, lighting I. [Circuit diagram and W-to-I example](https://codesandciphers.org.uk/enigma/enigma2.htm)

Reset the machine to its state **before** that keypress and pressing I will light W. Pressing I immediately afterward would advance the rotors again. To recover a whole message, sender and receiver needed the same rotor order, ring settings, plugs and starting positions, and had to begin input on the same step. [US Center for Cryptologic History, *Solving the Enigma*, 'About the Enigma'](https://media.defense.gov/2022/Sep/29/2003087366/-1/-1/0/SOLVING%20THE%20ENIGMA%20-%20HISTORY%20OF%20THE%20CRYPTANALYTIC%20BOMBE.PDF)

Several teams contributed to this history. Before the war, Marian Rejewski and colleagues at the Polish Cipher Bureau reconstructed the military wiring. Poland shared the results with Britain and France in 1939. Alan Turing, Gordon Welchman and others at Bletchley Park later developed methods of screening candidate settings with the Bombe. Operators used Enigma to send and receive messages. The opposing side used the Bombe to search settings. [US Center for Cryptologic History on the Polish work and subsequent developments](https://media.defense.gov/2022/Sep/29/2003087366/-1/-1/0/SOLVING%20THE%20ENIGMA%20-%20HISTORY%20OF%20THE%20CRYPTANALYTIC%20BOMBE.PDF)

## The encoder in Interaction Lab

The project's early Python prototype used the name `Enigma` for a **reversible lookup between characters and discrete energy values**. The default alphabet orders A–Z, 1–9, then 0, assigning integers 1–36. F has energy 6. Dividing by 6 gives quotient and remainder `[1, 0]`, and `1 × 6 + 0` recovers F. Supplying a seed shuffles the table once at initialization. Three consecutive Fs then return the same value in that instance. [Historical encoder source](https://github.com/sichaozhang1112/interaction-lab/blob/af51108a7d2b27a200936513f7073189c50570fe/archive/pyxel/src/artifacts/enigma.py)

The implementation can also be inspected locally with `git show af51108:archive/pyxel/src/artifacts/enigma.py`.

## A paper experiment

Give two people the same alphabet table. One draws the symbols for three Fs, and the other decodes them. In a second round, rotate the entire table one place after every symbol. A partner starting at the second symbol now needs the starting offset as well as the table. One added rule makes state visible.
