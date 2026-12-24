---
title: "TabICL: making room for half a million rows"
paper: "Qu, Holzmüller, Varoquaux and Le Morvan, ICML, 2025"
paper_url: https://arxiv.org/abs/2502.05564
talk: October 2025
published: 2026-12-25
status: published
description: "TabPFN reads a whole table at once, which gets slow when the table is large. TabICL squeezes every row into one vector first. An in-depth walk-through of the three transformers, the collapse problem, the training, the results by table size, and what I think of it."
card_title: "How can a model read half a million rows at once?"
card_source: "TabICL. Qu et al., ICML, 2025"
card_text: "TabPFN predicts by looking at the whole table, and that gets expensive fast. TabICL first squeezes every row into a single vector, and only then compares rows. It matches TabPFN v2 on small tables, runs up to ten times faster, and keeps working on tables where TabPFN v2 gives up."
---

TabICL comes from Gaël Varoquaux's and Marine Le Morvan's group at Inria, the French research institute that is also behind scikit-learn. It was published at ICML 2025. In one sentence: it does the same job as [TabPFN](../tabpfn/), predicting a new table without being trained on it, but with an architecture that can handle much larger tables.

This is the long version of a journal club talk I gave in October 2025, as a follow-up to my talk on TabPFN. It goes through why TabPFN is slow on large tables, how TabICL gets around it in three steps, how it was trained, how well it works at different table sizes, and what I think of it.

You can read this post on its own. The one idea you need from TabPFN is explained below. For the full story behind it, start with [that post](../tabpfn/).

[[toc]]

## The problem: reading the whole table is expensive

### A one-minute recap

A usual model, such as XGBoost, is trained on your table. TabPFN is not. It was trained once, on about 130 million *synthetic* tables. For a new table, it reads the training rows with their labels, reads the test rows, and directly outputs predictions. No weights are updated.

This is **in-context learning**, or ICL, which is where TabICL gets its name. A language model does the same when you show it "maison → house, chat → cat, chien →" and it answers "dog". It has worked out the task from the examples.

It works very well. TabPFN v2, the version from January 2025, beats boosted trees that were tuned for four hours. But it comes with a limit: tables of up to 10,000 rows and 500 columns. In industry, tables can have millions of rows.

### Where the time goes

TabPFN v2 keeps one vector for every cell. In each layer, a cell first looks at the other cells in its row, and then at the other cells in its column.

"Looking at" is attention, and attention compares everything with everything. Take a table with $n$ rows and $m$ columns. Within one column, that's $n \times n$ comparisons, and there are $m$ columns. Within one row, it's $m \times m$, and there are $n$ rows:

$$\underbrace{n^2\,m}_{\text{inside columns}}+\underbrace{n\,m^2}_{\text{inside rows}}$$

The first term is the problem. Ten times more rows means a hundred times more work, and that is repeated for every column, in every layer.

## The idea: squeeze each row first

Does every layer really need every cell? TabICL's answer is no. It first turns each row into a single vector that summarises it. Then it compares rows with rows, as if the table had only one column.

::: draw id=squeeze name=squeeze wide
**The main idea.** Each square is one cell, and the last row is a test row. TabPFN keeps the full grid through all its layers. TabICL squeezes each row into one vector, and does the in-context learning on those.
:::

The comparison between rows now costs $n^2$ once, and not $m$ times. How much does that save? You can try it here.

::: widget cost id=cost
**How many comparisons?** One round of attention in each part of the model. The formula for TabICL is explained [further below](#adding-up-the-cost). Both bars share one scale.
:::

The figure starts with a small table, 1,000 rows and 10 columns. The difference is modest: TabICL makes 2.7 times fewer comparisons. Now press **Try 100,000 rows, 100 columns**. TabICL's bar almost disappears, with 73 times fewer comparisons. The gain grows with the number of columns, because that's the factor that has been removed.

Now drag the rows all the way down to 100. TabICL makes *more* comparisons than TabPFN. The squeezing has a price of its own, and on a tiny table it isn't worth it.

These are counts, and not seconds. The two networks also differ in their number of layers and in the size of their vectors. We'll see the measured speed [in the results](#how-fast).

### Three transformers in a row

The difficulty is the squeezing itself. One vector has to hold everything that matters about a row, for a table the model has never seen. TabICL does this in three steps, each with its own transformer:

1. **Column by column:** describe each cell in the context of its column.
2. **Row by row:** combine the cells of a row into one vector.
3. **Across rows:** in-context learning on those vectors.

::: fig id=arch src=paper-architecture alt="The TabICL architecture: column-wise embedding, row-wise interaction with four CLS tokens and rotary positions, and dataset-wise in-context learning" credit="Paper, Fig. 1, from the authors’ code repository" wide
**The whole model.** Start at the top left, with a table of $n$ rows and $m$ columns. $\mathrm{TF_{col}}$, $\mathrm{TF_{row}}$ and $\mathrm{TF_{icl}}$ are the three transformers. The following sections go through them one by one.
:::

## Step 1: describe each column

### The same number means different things

What does the number 7 mean? In a column of pH values, it's neutral. In a column of ages, it's a child. A language model can learn one vector per word, but a table model can't learn one vector per number. The meaning of a cell depends on its column.

Many earlier models learn a separate embedding for each column. That works within one table, but it can't be carried over to the next one, which has different columns.

TabICL uses one shared network, $\mathrm{TF_{col}}$, for all columns of all tables. It reads a whole column as a *set* of numbers, and works out how the values in this particular column should be embedded. For a column $c_j$ with $n$ values, it outputs a weight and a bias for every cell:

$$W,B=\mathrm{TF_{col}}(c_j),\qquad e_j=W\odot c_j+B$$

$W$ and $B$ both have $n$ rows and $d=128$ entries per row. The symbol $\odot$ means that each cell's value multiplies its own weights. So the 7 in a pH column and the 7 in an age column end up as different vectors, because the network saw different columns around them.

The order of the values doesn't matter, which is right for a table. Shuffling the rows changes nothing.

### Asking through messengers

There's a catch. To understand a column, its cells have to look at each other. That's $n \times n$ comparisons per column again, exactly what we wanted to avoid.

The way out is a neat trick from the [Set Transformer](https://arxiv.org/abs/1810.00825). Think of a large company. For everybody to know what's going on, they don't all have to talk to each other. A few representatives collect the news from everyone, and then everyone asks the representatives.

::: draw id=induced name=induced wide
**Induced attention.** Left: normal attention, where every cell attends to all training cells. Right: a small number of messengers first collect from the training cells. Then every cell reads from the messengers. The test cell reads, but nobody reads from it.
:::

In TabICL there are $k=128$ messengers. They are vectors learned in pre-training, called inducing vectors, and they stay the same for every table. With them, the cost per column is about $2nk$ and no longer $n^2$. For 10,000 rows, that's 2.6 million comparisons, down from 100 million.

::: more The same in formulas
Let $U$ be the column after a linear layer, $U_{\text{train}}$ its training part, and $V_I$ the 128 inducing vectors. $\mathrm{MAB}(Q,K,V)$ is a standard attention block with queries, keys and values:

$$M=\mathrm{MAB}_1(V_I,\,U_{\text{train}},\,U_{\text{train}})\in\mathbb{R}^{k\times d}$$

$$V=\mathrm{MAB}_2(U,\,M,\,M)\in\mathbb{R}^{n\times d}$$

In the first line, the messengers ask and the training cells answer. In the second line, all cells ask and the messengers answer. A linear layer then turns $V$ into $W$ and $B$.

The size of an attention matrix is the number of queries times the number of keys. That's $k\times n_{\text{train}}$ in the first line and $n\times k$ in the second. Since $k$ is fixed, both grow linearly with $n$. TabICL stacks three of these blocks.
:::

Only training cells are collected from. So the description of a column depends on the training data alone, and nothing about the test rows can leak into it.

### What does it pick up?

The authors looked at what the messengers have collected, for 40,000 columns from synthetic tables. They added the 128 vectors up into one per column, and plotted the first two principal components. Columns with a similar *shape* ended up close to each other.

::: draw id=shapes name=shapes wide
**The shape of a column.** The two properties that the authors checked, drawn as a sketch. Skewness measures how much the values lean to one side. Kurtosis measures how often extreme values occur.
:::

Symmetric columns were separated from skewed ones, and columns with light tails from those with heavy tails. So the model recognises a column by its distribution, and doesn't need its name. That's an advantage when names are missing or cryptic. It also creates the next problem.

## Step 2: squeeze the row

Now every cell has a vector of 128 numbers. The second transformer, $\mathrm{TF_{row}}$, turns the $m$ vectors of a row into one.

It uses a common trick. Four extra tokens, called [CLS] tokens, are put in front of the row. They carry no data. They attend to the cells of the row and collect what's important. After three layers, their outputs are glued together. With 128 numbers each, the row is now one vector $h_i$ of 512 numbers. Everything else is thrown away.

Rows don't see each other in this step, so they can be processed in batches.

### When different rows look the same

Imagine a survey in which people rate four drinks from 1 to 5. Ann loves tea and hates coffee. Ben is the opposite. Two different people, two different rows.

What does the model know about each cell? Step 1 describes it by two things: its value, and the set of values in its column. That's all. It doesn't know the name of the column, or where it is in the table. Say all four columns contain the numbers 1 to 5 equally often. So a 5 for tea and a 5 for coffee get *the same vector*.

Now step 2 combines the cells of a row. Attention has no sense of order: it sees a *bag* of vectors. Ann's bag and Ben's bag have the same content. So both rows become the same vector, and no later step can tell Ann and Ben apart.

::: draw id=bags name=bags wide
**Two rows, one bag.** Ann and Ben gave the same four numbers to different drinks. Without positions (top), both end up as the same row vector. With positions (bottom), each number carries the index of its column, shown in orange.
:::

This is called **representation collapse**. It's the *rows* that become identical, but the cause is in the *columns*: it takes two or more columns with the same distribution. In most tables the columns look different, like age and blood pressure, and nothing goes wrong.

The authors found it in a real dataset, called *balance scale*. It has four columns, and each contains the numbers 1 to 5 equally often. Its 625 rows are all different, but without positions they collapse into only 70 vectors. Even a perfect classifier that sees only those would get just 52% of the rows right.

::: more Does this depend on how good step 1 is?
Partly. If two columns contain exactly the same set of values, the network gets the same input for both. Then its output is the same too, whatever it has learned. A better network wouldn't help.

If the distributions are only similar, it depends on how much detail step 1 keeps. The more it captures, the easier it is to tell the columns apart. The skewness and kurtosis result above shows that it does capture the shape, but two columns with nearly the same shape stay nearly the same.
:::

::: more Does TabPFN have the same problem?
Yes, but a milder version. TabPFN also starts without knowing which column is which. It has two advantages, though: it keeps every cell through all layers, and it sees the *labels* from the first layer on. If tea predicts the outcome and coffee doesn't, the two columns relate to the labels in different ways, and the model can use that to tell them apart. TabICL squeezes the row before it has seen any label, and after that the information is gone.

This can be tested with the released code of both models. The weights can be random, since it's a question of what the architecture is able to do. The table shows how many different outputs the 625 rows of the balance scale dataset get:

| | Without positions or tags | With them |
|---|---|---|
| TabICL, after step 2 | 70 | 625 |
| TabPFN v2, after one layer | 70 | 625 |
| TabPFN v2, after two or more layers | 225 | 625 |

In the first layer, the cells of a row look at each other before they have seen any other row. So TabPFN starts out with the same 70. From the second layer on, it reaches 225, and here that's enough: the rows that still look the same also have the same correct answer. If all labels are set to the same value, it stays at 70. So it really is the labels that help. (TabPFN v2 was tested with one feature per token here.)

To be safe, TabPFN v2 also adds a random tag to every column. The authors write that this makes it easier to tell apart two columns that have the same entries in a different order.
:::

### Giving the columns a position

The fix is to tell the model where each cell sits in the row. TabICL uses **rotary positional embedding** (RoPE), which most current language models use for word order.

RoPE works on one vector at a time. It cuts the vector into pairs of neighbouring numbers: the first and the second, the third and the fourth, and so on. In TabICL these vectors have 16 numbers, which makes 8 pairs.

Two numbers can be drawn as an arrow on a flat surface: so far to the right, so far up. RoPE turns each arrow by an angle, and the angle depends on the position of the cell in its row. Pair 1 turns a lot from one position to the next, and the later pairs turn less and less.

::: draw id=rope name=rope wide
**Rotary positions.** Top: a pair is two neighbouring numbers of the *same* vector. Below: how far the arrow of each pair is turned at each position, with TabICL's own angles. Pair 1 turns by 57 degrees per position, pair 2 by 14, and pair 3 by 3. All arrows are drawn as if they pointed to the right at the start.
:::

No two positions have the same combination of angles. So a 5 in the first column is no longer the same as a 5 in the second, and Ann and Ben get different vectors. Meanwhile the pairs that hardly turn still carry the content almost unchanged.

::: more Where the rotation happens: queries and keys
In an attention layer, every cell has a query vector $q$ and a key vector $k$. The score between two cells is the dot product of the query of one and the key of the other. RoPE rotates both before the dot product, each by the position of its own cell. In TabICL each attention head works with vectors of 16 numbers, and the rotation is repeated in every layer.

Take one pair $(x_1,x_2)$ of a vector at position $p$. With $\theta$ the angle per step for this pair, it becomes

$$\begin{pmatrix}x_1'\\x_2'\end{pmatrix}=\begin{pmatrix}\cos p\theta&-\sin p\theta\\ \sin p\theta&\cos p\theta\end{pmatrix}\begin{pmatrix}x_1\\x_2\end{pmatrix}$$

Now compare a query at position $a$ with a key at position $b$. For this pair, let $\varphi$ be the angle between the two arrows before the rotation. Their contribution to the dot product is

$$|q|\,|k|\,\cos\big(\varphi+(a-b)\,\theta\big)$$

Only the *difference* $a-b$ appears. The lengths don't change, and the score depends on how far apart the two columns are, wherever they sit in the row.

The angle for pair $i=0,1,2,\dots$ is $\theta_i = 1/100{,}000^{2i/16}$. Language models often use 10,000 in place of 100,000. The authors chose the larger number so that the pattern still works for tables with more columns than the 100 seen in training.
:::

There's a price. The columns of a table have no natural order, and now the model depends on it. If you shuffle the columns, the prediction changes a little. To make up for it, TabICL runs several times on shuffled columns and averages the predictions. TabPFN does the same.

## Step 3: learn from the other rows

What's left is a list of $n$ vectors, one per row. The third transformer, $\mathrm{TF_{icl}}$, is the largest, with 12 layers. This is where the actual prediction happens.

For the training rows, the label is now added. Each class has its own learned vector, and it's simply summed with the row:

$$\text{training row: } h_i+\mathrm{emb}(y_i),\qquad \text{test row: } h_i$$

Training rows attend to each other. Test rows attend to the training rows, and to nothing else. At the end, a small network turns each test row into class probabilities. This part works just like in TabPFN, except that there's one token per row and not one per cell.

Note that the labels appear here for the first time. The first two steps have squeezed the row *without knowing what will be asked about it*. That sounds like a serious handicap, but the results are good, even with hundreds of columns. It has an advantage too: the row vectors can be computed once and reused for several questions. That will be useful [for many classes](#more-than-ten-classes).

### Adding up the cost

With $n$ rows, $m$ columns and $k=128$ messengers:

| Step | Comparisons | |
|---|---|---|
| 1. Inside columns | $2\,n\,k\,m$ | linear in $n$, thanks to the messengers |
| 2. Inside rows | $n\,(m+4)^2$ | linear in $n$, as each row is on its own |
| 3. Between rows | $n^2$ | quadratic, but only once, and not for every column |

TabPFN v2 needs $n^2m+nm^2$. The term $n^2 m$ is gone, and that's what {fig:cost} shows.

## Training

### The synthetic tables

Like TabPFN, TabICL has only seen synthetic tables in training. The recipe follows the first version of TabPFN. In short: draw a random graph, in which each node is computed from its parents plus some noise. Send random numbers through it. Pick some nodes as the features and one as the target. [The TabPFN post](../tabpfn/#the-prior-how-to-invent-a-table) has a generator to play with.

The authors add two things.

**Trees.** In 30% of the tables, the functions between the nodes are small XGBoost models, fitted on pure noise. The result is a random function with sharp steps. This teaches the network the kind of patterns that boosted trees are good at. When they left it out, the performance got worse.

**More kinds of curves.** The other 70% use random neural networks. The authors add 15 activation functions to the original 4, including some that jump, some that go up and down, and some that are drawn completely at random.

Their generator is public, so here are a few tables straight from it.

::: fig id=tables src=mine-generated-tables alt="Six scatter plots of synthetic tables with two features each, coloured by class" credit="Made with the authors’ code, version 0.1.4" wide
**Six tables from the authors' generator**, with two features each. Colour and shape show the class. Left three: neural networks. Right three: trees, with their straight edges. They were picked from 32 random ones because they show clear patterns. Many of the others look like noise. In the last one, both features are categories.
:::

### From small tables to large ones

TabPFN v2 was trained on tables with up to 2,048 rows. To work on large tables, a model should probably see some in training. But they're slow. So the authors start small and increase the size, like first teaching a language model short sentences. This is called **curriculum learning**.

::: draw id=stages name=stages wide
**Three stages of training, and what came after.** The upper part shows the tables that TabICL was trained on. The lower part shows the sizes on which its accuracy and its memory use were tested.
:::

- **Stage 1:** 160,000 steps with 1,024 rows per table. It takes 16 of the 20 days, on three A100 GPUs.
- **Stage 2:** 2,000 steps, with 1,000 to 40,000 rows. 3 days.
- **Stage 3:** 50 steps, with 40,000 to 60,000 rows. Only the third transformer is trained here, and the other two are frozen. 1 day.

Each step uses 512 tables, with up to 100 columns and 10 classes. That adds up to about 83 million tables, and 99% of them are small.

It seems to help. After stage 1, TabICL ranked ninth on the benchmark below. After stage 2 it was second, and after stage 3 first. On some small tables it got slightly worse along the way.

## More than ten classes

TabICL was trained with at most 10 classes, so it can't directly predict 100. The solution is simple: ask several questions. First, which group of classes? Then, which class within the group?

::: draw id=classes name=classes wide
**100 classes in two steps.** Every box asks a question with at most 10 answers. The probability of a class is the product of the probabilities along its path.
:::

With $c$ classes, the tree has $\lceil\log_{10} c\rceil$ levels. For 100 classes, that means one question at the top and ten below it, so eleven in total.

This would be slow if the whole model had to run eleven times. But here the late labels pay off. The row vectors don't depend on the labels, so steps 1 and 2 run once. Only the third transformer runs again for every question.

## Does it work?

### The setup

The authors use TALENT, a public benchmark with 200 classification datasets and results for over 30 methods. The main results are on 171 datasets with at most 10 classes. They removed the datasets that had been used to develop TabPFN v2. Each dataset is split into 64% training, 16% validation and 20% test data.

A few things to know before looking at the numbers:

- The other methods use the validation data for tuning. TabICL and TabPFN v2 don't use it at all, which is a disadvantage.
- TabICL and TabPFN v2 average over 32 runs, with shuffled columns and different preprocessing. The other methods are single models, which is a disadvantage for them.
- TabPFN v2 got at most 30,000 training rows, to avoid running out of memory. It also wasn't told which columns are categories, and missing values were filled with the mean before it saw them.

The authors say all of this openly.

### Overall: a tie at the top

This table shows the average rank over the 171 datasets, for three metrics. Lower is better.

| Method | Accuracy | ROC AUC | Log loss |
|---|---|---|---|
| **TabICL** | **6.95** | **5.59** | **4.21** |
| TabPFN v2 | 7.17 | 5.99 | 4.47 |
| TabR | 9.46 | 11.05 | 10.96 |
| ModernNCA | 9.84 | 9.75 | 10.76 |
| RealMLP | 9.90 | 12.37 | 16.10 |
| CatBoost | 10.35 | 9.42 | 8.18 |
| XGBoost | 12.09 | 11.61 | 14.90 |

TabICL and TabPFN v2 are clearly ahead of the rest. The difference between the two is not statistically significant.

The log loss checks whether the predicted *probabilities* are good, and not only the predicted class. Here the lead of the two foundation models is the largest. That fits with the Bayesian idea behind them, although one should add that the other methods were tuned for accuracy.

::: more What does an average rank tell you?
On each dataset, the methods are sorted by their score, and the best one gets rank 1. The average over all datasets is the number in the table. It says how *consistently* a method is near the top, but not by how much it wins.

The paper shows these ranks as "critical difference diagrams". They put every method on a line by its average rank, and connect the ones that aren't significantly different with a bar. The test behind it is a Wilcoxon signed-rank test for each pair of methods, corrected for the many comparisons.

For the size of the difference, the paper compares every method with a tuned MLP. The median gain in accuracy over all datasets is about 1.2% for TabICL, 1.1% for TabPFN v2, 0.7% for ModernNCA and RealMLP, and 0.6% for CatBoost. (These are read off Figure 5 of the paper.) So the lead is consistent, but not large.
:::

### How fast?

TabICL is 1.5 times faster than TabPFN v2 on small tables, and 3 to 10 times faster on large ones.

::: draw id=speed name=speed wide
**Measured speed-up over TabPFN v2.** Each dot is one of 157 datasets with fewer than 30,000 rows, on the same A100 GPU. The dashed line is a fit through the dots. Redrawn from the paper's Fig. 6.
:::

With 10,000 rows and 100 columns, TabICL takes about 20 seconds, and TabPFN v2 one minute and 40 seconds. That's a factor of 5. The count in {fig:cost} says 22 for the same table. So the measured gain is real, but smaller than the formula suggests.

The paper also compares with tuned models. TabICL needs 1.1 seconds per 1,000 rows, and CatBoost about 3 minutes. As with TabPFN, it's worth checking what's behind this:

- The 3 minutes are for 100 rounds of tuning. The authors didn't measure this directly. They took the time of the best setting and multiplied it by 100.
- CatBoost ran on a CPU, and TabICL on an A100.

So one CatBoost fit takes about 2 seconds per 1,000 rows, which is close to TabICL's time. What TabICL saves is the tuning.

### The real question: large tables

TabICL was built for large tables, so this is the result to look at most closely. The appendix has separate rankings for small and large datasets.

::: draw id=slope name=slope wide
**Average accuracy rank on small and on large tables**, for seven of the methods. Redrawn from numbers in the paper's Fig. I.4 and I.5.
:::

On tables with up to 10,000 rows, TabPFN v2 is ahead of TabICL. On larger ones it falls to 11.9, and TabICL is clearly better. TabICL also beats CatBoost, as the abstract says.

What the abstract doesn't say is that four neural networks, tuned for each dataset, are ahead of TabICL on large tables: TabR, RealMLP, TabM and ModernNCA. On the other two metrics it does better, with second place for AUC and first for log loss.

The next figure shows the trend in more detail.

::: draw id=bysize name=bysize wide
**Rank against the size of the table.** The lines are medians of a fitted trend, and the shaded areas its 10% to 90% range. Redrawn from the paper's Fig. 7.
:::

TabPFN v2 drops quickly on the largest tables. There it only got a part of the data, at most 30,000 training rows, so it's not a pure comparison of the two models. TabICL holds up much better. But its line goes down too, and around 50,000 rows it meets CatBoost, which gets better with more data. There are few datasets of that size, so the uncertainty is large.

So on this benchmark, TabICL moves the limit from about 10,000 rows to about 50,000. Beyond that, tuned models are still hard to beat.

### And 500,000 rows?

The paper says that TabICL can handle 500,000 rows and 500 columns. This is about memory, and not about accuracy. The largest table in the benchmark has about 150,000 rows.

As a result on memory, it's impressive:

| Table | GPU memory | Main memory | Time |
|---|---|---|---|
| 100,000 rows, 500 columns | 5 GB | about 25 GB | 12 to 19 seconds |
| 500,000 rows, 500 columns | less than 14 GB | about 120 GB | 80 to 250 seconds |

Three things make this possible. An efficient implementation of attention (FlashAttention) needs memory that grows only linearly with the number of rows. The model estimates its memory use in advance, and picks the batch size to fit. And intermediate results are moved from the GPU to the main memory, or to disk. The shorter times are with mixed precision, meaning some of the numbers are stored with fewer digits.

### More classes

On 12 datasets with more than 10 classes, TabICL comes second, behind RealMLP. TabPFN v2 can't handle these datasets directly.

## The authors' view

- **The main claim:** in-context learning isn't only for small tables. Even with a lot of data, what the model learned in pre-training gives it an advantage.
- **It's slow at prediction,** like other models of this kind. Storing intermediate results, as TabPFN v2 does, would help.
- **It only does classification.** Regression could be added in the same way as in TabPFN v2.
- **It depends on the order of the columns,** because of the positions. Ideally, it wouldn't.
- **The benchmark isn't perfect.** It compares single models, although ensembles would be stronger. And TabPFN v2 might do better if it could handle missing values and categories in its own way.

## What I think

I think this is a very solid paper, in its method, its results and its writing. It's inspiring to see the scaling problem of TabPFN solved in several stages. For me, the main lesson is that attention over the full grid isn't necessary. If each column and each row is embedded well, one vector per row holds enough.

My other comments are about things that could be improved, and some of them are nitpicky.

**The synthetic data are simpler than those of TabPFN v2.** There are no missing values in the training tables, and at prediction time they are filled with the mean of the column. So the model can't know that a value was missing at all. Categories do occur, but they are made in a simple way. The graphs are simple too: they follow the layout of a fully connected neural network, and TabPFN v2 grows each graph node by node.

**It's unclear what the curriculum contributes.** The ranking improves from stage to stage. But each stage also adds more training, and larger tables. What would happen if one trained on large tables from the start, and ignored the cost? The paper doesn't compare with that, so we don't know if going from small to large matters, or only the large tables at the end.

**The failures aren't analysed.** These models aren't the best on every dataset. They do worse on larger tables, and on tables with many categories. The paper shows this in its figures, but gives no explanation. I'd have liked to read more about why.

**Saving memory may cost time.** Moving data between the GPU, the main memory and the disk is slow. The paper reports the memory saved, but not how much faster it would be without the transfers.

## What came after

As of December 2026, the idea has spread:

- **[TabICLv2](https://arxiv.org/abs/2602.11139)** (February 2026, published at ICML 2026) comes from the same group. It adds regression, and scales to a million rows with 500 columns. Two of its changes touch on points from this post. The labels are now shown to the model from the start, and not only in step 3. And the last training stage has 10,000 steps, up from 50. Missing values are still filled with the mean.
- **[TabPFN-3](https://arxiv.org/abs/2605.13986)** (May 2026) comes from the other group, and has adopted the design: describe the columns with a few messengers, squeeze each row into one vector, then learn across rows. The report credits TabICL for it. It also goes up to a million rows.

So the two lines of work have met. TabPFN showed that a model can learn to learn from tables, and TabICL showed how to make room for large ones. The [TabPFN post](../tabpfn/#what-came-after) has more on the newer versions.

## References

Qu, J., Holzmüller, D., Varoquaux, G. & Le Morvan, M. TabICL: a tabular foundation model for in-context learning on large data. *Proceedings of the 42nd International Conference on Machine Learning*, PMLR 267, 50817–50847 (2025). [arXiv:2502.05564](https://arxiv.org/abs/2502.05564). Code: [soda-inria/tabicl](https://github.com/soda-inria/tabicl).

Lee, J., Lee, Y., Kim, J., Kosiorek, A. R., Choi, S. & Teh, Y. W. Set Transformer: a framework for attention-based permutation-invariant neural networks. *ICML* (2019). [arXiv:1810.00825](https://arxiv.org/abs/1810.00825).

Su, J. et al. RoFormer: enhanced transformer with rotary position embedding. *Neurocomputing* 568 (2024). [arXiv:2104.09864](https://arxiv.org/abs/2104.09864).

Ye, H.-J. et al. A closer look at deep learning methods on tabular data (the TALENT benchmark). [arXiv:2407.00956](https://arxiv.org/abs/2407.00956).

The architecture figure comes from the authors' [code repository](https://github.com/soda-inria/tabicl), copyright 2025 Soda team at Inria, under the BSD 3-Clause licence. All other figures are mine. The charts are redrawn from numbers in the paper.
