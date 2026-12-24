---
title: "TabPFN: learning to predict from 130 million made-up tables"
paper: "Hollmann, Müller et al., Nature, 2025"
paper_url: https://doi.org/10.1038/s41586-024-08328-6
talk: April 2025
published: 2026-12-25
status: published
description: "A transformer trained only on synthetic tables predicts a new, real table in seconds, with no training on it. An in-depth walk-through of the Bayesian idea, the causal prior, the two-way attention, the results, and what I think of it."
card_title: "Can a model learn from tables that never existed?"
card_source: "TabPFN. Hollmann, Müller et al., Nature, 2025"
card_text: "TabPFN is trained once, on 130 million synthetic tables, and on no real ones. Give it a new small dataset and it predicts in seconds, without fitting anything, and on average better than boosted trees tuned for four hours. The secret is in how the made-up tables are made."
---

TabPFN comes from Frank Hutter's group in Freiburg and the startup Prior Labs, and was published in *Nature* in January 2025. In one sentence: the authors train a transformer on about 130 million synthetic tables, and it can then predict the labels of a new, real table in a single go, without being trained on it.

This is the long version of a journal club talk I gave in April 2025. It goes through why tables are hard for deep learning, the Bayesian idea behind the model, how the synthetic tables are made, the architecture, the results, and what I think of it. Newer versions of TabPFN have come out since the talk, and I cover them [at the end](#what-came-after). The ideas in this paper are still the foundation, so the rest of the post is about this version, often called TabPFN v2.

You don't need to have read the paper. I only assume you know roughly what a transformer does. Where the paper was unclear, I checked the [released code](https://github.com/PriorLabs/TabPFN).

[[toc]]

## Why tables are hard

Tables are everywhere in science, from biomedicine to particle physics to economics. The typical task is simple to state: one column is missing for some rows, and we want to fill it in from the other columns. Will this patient convert to dementia? Does this molecule bind?

Deep learning has transformed images and text, but not tables. Two things make tables different.

**The same value can mean completely different things.** In text, a word means roughly the same in every document, so a model can learn it once and reuse it. In a table, the number 7 can be a pH, an age or a count of bedrooms. What is learned on one table doesn't obviously carry over to the next.

**Most tables are small.** On OpenML, a popular collection of tabular benchmarks, 76% of the datasets have fewer than 10,000 rows. On top of that, columns come in different types and scales, with missing values, outliers and features that don't matter.

So for the past 20 years the best tool has been gradient-boosted decision trees, such as XGBoost and CatBoost. They have drawbacks too. They extrapolate poorly to data unlike the training set. They don't transfer knowledge from one dataset to another, so every new table starts from zero. And since they don't pass gradients, they are hard to combine with neural networks.

What if a model could learn, once, *how to learn from small tables*?

## The idea: learn the learning algorithm

### In-context learning

You have seen this with language models. Put a few worked examples in the prompt, add a new question, and the model answers in the same pattern. Nothing in the model was updated. It worked out the task from the examples alone. This is called in-context learning.

::: draw id=icl name=icl wide
**The same mechanism, for words and for tables.** A language model reads three translations and continues the pattern. TabPFN reads labelled rows, and predicts the label of a new row.
:::

TabPFN applies this to tables. The training rows, with their labels, are the examples in the prompt. The test rows are the questions. The model reads both, and outputs a prediction for each test row.

### Train once, on tables that don't exist

To be good at this, a model has to practise on many different tables. Real ones are limited, and come with privacy, copyright and data-leakage problems. So the authors generate them. The recipe has three steps:

1. **Generate** a huge number of synthetic tables. In each, hide the labels of some rows.
2. **Pre-train** a transformer to predict the hidden labels from the rest of the table. This happens once.
3. **Predict** on a real table: give the model the training rows as context, and read off the predictions for the test rows.

::: fig id=overview src=paper-fig1a alt="Left: TabPFN is trained on synthetic datasets with a loss on hidden test labels. Right: the trained model is applied to a real dataset" credit="Paper, Fig. 1a" wide
**Pre-training and use.** Left: one training step. The model sees a synthetic table and is scored on its hidden labels. Right: afterwards, a real table simply takes the place of the synthetic one.
:::

This changes what "training" means, and it's worth being precise about it.

| | A usual model, such as XGBoost | TabPFN |
|---|---|---|
| It is trained on | your dataset | about 130 million synthetic datasets |
| One training example is | one row | one whole table |
| For a new dataset | fit again, usually tune again | show it the training rows, run the network |
| Do the weights change? | yes | no |

With TabPFN, what we usually call fitting happens inside the forward pass. The learning algorithm isn't written by a person. It's whatever the transformer learned to do with a table.

## What it actually learns

"It's trained on random tables and it just works" is not a satisfying explanation. There is a cleaner one, from the authors' earlier work on [prior-data fitted networks](https://arxiv.org/abs/2112.10510), which is where the "PFN" comes from. TabPFN approximates **Bayesian prediction**, and the synthetic tables are its prior.

### Prediction by elimination

Say you have a machine that draws random curves: some straight lines, some waves, some steps. You don't know which curve is behind your data, but you know it came out of the machine. Now you get a few observations. What would you predict at a new point?

A simple answer: draw a very large number of curves. Throw away every curve that doesn't pass close to your observations. Look at where the remaining ones are at the new point.

::: widget ppd id=ppd
**Bayesian prediction by elimination.** A curve is kept if it passes within 0.2 of every observation, as if each measurement could be off by up to that much. At most 70 of the kept curves are drawn, and the bars on the right count all of them. The curves and the data are made up.
:::

The figure starts with no observations. The bars on the right are spread out, because before seeing data almost anything is possible. This is the **prior**.

Press **Add an observation** and watch the count. Each dot removes a large share of the curves that were left, and the bars narrow. After two observations, high on the left and low on the right, many straight lines still fit. As more dots arrive, the straight lines and most of the waves drop out, and what is left is mostly steps.

Now look at the bars after all six observations. There are **two peaks**. The remaining curves agree that there is a jump somewhere between the dots at 0.42 and 0.64, but not on which side of the red line. So the honest prediction at 0.55 is "high or low", and not "somewhere in the middle". Move the slider to 0.2 and there is only one peak, because the dots there agree.

What the bars show has a name: the **posterior predictive distribution**, or PPD.

### From elimination to a formula

In symbols, with $D$ the observed training data, $x^*$ the new point, $y^*$ its label, and $w$ a particular curve from the machine:

$$p(y^*\mid x^*,D)=\int p(y^*\mid x^*,w)\;p(w\mid D)\;dw$$

Read it from right to left. $p(w\mid D)$ says how plausible curve $w$ is, given the data. $p(y^*\mid x^*,w)$ is what that curve predicts. The integral averages the predictions over all curves, weighted by plausibility.

This is the ideal way to predict, if the prior is right. The problem is the integral. For anything more interesting than a toy example, you can't write down $p(w\mid D)$. Classical methods approximate it, with sampling (MCMC) or variational inference, and they have to do that again for every new dataset.

::: more The maths behind the elimination
Where does $p(w\mid D)$ come from? From Bayes' rule, which says how the data should change what we believe:

$$p(w\mid D)=\frac{p(D\mid w)\;p(w)}{p(D)},\qquad p(D)=\int p(D\mid w)\,p(w)\,dw$$

Every part of it can be seen in {fig:ppd}:

| Term | Name | In the figure |
|---|---|---|
| $p(w)$ | prior | how often the machine draws curve $w$. We start with 120,000 draws from it |
| $p(D\mid w)$ | likelihood | how well curve $w$ explains the dots: a constant if it passes within 0.2 of all of them, and zero if it doesn't |
| $p(D)$ | evidence | the share of all curves that survives (times the same constant) |
| $p(w\mid D)$ | posterior | the survivors, all equally plausible |

The likelihood is this simple because we assumed that each measurement is off by at most 0.2, and that every error in that range is equally likely. With $n$ observations $(x_i,y_i)$:

$$p(D\mid w)=\prod_{i=1}^{n}\frac{1}{0.4}\,\mathbf{1}\big[\,|y_i-w(x_i)|\le 0.2\,\big]$$

The bold $\mathbf{1}[\dots]$ is 1 if the statement in the brackets is true, and 0 if not. One miss is enough to make the whole product zero.

With a bell-shaped error instead, no curve would be thrown out. Each would get a weight, and the weight would shrink with its distance from the dots.

Now put the posterior into the integral. An average over the posterior becomes a plain average over the $S$ surviving curves $w_1,\dots,w_S$:

$$p(y^*\mid x^*,D)\approx\frac{1}{S}\sum_{s=1}^{S}p(y^*\mid x^*,w_s)$$

That's what the bars show, except that they leave out the measurement error at the new point.

**Something else comes for free.** The machine draws lines, waves and steps equally often. After two observations, 47% of the survivors are lines, 30% are steps and 23% are waves. Lines can do fewer things, so a larger share of them happens to pass near two given dots. That's Occam's razor, and nobody had to program it. After six observations, 97% are steps. The data have picked an explanation.
:::

### The shortcut

A PFN never computes $p(w\mid D)$. It uses the machine directly. Draw a random curve, draw some points from it, hide one label, and train a network $q_\theta$ to predict it from the others. The loss is the usual cross-entropy, averaged over datasets drawn from the prior:

$$\mathcal{L}=\mathbb{E}_{\,D\cup\{(x^*,y^*)\}\sim\text{prior}}\big[-\log q_\theta(y^*\mid x^*,D)\big]$$

Why does this give the PPD? Think of all the training datasets with (nearly) the same visible points $D$. Their hidden labels differ, because they came from different curves. The network can't know which curve it was. Under cross-entropy, the best it can do is output the *proportions* in which the hidden labels occur. Those proportions are exactly the bars in {fig:ppd}.

::: more The same argument in three lines of maths
Write the loss as an average over $x^*$ and $D$ first, and then over $y^*$:

$$\mathcal{L}=\mathbb{E}_{x^*,D}\Big[\,\mathbb{E}_{y^*\sim p(\cdot\mid x^*,D)}\big[-\log q_\theta(y^*\mid x^*,D)\big]\Big]$$

The inner part is the cross-entropy between the true PPD and the network's output. A cross-entropy is an entropy plus a KL divergence:

$$\mathcal{L}=\mathbb{E}_{x^*,D}\Big[\,\mathrm{H}\big(p(\cdot\mid x^*,D)\big)+\mathrm{KL}\big(p(\cdot\mid x^*,D)\,\|\,q_\theta(\cdot\mid x^*,D)\big)\Big]$$

The first term doesn't depend on the network. The second is zero only when $q_\theta$ equals the PPD. So minimising the loss pushes the network towards the PPD, for every dataset the prior can produce. This is Insight 1 and Corollary 1.1 in the [PFN paper](https://arxiv.org/abs/2112.10510).
:::

Two consequences, and I find both elegant.

**The expensive work moves to pre-training.** The averaging over all possible explanations is done once, by gradient descent. At prediction time it's one run of a network. The averaging also covers things we'd normally tune. If the generator draws a different complexity or noise level for each table, the network averages over those too, instead of picking one.

**The prior is a program.** You don't need a formula for your assumptions. You only need code that generates data according to them. If you want the model to handle missing values, generate tables with missing values. The authors describe this as defining an algorithm by input and output examples, instead of by instructions.

It also tells us where the limits are. TabPFN is only as good as the match between its generator and your data. So the generator deserves a close look.

## The prior: how to invent a table

What makes a random table look like a real one? If every column were independent noise, there would be nothing to learn. Real columns are related, because they come from a common process. Age affects blood pressure, both affect the risk of a stroke, and a clinic measures only some of it.

The authors model this with **structural causal models** (SCMs). An SCM is a graph in which each node is a variable, and each arrow says "this one is computed from that one". Each table gets its own random SCM.

::: fig id=priorfig src=paper-fig2 alt="Overview of the prior: sample parameters, build a computational graph with three types of connections, and read off datasets" credit="Paper, Fig. 2" wide
**The whole pipeline.** Panel a: draw the settings of the table. Panel b: build a graph, choose the functions on its edges, and send noise through it. Panel c: read off the final table. The small plots show pairs of features, coloured by class.
:::

Here is a small version you can play with. The next four sections explain what it does.

::: widget prior id=gen
**A small table generator.** Each click draws something new at random. This is my simplified version, for illustration: the authors' generator is larger, and its code has not been released.
:::

### Step 1: draw a graph

First, the structure. The number of nodes $N$ comes from a log-uniform distribution, which favours small graphs. The graph is then grown one node at a time: a new node attaches to a random earlier node, or, with a "redirection" probability $P$, to that node's parent. This produces a few well-connected hubs, similar to many real networks. $P$ is drawn from a gamma distribution, so it differs between tables.

Sometimes several separate graphs are placed side by side. Features from a graph that isn't connected to the target carry no information about it. That's how the model learns that some columns are useless.

::: draw id=graphs name=graphs wide
**Simple graphs are more likely than complex ones.** This builds in Occam's razor: if a simple and a complex explanation fit the data equally well, the simple one gets more weight.
:::

::: note Paper vs its reference
The paper says a smaller $P$ gives denser graphs, with more edges. In the [model it cites](https://doi.org/10.1103/PhysRevE.63.066123), every new node adds exactly one edge, so the number of edges doesn't depend on $P$. Only the shape does. The authors of [TabICLv2](https://arxiv.org/abs/2602.11139) came to the same conclusion: they write that this method can only produce trees. Without the generator code, I can't check what was actually run.
:::

### Step 2: put a function on every edge

Each node holds a small vector, not a single number. Each edge turns the vector of the parent into a contribution to the child. There are three kinds of function, drawn at random:

| Edge function | What it does | What it imitates |
|---|---|---|
| Small neural network | $\sigma(Wx+b)$ with random weights. The activation $\sigma$ is drawn from a list: identity, sigmoid, sine, absolute value, square, rank, modulo and others | smooth and not so smooth numeric relationships |
| Decision tree | picks a few entries, compares them with random thresholds, and outputs a value per leaf | rules such as "if age > 65 and smoker" |
| Discretisation | assigns the vector to the nearest of $K$ random centres, then replaces it by a random vector for that centre | categories |

At every edge, some Gaussian noise is added, so that even a perfect model couldn't predict everything.

Discretisation does two jobs. The index of the nearest centre is what appears in the table as a categorical column. The replacement vector is what flows on through the graph, so that a category can influence other variables.

### Step 3: send noise in, read a table out

Now the graph is a machine that makes rows. Random noise goes in at the root nodes and flows along the edges, and every node gets a value. A few nodes are picked at random to be the features, and one to be the target. Their values form one row. Repeat this with new noise for the next row.

::: draw id=readoff name=readoff wide
**From a graph to a table.** The features and the target can sit anywhere. Here the target $y$ is a *cause* of $x_2$, and not the other way round. Numbers from the paper's Fig. 1b.
:::

Look at where the target sits in this example. It's upstream of a feature. The table that {fig:gen} opens with has both kinds: $x_2$ is a cause of $y$, and $x_1$ is an effect of it. The model isn't asked to discover cause and effect. It learns to predict from whatever is correlated, whichever way the arrows point, because that's what real tables look like.

You can see the layers of randomness in {fig:gen}. **Same functions, new rows** draws more data from the same process, so the cloud keeps its shape. **Same graph, new functions** keeps the arrows, but the relationship changes completely. **New graph** starts over. In pre-training, every table is a new graph.

::: more Rows that are not independent
In some tables the input noise is not drawn independently for each row. A fraction of the rows is first drawn as prototypes, $x^*_1,\dots,x^*_M$, and each row's noise is then a weighted mix of them:

$$x_i=\sum_{j=1}^{M}\alpha_{ij}\,x^*_j,\qquad \sum_j\alpha_{ij}=1$$

The weights can be concentrated on a few prototypes, or spread over many. This gives tables with clusters of similar rows, as in real data where several rows come from the same group.
:::

### Step 4: make it messy

Real tables are not clean, so the last step damages the synthetic ones a little. Each table gets one or more of these:

::: draw id=messy name=messy wide
**Three ways to make a table realistic.** Warping bends the scale of a feature. Rounding turns a continuous feature into a few levels. Missing values are removed cell by cell.
:::

- **Warping.** Some features are bent with the Kumaraswamy function, $F(x;a,b)=1-(1-x^a)^b$. With different $a$ and $b$ this gives many shapes, as on the left of the figure.
- **Rounding.** Some continuous features are cut into $K$ buckets, like a questionnaire score.
- **Missing values.** A fraction of the cells is deleted, each with the same probability, independent of everything else. This is known as missing completely at random. Keep it in mind, because I'll come back to it.

Finally, the target. For regression, it's a continuous feature that was left untouched. For classification, it's a categorical feature with up to 10 classes, which is why this version of TabPFN can't predict more than 10.

## The architecture: a transformer for tables

A standard transformer reads a sequence. You could feed it a table by turning each row into one token, and the [first version of TabPFN](https://arxiv.org/abs/2207.01848) did that. But a table isn't a sequence. It has two directions, and neither has a natural order.

### Every cell is a token

So TabPFN v2 gives each cell its own representation. All values are turned into numbers, with categories as integers, and each feature is standardised with the mean and standard deviation of the *training* rows. A linear layer then maps each value to a vector. Missing cells are set to 0, and an extra input marks them as missing.

Each of the 12 layers then does three things:

::: fig id=arch src=paper-fig1b alt="A small table, attention between features within a row, attention between samples within a column, an MLP, and a predicted distribution" credit="Paper, Fig. 1b" wide
**One TabPFN layer.** Each circle is one cell. The cell attends to the other cells in its row, then to the other cells in its column, and then passes through an MLP. At the end, the representation of the unknown cell is turned into a predicted distribution.
:::

- **Attention between features.** A cell looks along its row: what are the other values of this patient?
- **Attention between samples.** A cell looks along its column: what values do other patients have here?
- **An MLP**, applied to every cell.

After a few layers, the "?" cell has combined information from its own row and from all the labelled rows. That's where the learning from context happens.

::: more Two details: two features per token, and random feature tags
**Tokens can hold two features.** The authors found that encoding pairs of features together often works better than one at a time. The default model does this, so "one cell, one token" is the idea, and "two cells of the same row, one token" is what runs.

**Every feature gets a random tag.** Two columns can have the same set of values in a different order, and that makes them hard to tell apart. So a random vector is drawn for each feature and added to all of its cells. The [TabICL post](../tabicl/#when-different-rows-look-the-same) shows what can go wrong without it.

The second detail has a side effect. The main text says that the design is invariant to the order of the features. The Methods say that the models are not fully invariant, and they average over several shuffled feature orders to get close.
:::

### Test rows can look, but not be looked at

Attention between samples is not symmetric. Training rows attend to each other. Test rows attend to the training rows, but not to each other, and no training row ever looks at a test row.

::: draw id=oneway name=oneway wide
**Who attends to whom, within one column.** Blue: between training rows, in both directions. Red: from the test rows to the training rows only.
:::

There are two good reasons. A prediction for one patient shouldn't depend on which other patients happen to be in the test set. And because the training rows never see the test rows, their part of the computation can be done **once and stored**. New test rows only need the stored result. With 10,000 training rows and 10 features, this makes prediction about 300 times faster on a CPU (from 32 s to 0.1 s), and 6 times faster on a GPU.

This gives back something like a fit step and a predict step. The "fitted model" is the stored keys and values of the training rows.

Storing them for every head takes a lot of memory. So there is one more trick, a variant of [multi-query attention](https://arxiv.org/abs/1911.02150), which is known to save memory and time at a small cost in quality.

::: draw id=heads name=heads wide
**Saving memory for test rows.** Between training rows, every attention head has its own keys and values. When test rows look at training rows, all heads reuse the keys and values of the first head, so only that one has to be stored.
:::

::: note In the code
The paper says that test rows use "the first key and value". In the [code of this version](https://pypi.org/project/tabpfn/2.0.9/) this is the first attention *head* (`reuse_first_head_kv` in `layer.py`), and not the first row or the first cell.
:::

### What it costs

Memory grows with the number of cells, at under 1,000 bytes per cell. Compute grows faster. Attention between samples compares every pair of rows, and does so for every column. Attention between features compares every pair of columns, for every row. With $n$ rows and $m$ features, that makes

$$\underbrace{n^2\,m}_{\text{between samples}}+\underbrace{n\,m^2}_{\text{between features}}$$

This is my own count. The paper writes $O(n^2+m^2)$, which is the cost along a single column and a single row. Either way, it's quadratic in the number of rows, which helps to explain why this version is aimed at up to 10,000 of them.

## Training and output

### Regression as classification

For classification, the output is a softmax over the classes. For regression, you might expect a single number and a squared error. Instead, the authors turn regression into classification as well.

The range of the target is cut into 5,000 bins, and the network outputs a probability for each. This is called a Riemann distribution, or simply a bar distribution. The reasoning is practical: neural networks are bad at modelling continuous distributions directly, and very good at classification.

::: draw id=bins name=bins wide
**Predicting a distribution with bars.** Left: the bins are not equally wide. Their borders are set so that each holds the same share of the synthetic targets, narrow where targets are common and wide where they are rare. Right: a prediction can have any shape, including two peaks. 12 bins drawn here, 5,000 in the model.
:::

For the outermost bins there's a complication: they have to reach to infinity. So the last bar on each side is replaced by half of a normal distribution.

The big advantage is that the model returns a full distribution over outcomes and not only a best guess. That's exactly what the PPD asks for, two peaks included.

One point is easy to get wrong: there's only **one set of borders**. Before training, the authors draw a large sample of synthetic datasets, with every target standardised, and take the 1/5,000 quantiles. That ruler is then used for all 130 million training datasets, and for every real dataset afterwards. It's stored in the model file, next to the weights.

What adapts is the data, and not the ruler. The training targets of a new dataset are shifted and scaled to mean 0 and standard deviation 1, and the prediction is scaled back at the end. So the bins hold equal shares only on average over the prior. In any single dataset, some bins will be crowded, and many will stay empty.

### The training run

- **Loss:** cross-entropy on the hidden labels, as derived above.
- **Length:** about 2 million steps with 64 tables each, so about 130 million tables.
- **Hardware:** 8 RTX 2080 Ti GPUs for 2 weeks. That's within reach of a university lab.
- **Rows:** up to 2,048 training rows per table, drawn uniformly, plus 128 test rows.
- **Features:** 1 to 160, drawn from a skewed beta distribution. Most tables have few.

::: draw id=sizes name=sizes wide
**How many features the synthetic tables have.** A Beta(0.95, 8) distribution, stretched to the range 1 to 160.
:::

Compare this with how the model is used. It's recommended for up to 10,000 rows and 500 features, which is several times larger than anything it saw in training. So the good results below also involve some extrapolation in table size.

### What runs when you call predict

The paper often says "in a single forward pass". That's true of the network, but the default setting does a bit more. It runs the same network several times, on differently prepared copies of the table, and averages: **4 times for classification and 8 times for regression**. Each copy has its features in a different order, plus a selection of these:

- **Quantile transform, keeping the original.** Each feature is spread evenly between 0 and 1, and the untouched version is kept as an extra column.
- **Power transform** (Yeo-Johnson), to make skewed features look more normal.
- **SVD** components, added as extra features.
- **Removing outliers** more than 12 standard deviations from the mean.
- **One-hot encoding**, or shuffling the labels of categories.

The class probabilities are also sharpened a little, with a softmax temperature of 0.9.

This is also what "tuning" means for TabPFN. There's no learning rate or tree depth. The search only chooses how to prepare the data and how to post-process the predictions.

## Does it work?

### Toy problems first

Before the benchmarks, a look at how TabPFN behaves on problems where we know the right answer.

::: fig id=toy src=paper-fig3a alt="Six toy functions fitted by TabPFN, CatBoost, an MLP and linear regression" credit="Paper, Fig. 3a" col
**Four methods on six simple functions**, all with default settings. Orange: the data. Blue: the predictions.
:::

Each method shows its character here. Linear regression can only draw a line, so it fails on most of them. The MLP can bend, so it roughly gets the parabola and the V shape. But with default settings it misses the sine and smooths over the steps. CatBoost can only predict constant pieces. That looks odd on smooth functions, but it follows all of them. TabPFN fits everything out of the box, both the sine and the steps.

In the last two columns, TabPFN also shows its uncertainty, as shading. The others only give a point.

::: fig id=slit src=paper-fig3b alt="Density of photon positions in a double-slit experiment: truth, TabPFN and CatBoost" credit="Paper, Fig. 3b" col
**A distribution with many peaks.** Where photons land after passing two slits. Left: the true pattern. Middle: TabPFN, after seeing 1,000 photons. Right: CatBoost, trained on many quantiles.
:::

The double-slit experiment makes the point about distributions. For each slit width there are several bright bands, so a single predicted position would be meaningless. TabPFN recovers the bands in one pass, in 1.2 seconds. CatBoost needs a separate model for each quantile, and the result is noisier, even after tuning.

### The benchmarks

The main comparison uses 29 classification and 28 regression datasets, from two public collections. All have at most 10,000 rows, 500 features and 10 classes. The baselines are random forest, XGBoost, CatBoost, LightGBM, linear models, SVMs and MLPs. Each is run with default settings, and after tuning for up to 4 hours. Every dataset is split 10 times into 90% training and 10% test.

::: fig id=bench src=paper-fig4a alt="Bar charts of normalised ROC AUC, accuracy, RMSE and R squared for eight methods, default and tuned" credit="Paper, Fig. 4a" col
**Average normalised scores.** Dark: default settings. Light: after 4 hours of tuning. TabPFN is the last bar in each panel.
:::

TabPFN with default settings beats every baseline, including those tuned for 4 hours. The per-dataset view shows that this isn't driven by a few datasets:

::: figs id=perset src=paper-fig4b,paper-fig4c alt="Scatter plots of per-dataset scores, TabPFN against CatBoost|Score against time spent on tuning for five methods" credit="Paper, Fig. 4b and 4c" split=51,49 wide
**Left:** each dot is one dataset, and dots below the diagonal are wins for TabPFN over CatBoost. **Right:** the score against the time spent, including tuning. The first marker of each line is the default setting.
:::

CatBoost wins on a few datasets, TabPFN on most.

### How to read "normalised"

The gap in {fig:bench} looks enormous: 0.94 for TabPFN against 0.75 for CatBoost. These are not ROC AUCs. On each dataset, the scores are rescaled so that the best method gets 1 and the worst gets 0. That makes it possible to average over datasets that are easy and hard. But it also stretches small differences. The raw averages are in the extended data:

| Method | Normalised ROC AUC | Raw ROC AUC |
|---|---|---|
| TabPFN, tuned 4 h | 0.952 | 0.932 |
| **TabPFN, default** | **0.939** | **0.929** |
| AutoGluon, 4 h | 0.914 | 0.926 |
| CatBoost, tuned 4 h | 0.822 | 0.920 |
| XGBoost, tuned 4 h | 0.831 | 0.920 |
| CatBoost, default | 0.752 | 0.913 |
| Random forest, default | 0.634 | 0.907 |
| Logistic regression, default | 0.205 | 0.857 |

So the lead over default CatBoost is 0.187 on the normalised scale, and 0.016 in actual AUC. Both numbers are correct, and they say different things. The first says that TabPFN is *consistently* near the top. The second says how much you'd gain on an average dataset: one to two points of AUC. That's still a good result for a model that needs no tuning.

### Where 5,140× comes from

The famous speed-up needs the same care. Default TabPFN takes 2.8 seconds for classification. The baselines get 4 hours of tuning, which is 14,400 seconds, and 14,400 / 2.8 is about 5,140. For regression it's 4.8 seconds, which gives 3,000.

So this compares one run of TabPFN with a long *search* over the baseline's settings. It's a fair point, because TabPFN with no tuning beats the result of that search. But a single default run of CatBoost takes 5.9 seconds, and XGBoost takes under one. Two more details:

- TabPFN ran on a GPU, and the baselines on 8 CPU cores. The authors did test the baselines with a GPU, and it didn't help on tables this small.
- For *serving* predictions, the order is reversed. With 10,000 rows and 10 features, TabPFN needs 0.2 seconds for one new sample, and CatBoost 0.0002. The authors say openly that the model isn't built for real-time use.

### Against an AutoML system

A stronger opponent is AutoGluon, which tunes and stacks many models, including most of the baselines. The authors build something comparable from TabPFN alone, a tuned ensemble of differently configured TabPFNs, called TabPFN (PHE), for post hoc ensembling.

::: figs id=autogluon src=paper-fig5c,paper-fig5d alt="Win rate and score over time on classification, TabPFN against AutoGluon|The same for regression" credit="Paper, Fig. 5c and 5d" split=50,50 wide
**Against AutoGluon.** Left: classification. Right: regression. The bars show how often each one wins. The lines show the score against the time spent.
:::

For classification, default TabPFN beats AutoGluon after 2.8 seconds, even when AutoGluon gets 4 hours. For regression, tuning matters more. Default TabPFN stays behind AutoGluon there, and needs tuning or the ensemble to get ahead.

### What breaks it

Neural networks usually suffer when a table contains useless features or outliers. So the authors damage the datasets on purpose, in four ways.

::: fig id=robust src=paper-fig5a alt="Performance after adding uninformative features, adding outliers, dropping samples and dropping features" credit="Paper, Fig. 5a" col
**Four kinds of damage.** Lighter bars mean more of it. Top: useless features and outliers are added. Bottom: rows and features are removed.
:::

Useless features are made by shuffling copies of real ones. Outliers are made by multiplying 2% of the cells with a random number up to a large factor. The MLP falls apart in both cases. TabPFN hardly moves, and neither does CatBoost with outliers. For the useless features this makes sense, since they are part of the prior.

Removing rows or features hurts everyone. But with half of the rows, TabPFN is still as good as CatBoost with all of them.

::: fig id=subgroups src=paper-fig5b alt="Performance by presence of missing values, categorical features, number of samples and number of features" credit="Paper, Fig. 5b" col
**Splitting the datasets by their properties**: with or without missing values and categorical features, and by the number of rows and features.
:::

From this second figure, the authors conclude that none of these properties strongly affects TabPFN compared with the other methods. I'd be careful here. Each bar averages over *different datasets*, so two bars differ in much more than the property in the label. That might be why the linear model seems to do better with missing values than without, which is hard to believe as a real effect. The paper also doesn't say how much is missing in those datasets. The first figure, where the same datasets are modified, is the more convincing test.

## More than a predictor

A model that predicts any column from any other columns can do more than fill in labels. The authors show four examples. They are proofs of concept on one or two datasets each, and not full evaluations.

### Density: how unusual is this row?

The probability of a whole row can be written as a chain. First the first feature, then the second given the first, and so on, and the label at the end:

$$p(\mathbf{x},y\mid D)=\prod_{j=1}^{d}p(x_j\mid \mathbf{x}_{<j},D)\cdot p(y\mid \mathbf{x},D)$$

Each factor is a prediction task, "predict this column from the previous ones", and TabPFN can do every one of them. Multiply them, and you get the density of the row. Rows with a low density are unusual, which is useful for spotting outliers, fraud or data errors.

::: more Two practical details
**The first feature has nothing to condition on.** The model can't take an empty table, so it gets a column of random noise instead, which carries no information.

**The order of the chain matters.** In theory it shouldn't, but the model is only an approximation, so different orders give different answers. The authors average over 24 random orders.
:::

### Synthetic rows

The same chain can run forward. Draw a value for the first feature, then for the second given the first, and so on. The result is a new row that looks like the dataset.

::: figs id=density src=paper-fig6a,paper-fig6b alt="Scatter plot of age against credit amount coloured by estimated density|Actual and generated samples overlaid" credit="Paper, Fig. 6a and 6b" split=50,50 col
**On the German Credit dataset.** Left: rows with a high, medium and low estimated density. Right: real rows in blue, and generated rows in yellow.
:::

On the left, the high-density rows are indeed where the data are crowded. On the right, the generated rows mix well with the real ones. The authors suggest using them for data augmentation or for sharing data. The figure only shows two features, and the paper doesn't test privacy, so I'd want to see more before sharing anything sensitive this way.

### Embeddings and fine-tuning

The last two examples use the network itself, and not its predictions.

::: figs id=embed src=paper-fig6c,paper-fig6d alt="PCA of embeddings against PCA of the original data, coloured by class|Sine curves predicted before and after fine-tuning" credit="Paper, Fig. 6c and 6d" split=50,50 col
**Left:** handwritten digits, described by a table of features. Top: the first two principal components of TabPFN's embeddings. Bottom: of the original features. Colours are classes. **Right:** fine-tuning on sine curves improves the prediction of another sine curve.
:::

**Embeddings.** The representation of the target cell in the last layer can be used as a summary of the row. On a digits dataset, the classes separate better in this space than in the original features.

**Fine-tuning.** Unlike trees, TabPFN is a neural network, so it can be trained further on related datasets. The demonstration uses sine curves. The more similar the fine-tuning curves are to the test curve, the better it works. The authors suggest that the same could be done with a collection of medical studies.

## The authors' view

- **The main claim:** in-context learning can discover an algorithm for tabular prediction that is better than the ones people designed, for up to 10,000 rows and 500 features.
- **When not to use it:** for larger datasets and very non-smooth regression problems, CatBoost, XGBoost or AutoGluon are likely to be better. It's slow for real-time prediction, and memory grows with the size of the table.
- **It doesn't replace a data scientist.** Cleaning, feature engineering and domain knowledge still help.
- **Next steps** they name: larger datasets, data drift, fine-tuning on related tables, and special priors for time series, ECG, neuroimaging and genetic data.

## What I think

I find this paper refreshing and inspiring. Many papers chase the state of the art on one dataset with a more and more complicated architecture. This one goes for generalisation, which is also what I'm after in my own work. And most of its cleverness is in the training data, not in the network.

### What I'd take from it

**Assumptions as a generator.** This is the main idea for me. If you know something about your data, you can write it into a simulator, and let a network learn from the simulations. For my own field, that could mean a prior for dementia datasets, with visits at irregular times and measurements that go missing for a reason.

**Context at prediction time.** A usual model has to squeeze everything it learned into its weights. TabPFN has the training rows in front of it for every prediction, and can look up the similar ones. I think that's part of the reason why it's so robust on small data.

**Regression as classification.** Bins with cross-entropy instead of a squared error is a trick that can be used anywhere. There is [good evidence](https://arxiv.org/abs/2403.03950) from reinforcement learning that it trains better, too. If you train your own model, you can also set the borders from your own training targets, so that every bin holds the same number of samples. That's a neat way to deal with imbalanced targets, which are common in medical data. TabPFN itself doesn't do this, since its borders are fixed before it sees your data.

**Preprocessing.** Two of the tricks are easy to borrow: keep the original feature next to its quantile-transformed version, and use a power transform on skewed features.

### Caveats

**The prior decides what the model can handle.** Missing values are the clearest example. In pre-training, single cells vanish at random. In clinical data, whole groups of columns vanish together, because a site has no scanner, or a study never collected CSF.

**We ran into this in our own work.** In a [recent preprint](../../#/publications/profuse), we compared seven models for predicting how dementia progresses. One was TabPFN, fed with features that summarise each patient's visits. Trained and tested within one cohort (ADNI), it ranked first on all three tasks: diagnosis, cognitive score and hippocampal volume. Then we removed whole types of measurement, and its performance dropped noticeably. Our own model, ProFuse-TTA, was trained with such gaps, and ranked first in 14 of 15 of these scenarios. Our reading is that this kind of gap lies outside of TabPFN's prior. A prior with more realistic gaps might fix that.

**The generator is not public.** The model weights and the inference code are, but not the code that makes the synthetic tables. Since the prior is the heart of the method, this is the part one would most like to check or change.

**The headline numbers need context.** The normalised scores make the lead look larger than it is in AUC, and the 5,140× compares one run with a 4-hour search. Neither is hidden. Both are easy to misquote.

## What came after

I gave this talk in April 2025, and the field has moved quickly. As of December 2026:

| Version | Published | Largest tables | What changed |
|---|---|---|---|
| v2, this post | January 2025 | 10,000 rows, 500 features | |
| [2.5](https://arxiv.org/abs/2511.08667) | November 2025 | 50,000 rows, 2,000 features | one variant is also fine-tuned on real data |
| [3](https://arxiv.org/abs/2605.13986) | May 2026 | 1 million rows with 200 features, or 100,000 with 2,000 | a new architecture that squeezes each row into one vector first |
| [3.5](https://arxiv.org/abs/2609.17895) | September 2026 | 1 million rows, 6,000 features | about four times as many parameters, and a richer prior |

The step to version 3 is the interesting one for scale. Its architecture builds on [TabICL](../tabicl/), a model from another group that I presented a few months later. That post explains how the squeezing works, and why it makes a million rows possible.

Version 3.5 is the default in the package today. Four changes stand out:

- **One model for both tasks.** Classification and regression used to need separate networks.
- **Almost no preprocessing.** The quantile transforms and SVD components from [the list above](#what-runs-when-you-call-predict) are gone. The model now sees each value together with its rank in the column, and works out the rest itself.
- **Grouped data in the prior.** Some synthetic tables have test rows from groups that never appear in the training rows, like patients from a new hospital.
- **A choice of speed.** The standard version is up to twice as slow as version 3 on large tables. A smaller "Fast" version is up to three times faster than version 3.

**The licence has changed too.** The weights of v2 allow commercial use, with attribution. From 2.5 on, the released weights are for non-commercial use only.

If you only want to use TabPFN, take the current version. If you want to understand why it works, this paper is still the place to start.

## References

Hollmann, N., Müller, S., Purucker, L., Krishnakumar, A., Körfer, M., Hoo, S. B., Schirrmeister, R. T. & Hutter, F. Accurate predictions on small data with a tabular foundation model. *Nature* 637, 319–326 (2025). [doi:10.1038/s41586-024-08328-6](https://doi.org/10.1038/s41586-024-08328-6). Code: [PriorLabs/TabPFN](https://github.com/PriorLabs/TabPFN).

Müller, S., Hollmann, N., Pineda Arango, S., Grabocka, J. & Hutter, F. Transformers can do Bayesian inference. *ICLR* (2022). [arXiv:2112.10510](https://arxiv.org/abs/2112.10510).

Hollmann, N., Müller, S., Eggensperger, K. & Hutter, F. TabPFN: a transformer that solves small tabular classification problems in a second. *ICLR* (2023). [arXiv:2207.01848](https://arxiv.org/abs/2207.01848).

Figures marked "Paper" are cropped from the *Nature* article, published under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). All other diagrams are mine.
