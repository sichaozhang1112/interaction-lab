# Enigma：按一次键，换一张字母表

历史上的 Enigma 是一系列机电转子密码机。理解它可以从一个动作入手：连续按三次相同的键。每按一次，最右侧的转子都先转动一格，电流随即通过新的接线组合。同一个输入因此可能点亮不同的字母灯。机器的输出同时取决于**按了哪个键**和**机器已经走到了哪一步**。[Tony Sale 的 Enigma 部件图解](https://codesandciphers.org.uk/enigma/enigma2.htm)

## 一次按键的去程与回程

以带插线板的三转子军用机型为例，按键使转子步进后，电流依次穿过插线板、入口盘和三个转子，到达反射器。反射器把电流送入另一条线路，电流反向穿回三个转子，再经入口盘和插线板，点亮灯板上的一个字母。Sale 的图示给了一个具体例子：按下 W，插线将 W 接到 X；电流从转子组返回时到达 H，另一根插线将 H 接到 I，最后亮起 I 灯。[电路图与 W → I 示例](https://codesandciphers.org.uk/enigma/enigma2.htm)

如果把机器复位到这次按键**之前**的状态，改按 I，便会亮起 W。这里的复位至关重要：紧接着按 I 会让转子再走一步。接收方之所以能用同型号机器还原整段消息，是因为双方设定了相同的转子顺序、环位、插线和起始位置，并且从同一步开始输入。[美国密码史中心《Solving the Enigma》，“About the Enigma”](https://media.defense.gov/2022/Sep/29/2003087366/-1/-1/0/SOLVING%20THE%20ENIGMA%20-%20HISTORY%20OF%20THE%20CRYPTANALYTIC%20BOMBE.PDF)

这段历史也涉及多支团队。战前，波兰密码局的 Marian Rejewski 等人重建了军用机的接线规律。1939 年，波方向英法分享研究成果。随后，布莱切利园的 Alan Turing、Gordon Welchman 等人发展了用 Bombe 筛查候选设置的方法。Enigma 是收发报文的一方使用的机器，Bombe 是另一方用于寻找设置的机器。[美国密码史中心，“Poland Breaks the Unbreakable Machine”及后续章节](https://media.defense.gov/2022/Sep/29/2003087366/-1/-1/0/SOLVING%20THE%20ENIGMA%20-%20HISTORY%20OF%20THE%20CRYPTANALYTIC%20BOMBE.PDF)

## Interaction Lab 里的同名编码器

项目早期的 Python 原型把 `Enigma` 这个名字用于**字符与离散能量之间的可逆查表**。默认字表按 A–Z、1–9、0 排列，依次对应整数 1–36。比如字母 F 对应能量 6，代码用 6 除以 6 的商和余数把它记成二元向量 `[1, 0]`，反向组合 `1 × 6 + 0` 就能找回 F。传入随机种子会在初始化时洗牌一次。此后，在同一个实例中连续输入三次 F，三次都会得到同一个值。[历史版本中的编码器源码](https://github.com/sichaozhang1112/interaction-lab/blob/af51108a7d2b27a200936513f7073189c50570fe/archive/pyxel/src/artifacts/enigma.py)

在本地仓库也可以用 `git show af51108:archive/pyxel/src/artifacts/enigma.py` 查看这版实现。

## 一个纸面实验

先让两个人共用一张字表，一人把连续三个 F 画成三个符号，另一人按表还原。第二轮加一条规则：每画完一个符号，整张字表循环移一格。现在交换记录，要让对方从第二个符号开始读，除了字表，还得告诉对方从第几格开始。这个小实验用一条规则就能让“状态”变得可见。
