---
title: "Delphi-2M: a GPT that predicts which disease comes next, and when"
paper: "Shmatko et al., Nature, 2025"
paper_url: https://doi.org/10.1038/s41586-025-09529-3
talk: November 2026
published: 2026-12-25
status: published
description: "A small GPT trained on 400,000 medical histories predicts the next diagnosis and when it comes. An in-depth walk-through of the data, the model, the competing-clocks loss, the evaluation, and what I think of it."
card_title: "Which disease comes next, and when?"
card_source: "Delphi-2M. Shmatko et al., Nature, 2025"
card_text: "A small GPT reads 400,000 medical histories instead of text. It predicts the next diagnosis, and how long until it comes, by letting a thousand alarm clocks race. It can forecast a population 20 years ahead, but not one person."
---

Delphi-2M comes from DKFZ and EMBL-EBI and was published in *Nature* in 2025. In one sentence: the authors train a small GPT on people's diagnosis histories, and it predicts the rate of every disease as a person ages.

This is the long version of a journal club talk I gave in November 2026. It goes through why they built it, the data, the model, how it was tested, and what I think of it. Where the paper was unclear, I checked the [released code](https://github.com/gerstung-lab/delphi), and where the two differ, I say so. You don't need to have read the paper. I only assume you know roughly what a transformer does.

[[toc]]

## Why model every disease at once

Most of us don't get one disease and stop there. Over a lifetime we go through healthy periods, acute illnesses and chronic conditions, and diseases tend to come in clusters. How this plays out differs a lot between people, and the paper links that to lifestyle, genetics and socioeconomic status.

If we could estimate each person's risk across many diseases, that could guide treatment decisions, push lifestyle changes, or decide who goes into screening, as is already done for some cancers. The authors' main point is that you can't really understand someone's health one diagnosis at a time. You need the whole set of conditions, and how it changes over time.

There is also a population side. Populations are ageing. Cancer diagnoses are projected to rise by 77% worldwide by 2050, and in the UK, the number of working-age people with a major illness is expected to go from 3 to 3.7 million by 2040. Health systems need forecasts like these to plan.

So what's missing? There are plenty of risk models for single diseases, like heart disease or specific cancers. Very few try to cover the whole spectrum, which at the top level of ICD-10, the coding system hospitals use, is over a thousand diagnoses. The authors list four reasons this has been hard:

- the sheer number of diagnoses;
- dependencies on what happened earlier, and when;
- bringing in different kinds of data;
- calibration, meaning the predicted risk should match how often things actually happen.

Transformers have been used on health records before, but mostly as BERT-style models trained for one target at a time, like pancreatic cancer or stroke. One model that covers all diseases, and can also generate future histories, had not really been tested.

## The idea: a health history reads like a sentence

A language model reads text as a sequence of tokens and predicts the next token from everything before it. A health history looks similar. It is a sequence of events, where earlier events change what is likely to come next.

::: draw id=idea name=idea wide
**Text and health histories as sequences.** In the top row, the model predicts the next word. In the bottom row, each token is a diagnosis with the age at which it was recorded, and the model predicts the next diagnosis. Example tokens from the paper's Fig. 1d.
:::

The extra question, compared with text, is *when*. Words have an order but no waiting time between them. Diagnoses do: diabetes next year and diabetes in thirty years are very different predictions. Most of the changes the authors make to GPT come from that one question.

## The data

### A life as (token, age) pairs

One person is a list of pairs: a token, and the age in days at which it was recorded. This is all the model ever sees.

::: figs id=data src=paper-fig1a,paper-fig1d_in,paper-fig1d_out alt="Schematic of one life as coloured tokens on an age axis|Example model input as age and token pairs|Example sampled output as age and token pairs" credit="Paper, Fig. 1a and 1d" split=50,50 first=full wide
**One person, as the model sees them.** Top: tokens on an age axis. Bottom: another person, written out as text. The input stops at 42, and the model samples everything after that, up to death at 72.7.
:::

There are five kinds of token, 1,270 in total once you add a blank token used for padding sequences:

| Token | How many | Age recorded | Predicted? |
|---|---|---|---|
| Diagnosis (ICD-10, such as E11 type 2 diabetes) | 1,256 | first time it appears in the records | yes |
| Death | 1 | age at death | yes |
| "No event" | 1 | random ages, see below | yes |
| Sex | 2 | birth | no, input only |
| BMI, smoking, alcohol | 9, three levels each | UK Biobank enrolment | no, input only |

Two things are worth remembering for later. Each diagnosis appears **only once**, at its first record, so repeat visits, relapses and severity are invisible. And the records are stitched together from several sources: hospital admissions, GP records, self-report, and the cancer and death registries. That will come back as a [bias](#biases-it-learned-too).

The training set is 402,799 UK Biobank participants (80%), with records up to mid-2020. The other 100,639 (20%) are held out for validation, and were also used to choose hyperparameters. A second dataset, 1.93 million people from the Danish national registries, is kept purely for testing.

### The "no event" token

There is a catch with this representation. The model only updates its prediction when it reads a new token. As we'll see, it assumes that each disease's rate stays constant until then. That is fine when tokens are frequent. But a healthy 20-year-old may have no diagnoses for decades, while their risk keeps changing with age.

The fix is simple. The authors sprinkle "no event" tokens into each record at random ages, about one every five years. Concretely, they draw 20 ages uniformly between 0 and 100 years and keep those that fall within the person's record.

::: draw id=noevent name=noevent wide
**Why the filler tokens matter.** The model's rate can only change at a token. Without fillers it stays flat for forty years while the true risk climbs. With them, it can follow in steps. My illustration, not data from the paper.
:::

"No event" is not just padding to be ignored. The model has to predict it like any disease, and its predicted rate matches the rate at which the tokens were added, which is a simple check that it can recover a known rate.

::: fig id=padding src=paper-ed1b alt="Loss on disease tokens by age for different padding rates" credit="Paper, Extended Data Fig. 1b" col
**More padding lowers the loss on disease tokens**, and almost all of the gain is before age 30, where records are sparse. The legend gives the average number of years between "no event" tokens. Delphi-2M uses 5; "w/o" means none.
:::

One detail: padding every one or two years gives an even lower loss at young ages, so five is a choice and not simply the best value here. The paper doesn't say why five.

## The model: three changes to GPT-2

Delphi-2M is a modified GPT-2, based on Karpathy's nanoGPT, and it is small: 12 layers, 12 heads, 120-dimensional embeddings, 2.2 million parameters. According to the repository, training took one hour on a single V100 GPU.

::: fig id=arch src=paper-fig1c alt="Delphi architecture diagram with changed parts in red" credit="Paper, Fig. 1c" small
**The architecture, read from bottom to top.** Red marks what is new compared with GPT-2: the age encoding at the input, the time mask inside attention, and the "time to event" output.
:::

The three changes sit at the input, in the attention, and at the output. Let's take them one at a time.

### Input: age instead of position

GPT-2 adds a vector that says "this is the 7th token". For health records, the 7th token tells you very little. What matters is that it was recorded at age 52. So Delphi replaces the position with the person's age.

Age is a continuous number, so it needs to be turned into a vector. The code does it in two steps. First, it computes 120 fixed curves of age $a$ (in years): a sine and a cosine at each of 60 frequencies.

$$\omega_k = 10000^{-2k/120},\qquad k=0,\dots,59$$

$$s(a)=\big(\sin\omega_0a,\ \cos\omega_0a,\ \dots,\ \sin\omega_{59}a,\ \cos\omega_{59}a\big)$$

Then it mixes them with a learned 120 × 120 matrix $W$ and adds the result to the token's embedding:

$$x = e_{\text{token}} + W\,s(a)$$

::: fig id=age src=mine-age-encoding alt="Left: four sine and cosine pairs with periods from 6.3 to 628 years. Right: two weighted sums of the curves." credit="My figure; the weights on the right are made up" wide
**From fixed curves to learned functions of age.** Left: 4 of the 60 sine and cosine pairs. Right: what a weighted sum of them can look like. In the original Transformer, each dimension is exactly one of the curves on the left. Here, each dimension is its own learned mix of all of them.
:::

The fastest curve repeats every 6.3 years and the slowest every 54,000 years. Only 19 of the 60 repeat within a century, so over a lifetime most of them are almost straight lines. That is useful: $W$ can build slow trends as well as wiggles. A side benefit is that no parameters are tied to positions, so a history can be any length.

### Attention: hide tokens recorded at the same age

In a normal GPT, each position sees itself and everything before it. Here the authors add one rule: when the model predicts a token recorded at age $t$, it can't look at other tokens recorded at the same age.

The reason is that tokens with the same age have no real order. Think of several codes from one hospital stay. Without this rule, the model could learn to predict one code from another code of the same admission, with zero waiting time. That is copying, not forecasting.

::: draw id=mask name=mask wide
**The same-age mask.** The heart attack and the hypertension are both recorded at 60.2, so neither may attend to the other. Both are predicted from what happened before 60.2, and both waits are measured from the "no event" token at 58.0. Records are made up.
:::

::: note Paper vs code
In my reading of the code, this mask is partial during training. As in any GPT, the prediction for hypertension is computed at the position just before it, which here is the heart attack token. The mask stops that position from *attending* to same-age tokens, and the wait is correctly taken from 58.0. But the heart attack's own embedding, and its age, are still in that position's residual stream. It shouldn't affect the reported tests, which read rates at a record before the outcome. Sampled waits are never exactly zero either, so simulated histories have no ties.
:::

### Output: one set of numbers, read twice

After the 12 blocks, one linear layer gives one number (a logit) per token, exactly as in GPT-2. Delphi then reads those same logits in two ways:

- the usual softmax says **which** token comes next;
- the exponentials of the logits, summed over all tokens, say **when** it comes.

::: draw id=output name=output wide
**From a token to "which" and "when".** The matrix $E$ is used twice, once to look up the token's embedding and once to score every possible next token.
:::

The diagram also shows something Delphi keeps from GPT-2: weight tying. The output layer reuses the token-embedding matrix. A token enters the model as its row $e_j$, and the logit for token $i$ is the dot product of the final state $h$ with that same row, $z_i = h\cdot e_i$. The paper's reasons are fewer parameters, and that input and output embeddings can be read the same way. I'd add one more: every row is trained as an output at every step, which should help rare diseases.

::: more A possible side effect of weight tying
The most direct path through the network scores "A then B" the same as "B then A", because $e_A\cdot e_B = e_B\cdot e_A$. Attention can break that symmetry. But the paper does find that the effect of A on B and the effect of B on A are often similar, and attributes it to the embedding space. It never trains an untied model, so we can't tell how much of that symmetry comes from the diseases and how much from the design.
:::

### How big, and which change matters?

The authors train the model at many sizes, and then take the changes out one at a time.

::: fig id=ablation src=paper-fig1ef alt="Left: validation loss against model size for several data fractions. Right: cross-entropy relative to an age and sex baseline for four model variants." credit="Paper, Fig. 1e and 1f" wide
**Left:** validation loss against model size; dot size is the share of the data used for training. **Right:** the ablation. The y-axis is the loss on disease tokens relative to a baseline that knows only age and sex, so below zero is better than the baseline.
:::

The size sweep says that about 2 million parameters is optimal for this dataset, and going bigger doesn't help. With 400,000 people, data is the limit, not the model.

The ablation is the more interesting half. A plain GPT of the same size (blue) is *worse* than simply knowing age and sex until the early thirties. Adding only the "no event" tokens (orange) closes most of the gap. The full model (red) is slightly better again. And removing the timing loss (green) barely changes how well it predicts *which* disease comes next.

So the filler tokens do most of the work for "which". What the timing part buys is something a plain GPT doesn't have at all: absolute rates. That part deserves its own section.

## The core idea: competing clocks

### One race

Picture one alarm clock for every possible next token: each of the 1,256 diagnoses, death, and "no event". Each clock $i$ rings after a random wait $T_i$, which follows an exponential distribution with rate $\lambda_i$. The rate is the exponential of the token's logit:

$$T_i\sim\mathrm{Exp}(\lambda_i),\qquad \lambda_i=e^{z_i},\qquad P(T_i>t)=e^{-\lambda_i t}$$

The last expression is the chance that clock $i$ is still silent at time $t$. A higher rate means it tends to ring sooner.

All the clocks start together at the current token. **The first one to ring decides the next token, and the time it takes to ring is the wait.** In symbols, $J=\arg\min_i T_i$ and $T^*=\min_i T_i$.

Suppose only three tokens can come next: "no event" with a rate of 0.20 per year, hypertension with 0.04, and diabetes with 0.01.

::: widget race id=race
**A race between three clocks, with rates I made up.** Each wait is drawn as $-\ln U/\lambda$ with $U$ uniform between 0 and 1. The black ticks and the grey outline are what the formulas below predict.
:::

The figure opens on one race. The hypertension clock rings first, after 1.4 years. So the next token is hypertension and the wait is 1.4 years, even though "no event" has five times its rate. That's chance.

Now press **Race again** a few times and watch the clocks. Most of the time "no event" wins, but not always, and the waits jump around a lot. Two details to notice:

- **We only ever observe the first ring.** The grey clocks would have rung later, but in a real record we never learn when. All we get is the winner and its time.
- **After each new token, everything restarts.** The model reads the longer history, computes new rates, and all the clocks start again from zero.

### Which token comes next

Press **+100**, and then **+1,000**. The bars stop jumping and settle on the black ticks, at 80%, 16% and 4%. Each clock wins in proportion to its share of the total rate:

$$P(J=j)=\frac{\lambda_j}{\Lambda}=\frac{e^{z_j}}{\sum_i e^{z_i}},\qquad \Lambda=\sum_i\lambda_i$$

Here the total rate is $\Lambda = 0.20+0.04+0.01 = 0.25$ per year, so "no event" gets 0.20/0.25 = 80%. And since the rates are exponentials of the logits, this is *exactly the softmax*. The usual next-token probability in any GPT can be read as a race between clocks. A normal GPT just never looks at the time.

### When it comes

Now look at the right side of the figure. The first ring of all the clocks behaves like a single clock that runs at the total rate:

$$T^*\sim\mathrm{Exp}(\Lambda),\qquad E[T^*]=\frac{1}{\Lambda}$$

So the average wait is 1/0.25 = 4 years. The histogram shows how wide that is. Short waits are the most common, and a wait of more than 10 years still happens about 8% of the time. For an exponential, the spread is as large as the mean. Keep this in mind for later: even a perfect model can't tell you *exactly* when the next diagnosis comes.

### Which and when are independent

This one is easy to miss. Tick **Split by wait** with a few thousand races on the board. The figure separates races that ended early from races that ended late, and the shares are the same in both. Knowing when the first ring happened tells you nothing about which clock it was.

That is why the joint probability splits neatly into a "which" part and a "when" part:

$$p(j,t)=\lambda_j e^{-\Lambda t}=\underbrace{\frac{\lambda_j}{\Lambda}}_{\text{which}}\cdot\underbrace{\Lambda e^{-\Lambda t}}_{\text{when}}$$

::: more Derivation: from single clocks to the joint density
Two facts about one clock with $T_i\sim\mathrm{Exp}(\lambda_i)$:

$$P(T_i>t)=e^{-\lambda_i t}\quad\text{(still silent at } t)\qquad P(t\le T_i<t+dt)=\lambda_i e^{-\lambda_i t}\,dt\quad\text{(rings in the window)}$$

"Clock $j$ rings first, in the window $[t,t+dt)$" means that clock $j$ rings in that window and every other clock is still silent at $t$. The clocks are independent, so we multiply, and the exponents add up to the total rate:

$$P(J=j,\ t\le T^*<t+dt)=\lambda_je^{-\lambda_jt}\,dt\cdot\prod_{i\ne j}e^{-\lambda_it}=\lambda_je^{-\Lambda t}\,dt$$

Divide by the width of the window and you have the joint density $p(j,t)=\lambda_je^{-\Lambda t}$.

**Which:** add up over all times.

$$P(J=j)=\int_0^\infty\lambda_je^{-\Lambda t}\,dt=\frac{\lambda_j}{\Lambda}$$

**When:** add up over all clocks. We can add, because two clocks never ring first together, and together they cover every way the first ring can land in the window.

$$\sum_j\lambda_je^{-\Lambda t}\,dt=\Lambda e^{-\Lambda t}\,dt\quad\Rightarrow\quad T^*\sim\mathrm{Exp}(\Lambda)$$

Multiply the two results and you get the joint density back. That is what independence means.
:::

### The loss

For each training example we know which token came next, $j$, and how long it took, $t^*$. Training maximises the joint density of that pair. The density is a product of two terms, so its negative log is a sum of two terms:

$$\mathcal{L}_{\text{CE}}=-\log\frac{e^{z_j}}{\Lambda}=-z_j+\log\Lambda\qquad\qquad \mathcal{L}_{\text{time}}=-\log\big(\Lambda e^{-\Lambda t^*}\big)=-\log\Lambda+\Lambda t^*$$

The first is the usual cross-entropy, the same as in any GPT. The second is the log-likelihood of the wait. Add them up, and $\log\Lambda$ cancels:

$$\mathcal{L}=\mathcal{L}_{\text{CE}}+\mathcal{L}_{\text{time}}=-z_j+\Lambda t^*$$

What is left is easy to read. Raise the rate of the token that did come. Pay for the total rate, for as long as nothing happened.

### Why both terms are needed

If cross-entropy already teaches the model which token comes next, why isn't it enough? Take one training example with the same three rates. Diabetes came next, after a wait of 2 years. Now multiply every rate by the same number.

::: widget loss id=loss
**One training example: diabetes after 2 years.** The slider multiplies all three rates by the same factor. Rates are made up.
:::

Drag the slider and watch the two curves. **Cross-entropy is flat.** Multiplying every rate by a constant is the same as adding a constant to every logit, and the softmax cancels it. The shares stay at 80%, 16% and 4% whether the average wait is six months or 32 years. A model trained only on cross-entropy can rank diseases against each other, and still have no idea how soon any of them will come.

**The timing loss has a minimum**, at the point where the average wait $1/\Lambda$ equals the 2 years that were observed. That is what pins down the overall level.

One example is of course not enough to learn from: it pushes the observed token's rate towards $1/t^*$ and every other rate towards zero. Over many examples with the same history, those pushes balance. If token $i$ came next $d_i$ times, and the waits add up to $T$, the best rate is

$$\hat\lambda_i=\frac{d_i}{T}$$

That is the number of events per unit of waiting time, the same estimate epidemiologists use for an incidence rate. The network's job is to produce it for histories that no two people share exactly.

So the outputs are absolute rates per day, not only a ranking. You can turn a rate into the probability of a disease within a year, $1-e^{-365.25\,\lambda}$, compare it with observed incidence, or sample from it. The one condition is the one we started with: a rate holds only until the next token.

### Where the paper's wording can mislead

These four points are easy to trip over if you read the Methods closely.

| In the paper | In the model and the code |
|---|---|
| The time prediction is described as "another output head" | There is one linear layer. Time comes from the same logits, through $\Lambda=\sum_i e^{z_i}$. The "Exp" box in Fig. 1c hides the sum. |
| The Methods describe the input as pairs of the next token and the time to it | Those are the training *targets*. The network reads (token, absolute age). The wait is computed inside the loss, as next age minus current age. |
| The Methods call 1/365 the lowest frequency of the age encoding | It is the *highest* (a period of 6.3 years). The lowest has a period of about 54,000 years. |
| The loss is written as the exact likelihood above | The code also adds a small constant to both the observed and the expected wait (0.1 day in the demo config). Very close, but not exact. |

## How good are the predictions?

The paper reports three headline AUCs: 0.76, 0.69 and 0.67. It is tempting to line them up and say that performance drops from 0.76 to 0.67 in Denmark. That would be wrong, because they answer different questions.

As a reminder, the AUC is the chance that a random person who gets the disease (a case) was given a higher rate than a random person who doesn't (a control). 0.5 is a coin flip.

| Test | Who | When the rate is read | What counts as a case | Mean AUC |
|---|---|---|---|---|
| Next event | 100,639 held-out UK Biobank participants | at the record just before the diagnosis | that diagnosis | 0.76 |
| UK longitudinal | 471,057 UK Biobank participants, most of them seen in training | 1 July 2020, for everyone | first diagnosed July 2021 to July 2022 | 0.69 |
| Danish longitudinal | 1.93 million residents of Denmark, none seen in training | 1 January 2016, for everyone | first diagnosed in 2017 | 0.67 |

The fair comparison for transfer to a new country is 0.69 against 0.67. Now each test in turn.

### Test 1: the next event

The paper calls this the non-longitudinal evaluation. For each disease, take everyone who has it, and split them by sex and by 5-year bracket of age at diagnosis. For each of these cases, read the model's rate for that disease at the record *just before* the diagnosis. Then add age-matched controls to each bracket: people who never get the disease, with the rate read at one random record within the bracket. Compute an AUC per bracket, average, and that is one AUC per disease.

::: draw id=nextevent name=nextevent wide
**An example for Alzheimer's disease, in men aged 70 to 75.** The case is diagnosed at 72.4, and the rate is read at the record just before: an unspecified dementia code, three months earlier. The control never gets Alzheimer's, and the rate is read at a random record in the same bracket. Records are made up.
:::

The model doesn't need Alzheimer's to be its top prediction. It only has to rank cases above controls. And since everyone in a bracket has a similar age and the same sex, it gets no credit for knowing that older people are sicker.

Before the AUC itself, it helps to look at the raw rates.

::: fig id=rates src=paper-fig2a alt="Predicted rates against age for ten diagnoses including death, with observed incidence curves" credit="Paper, Fig. 2a" wide
**Predicted rates across age.** Each dot is the rate predicted at one record of one person; dark dots are the predictions made just before that diagnosis. The coloured lines are the observed incidence by age and sex. The black staircase follows one selected person.
:::

The predictions follow the incidence curves, so the model has learned the age and sex pattern. The interesting part is the *spread around the curve*. The curve is an average over the population, not each person's true risk. If the model gives almost everyone the average, as for asthma, it can be well calibrated and still not tell us who is at higher risk. For septicaemia and death the spread is wide, so the history really separates people. The AUC tells us whether it separates them correctly.

::: fig id=auc src=paper-fig2be alt="AUC by number of occurrences, by ICD-10 chapter, by sex, and by time gap" credit="Paper, Fig. 2b to 2e" wide
**AUC across diseases.** From left to right: each disease against how often it occurs, by ICD-10 chapter, by sex, and by the gap between prediction and diagnosis.
:::

Across all diseases with enough cases, 906 in men and 957 in women, the average AUC is about **0.76**. It is above 0.5 for 97% of them, and 0.97 for death. Performance is fairly even across chapters and between men and women. Rare diseases, on the left of the first panel, scatter much more, as you'd expect with few cases.

#### Leaving a gap

The authors know that part of the 0.76 comes from what happens just before a diagnosis: an acute illness, or a vague code that is refined a few weeks later. In the example above, F03 (unspecified dementia) comes three months before G30 (Alzheimer's), so it is a strong hint. So they repeat the test with a gap. The case's rate is read at its last record at least $N$ months before the diagnosis, and the controls' in the same way.

::: draw id=gap name=gap wide
**The same case with a 10-year gap.** The dementia code no longer helps, because the rate is now read at 59.8.
:::

With a 10-year gap the AUC is about 0.70 (last panel of {fig:auc}). So a lot of the signal holds up over a long horizon. Two things to keep in mind. The real gap varies by person, because the model only predicts at existing records. And it is still the rate at that earlier moment, used for ranking. It is not a 10-year probability.

#### Calibration

The AUC is only about ranking. Because the model outputs absolute rates, we can also ask whether the numbers themselves are right.

::: fig id=calib src=paper-ed3a alt="Observed against predicted rate for nine diseases and death" credit="Paper, Extended Data Fig. 3a" wide
**Is the rate right?** Each panel is a disease, and each line is one age group and sex. Predictions are grouped into bins: the x-axis is the average predicted rate in a bin, the y-axis the observed rate for the same people. On the dashed diagonal, predicted equals observed.
:::

The lines sit close to the diagonal. The same check can be done for time.

::: fig id=timing src=paper-fig1g alt="Observed days to next token against expected days" credit="Paper, Fig. 1g" small
**Is the timing right?** Each grey dot is one prediction: the expected days to the next token, $1/\Lambda$, against the days it actually took. The blue line is the average.
:::

The average follows the diagonal, and single waits scatter over several orders of magnitude. That is not a failure. It is what the histogram in {fig:race} looks like when you draw from it many times. This plot checks the time scale, not the timing of any single diagnosis.

::: more What the evaluation script does, exactly
The Methods leave a few details open. This is what [`evaluate_auc.py`](https://github.com/gerstung-lab/delphi/blob/main/evaluate_auc.py) does.

- One forward pass gives logits at every position of each validation record. Only the first 81 real records of a person enter, plus random "no event" tokens.
- **Cases:** every position whose next token is the disease. **Controls:** every position of people who never have it.
- The input record is the last one before (event age minus an offset). The offset is 0.1 day by default, and $N$ months for the gap analysis. No token is inserted at exactly the offset, which is why the real gap varies.
- The score is the raw logit. Turning it into a probability wouldn't change the ranking.
- The Methods bracket people by age at diagnosis, from 50 to 80. The public code brackets by the age of the input record, and its default starts at 40, as do several figure captions. Without a gap, the two bracketing rules almost coincide.
- Each person contributes at most one entry per bracket. Brackets with fewer than two cases or controls are skipped.
:::

### Test 2: the UK longitudinal test

The next-event test reads each case at a moment chosen by its outcome. In real use you don't have that luxury. You stand at some date and look forward. So the authors also run a test that does exactly this.

They pick one date, 1 July 2020. For everyone alive and aged 50 to 80 on that date, the model predicts each disease's rate from all the records up to then. Then they skip a year, and look at who gets a first diagnosis between July 2021 and July 2022. Those are the cases. Everyone else is a control.

::: draw id=uk name=uk wide
**Everyone is read on the same day.** The paper doesn't say which token is used at the cut-off. A "no event" token there, as I've drawn it, would give everyone the same date. Records are made up.
:::

There is one AUC per disease, over everyone aged 50 to 80 with no age brackets, and the mean over diseases with at least 25 cases is **0.69**. Without brackets, knowing someone's age already helps. So the number needs a baseline: give everyone the average rate for their age and sex, and see what that scores.

::: fig id=ukres src=paper-s4a alt="AUC per disease by chapter, and the difference to an age and sex baseline" credit="Paper, Supplementary Fig. 4a" wide
**Top:** AUC per disease, coloured by ICD-10 chapter. **Bottom:** Delphi minus the age and sex baseline. Go by the colours for chapters V to IX: their labels look shifted by one in the original. The large red group marked "Ear Diseases" has the colour of circulatory diseases in the paper's other figures.
:::

The difference is above zero for most diseases, so the history adds information on top of age and sex.

One caution. The people in this test include the training participants. Their records before 2020 were used for training; what happened to them after 2020 was not. So this tests **the future, not new people**. New people come with the Danish data.

#### Against existing tools

On the same test, the authors compare Delphi with established tools for three outcomes.

::: fig id=tools src=paper-fig2f alt="ROC curves for death, dementia and cardiovascular disease against existing risk scores" credit="Paper, Fig. 2f" wide
**Delphi against single-purpose tools**, on the same people and the same outcome window. "Transformer" is an encoder the authors trained themselves on Delphi's tokens, and Llama 3.1 is a prompted language model.
:::

- **Death:** 0.81, ahead of the comorbidity indices Charlson (0.73) and Elixhauser (0.71).
- **Dementia:** 0.82, on par with the UK Biobank dementia risk score (0.81).
- **Cardiovascular disease:** 0.70, on par with QRISK3 (0.71) and the other clinical equations (0.69).

So the honest summary is: best for death, on par for dementia and cardiovascular disease, while being one model for all diseases. Note that death is 0.81 here, against 0.97 in the next-event test. Same disease, different question.

::: more What each comparison model is
| Model | How it works | Inputs | Built for |
|---|---|---|---|
| Charlson | Points index: about 17 to 19 conditions with fixed weights, summed | the same ICD-10 codes as Delphi | mortality |
| Elixhauser | Points index over about 30 conditions | the same ICD-10 codes as Delphi | hospital outcomes |
| UKBDRS | Regression score turned into a risk | age, sex, education, deprivation, family history, several conditions | long-term dementia risk |
| QRISK3 | Cox regression | clinical risk factors incl. blood pressure, cholesterol, BMI, smoking | CVD, 10 years |
| SCORE2 | Survival regression, recalibrated to European regions | age, sex, smoking, blood pressure, cholesterol | CVD, 10 years |
| PREVENT | Survival regression | clinical risk factors incl. labs and kidney function | CVD, 10 years |
| Framingham | Cox regression, 2008 version | age, sex, cholesterol, blood pressure, smoking, diabetes | CVD, 10 years |
| AutoPrognosis 2.0 | AutoML: searches imputation methods and models, then ensembles | clinical covariates, fitted on 2014 data | fitted for this task |
| Transformer | Encoder classifier, 2 layers | Delphi's tokens plus age bins | 2-year outcome |
| Llama 3.1 (8B) | Prompted with one worked example | age, sex, lifestyle, past ICD-10 codes | 5-year risk |

Several of these were built for 10-year risk and are tested here on a one-year window. That matters for calibration. It matters less for ranking, because a Cox-type score ranks people the same way at any horizon.
:::

### Test 3: Denmark

Next, the external test. The authors take the UK model as it is, with no retraining, and apply it to Danish national registries. The design is the same as in the UK: predict at a cut-off, skip a year, look at the year after. What changes is the data.

| Same as the UK longitudinal test | Different |
|---|---|
| Weights trained on UK Biobank, no adjustment | 1.93 million people, none seen in training |
| Predict at a cut-off (1 January 2016), skip a year, one-year outcome window | Hospital diagnoses since 1977 and causes of death; no GP or self-reported records |
| Ages 50 to 80, diseases with at least 25 cases (796 here) | No BMI, smoking or alcohol tokens |
| Compared with an age and sex baseline from local data | Older diagnoses converted from ICD-8; codes missing in UK Biobank dropped |

So this is a real test of transfer, to a different population and a different way of recording disease.

::: figs id=dk src=paper-fig5a,paper-s9b alt="AUC per disease, UK against Denmark|Gain over the age and sex baseline, UK against Denmark" credit="Paper, Fig. 5a and Supplementary Fig. 9b" split=48,52 col
**Left:** AUC per disease, UK longitudinal test against Denmark. **Right:** the gain over each country's own age and sex baseline.
:::

The mean AUC is **0.67**, against 0.69 in the UK. Diseases that are easy to predict in the UK are mostly easy in Denmark too, with a correlation of 0.76. And the gain over the local baseline is of similar size in both countries. So the signal from the history transfers, not just age and sex.

::: more Calibration in Denmark is less good
::: fig id=dkcal src=paper-ed3b alt="Observed against predicted rate in Denmark by ICD-10 chapter" credit="Paper, Extended Data Fig. 3b" wide
Each line is one disease: tenths of the population by predicted rate, against the observed rate in Denmark.
:::

Many lines are flatter than the diagonal. People with low predicted rates get the disease more often than predicted, and people with high predicted rates less often. That is a calibration slope below one, which is typical when a model moves to a new population. The paper shows this figure but doesn't comment on it, so this is my reading. Possible reasons are the hospital-only registry, different incidence, and the missing lifestyle tokens.
:::

### Against blood tests and genetics

Delphi only sees diagnosis codes and a few lifestyle tokens. How does it compare with the measurements clinicians actually use? For this, the authors go back to the validation participants, and make one prediction per person at their UK Biobank recruitment visit. A case is someone diagnosed within the next five years.

::: draw id=recruit name=recruit wide
**One prediction per person, at the recruitment visit.** Delphi uses all records before the visit. Biomarkers and genetic risk scores (PRS) come from the blood sample taken at the visit. Records are made up.
:::

First, single clinical markers, where the measured value itself is the risk score.

::: fig id=markers src=paper-ed4a alt="ROC curves for diabetes, anaemia and chronic liver disease against blood markers" credit="Paper, Extended Data Fig. 4a" wide
**Delphi against single markers.** A1c is HbA1c, the average blood sugar over the past two to three months. MCV is the average size of red blood cells. "Mod" is a regression on seven liver markers.
:::

For diabetes, HbA1c on its own beats Delphi clearly, 0.84 against 0.75. That makes sense, because HbA1c is how diabetes is diagnosed. For anaemia, Delphi beats haemoglobin and MCV, and for liver disease it is on par with the marker model. One caveat: Delphi's inputs include age and sex, and a single marker doesn't, so this comparison slightly favours Delphi.

The second comparison fixes that. Every model is a simple linear one that knows age and sex. On top of that it gets genetic scores or 57 biomarkers, Delphi's logit, or both.

::: fig id=linear src=paper-ed5 alt="Bar charts of AUC for models with age and sex, genetic scores or biomarkers, Delphi, and combinations" credit="Paper, Extended Data Fig. 5a and 5b" wide
**What each source adds.** Left: polygenic risk scores. Right: blood biomarkers. The AUC is computed within age and sex groups, so the "Age & Sex" bars sit near 0.5.
:::

Adding genetics or biomarkers to Delphi raises the AUC for several diseases. Type 1 diabetes goes from about 0.80 to 0.93 with biomarkers, and breast cancer from about 0.50 to 0.62 with genetics. The authors' own conclusion is that biomarkers can't be replaced for some diseases, and that future versions should take in more than health records.

## Sampling a future

So far, every test read a rate at one moment. But a rate only holds until the next record. Over 20 years you can't simply stretch it, because every new diagnosis changes all the later rates, and death stops everything. So the authors run the model forward.

Each step is one race from {fig:race}. Every token draws its own waiting time,

$$T_i=-\frac{\ln U_i}{\lambda_i},\qquad U_i\sim\mathrm{Uniform}(0,1)$$

The earliest one wins, and that token is added to the history at that age. Then the model reads the new history, and does it again, until death or age 80. Sex, lifestyle and diseases the person already has are never sampled. "No event" tokens can be.

::: more Why −ln U / λ gives the right waiting time
We want a random wait whose chance of being longer than $t$ is $e^{-\lambda_i t}$. Check the formula:

$$P(T_i>t)=P(-\ln U_i>\lambda_i t)=P(U_i<e^{-\lambda_i t})=e^{-\lambda_i t}$$

The last step holds because a uniform number is below $x$ with probability $x$. In the code this is one line: draw a uniform number per token, take minus its log times $e^{-z_i}$, and keep the minimum.
:::

They do this twice. First **from age 60**: for 63,622 validation participants with records both before and after 60, everything up to 60 goes in, and one future per person is drawn. That future can be compared with what really happened to the same person. Second, **from birth**, starting with only the sex token, which gives fully synthetic lives.

::: draw id=future name=future wide
**One simulated future against the real one.** Dashed tokens are sampled. Here the simulation gets the diabetes, but at a different age. It adds a heart attack and a death, and misses the COPD. Records are made up.
:::

### Populations: yes

For each disease, take its average yearly rate over ages 70 to 75, once in the simulated futures and once in the real ones.

::: figs id=pop src=paper-fig3b,paper-fig3e alt="Simulated against observed disease rates, sampled from age 60|The same, sampled from birth" credit="Paper, Fig. 3b and 3e" split=62,38 wide
**Simulated against observed rates at ages 70 to 75.** Each dot is one disease, on log scales. Left: simulated from age 60. Right: simulated from birth.
:::

The dots sit on the diagonal across four orders of magnitude. After 10 to 15 years of the model feeding on its own samples, or 70 years when starting from birth, the population rates don't drift.

But be careful with what this shows. Population rates by age and sex would be matched by *any* well-calibrated sampler, even one that ignores the history completely. So it shows that sampling is stable. It doesn't show that the diseases land on the right people.

### Individuals: barely

Now per person. For each year of simulation, what fraction of the sampled diagnoses were correct for that person?

::: figs id=indiv src=paper-fig3c,paper-s5d alt="Fraction of correctly predicted diagnoses by year of simulation|Histogram of matching diagnoses per person" credit="Paper, Fig. 3c and Supplementary Fig. 5d" split=50,50 col
**Left:** the share of simulated diagnoses that were correct, by year of simulation. **Right:** how many diagnoses a person's simulated and real futures have in common.
:::

In the first year, 17% of the sampled diagnoses are correct, against 12% for a baseline that knows only age and sex. By year 19 it is 14% against 13%, so most of the advantage is gone. Over the whole simulation, most people share zero to two diagnoses with their simulated selves, and the baseline looks almost the same.

The authors say it themselves: chance plays a large role in any one person's future. One simulated future is one possible trajectory, not a forecast.

This also follows from the clocks. Even with perfect rates, the winner and the wait are random draws.

### Subgroups: roughly

Next, they split the same simulations by people's real lifestyle records, high against low. For each disease, the rate in the high group is divided by the rate in the low group.

::: fig id=sub src=paper-fig3d alt="Observed against simulated fold change for smoking, alcohol and BMI" credit="Paper, Fig. 3d" wide
**Fold change between high and low groups at ages 70 to 75**, simulated against observed, for smoking, alcohol and BMI. Each dot is one disease, sized by the number of people.
:::

The authors describe these differences as well predicted. They don't report a correlation, and the clouds are wide, especially for alcohol.

::: more Risk groups over 20 years
::: fig id=riskgroups src=paper-ed6d alt="Cumulative incidence from 60 to 80 by predicted risk group, simulated and observed" credit="Paper, Extended Data Fig. 6d" wide
People grouped by predicted risk at 60 (top 1%, middle, bottom 5%). Cumulative incidence up to age 80, simulated in orange and observed in blue.
:::

The groups separate by one to two orders of magnitude in both the simulated and the observed data. For septicaemia (A41) and type 1 diabetes (E10), the simulated curve of the top group sits below the observed one.
:::

### Training on synthetic lives

The simulations from birth have a practical use. If synthetic lives could replace personal data for training, data could be shared with less privacy risk. That needs two things: a model can learn from them, and they are not copies of real people.

::: figs id=synth src=paper-fig3f,paper-s6e alt="AUC of models trained on real and on synthetic data|Similarity to the closest real trajectory by length" credit="Paper, Fig. 3f and Supplementary Fig. 6e" split=26,74 col
**Left:** AUC on real validation data, after training on real (UKB) or synthetic (Simulation) lives. **Right:** overlap with the closest real person, by length of the trajectory.
:::

**Learning.** They sample 400,000 synthetic lives, about the size of the real training set, and train a fresh Delphi on them. That model never sees a real record. On real validation data it reaches an AUC of 0.74, about three points below the original.

**Copying.** They take 2,048 random trajectories, and for each one they search a whole real dataset for the person who shares the most of its tokens. Synthetic lives are no closer to the training set than to the validation set, which the generator never saw. Real people are about as close to each other. This is good evidence, but it is a nearest-neighbour check and not a formal privacy guarantee.

## What the model learned

### One person

The authors use SHAP to explain single predictions. The idea: take a person's history, hide some of the earlier tokens, and see how the prediction changes. Do this for many combinations of hidden tokens, and give each token its average effect.

::: fig id=shap src=paper-fig4b alt="Two waterfall charts of token contributions, for pancreatic cancer and for mortality" credit="Paper, Fig. 4b" col
**Two people, explained.** Each bar is one token's share of the prediction, as a fold change. Red raises the rate and blue lowers it. Top: a pancreatic cancer rate. Bottom: another person's death rate.
:::

The shares multiply. In the top example, 4.16 × 1.85 × 1.88 × … gives about 19: this person's rate of pancreatic cancer, just before the diagnosis, is 19 times the reference. Most of the rise comes from earlier digestive diagnoses, such as indigestion and diseases of the liver, biliary tract and pancreas. In the bottom example the death rate is 93,000 times the reference, and pancreatic cancer alone multiplies it by 168.

::: more How SHAP is computed here
- **Hiding a token** means replacing it with "no event" at the same age. Sex is flipped to the opposite sex.
- **The reference** is the prediction with every token hidden. It is a real model output, scaled to one in the figure.
- **The combinations** are not all possible subsets, which would be far too many. The method masks nested groups of tokens, like the branches of a tree.
- **The shares add up on the logit scale.** Since a logit is a log rate, they multiply on the rate scale:

$$\ln\lambda_{\text{full}}-\ln\lambda_{\text{hidden}}=\sum_i\phi_i\quad\Rightarrow\quad\frac{\lambda_{\text{full}}}{\lambda_{\text{hidden}}}=\prod_i e^{\phi_i}$$

A share is an average effect. It is not the token's effect on its own, and not the change you get by removing only that token. "29 other features" are the remaining tokens combined into one bar.
:::

### How long a diagnosis matters

The same share can be followed over time. Take everyone in the validation set with breast cancer, compute how much that one token multiplies their predicted death rate, and plot it against the years since the diagnosis.

::: fig id=time src=paper-fig4d alt="Mortality fold change against time after diagnosis for four diseases" credit="Paper, Fig. 4d" col
**How much one diagnosis raises the predicted death rate, against years since that diagnosis.** Each dot is one person, and the line is the trend.
:::

Breast cancer stays at around ten-fold for ten years. Pancreatic cancer starts at several hundred-fold and falls. Septicaemia is high at first, and back near one within about five years. Depression stays at around two-fold. The authors compare this with a classical, non-parametric estimate of the hazard ratio over time, and report that the two agree.

These are associations, and the authors explicitly warn against reading them as causes.

## Biases it learned too

UK Biobank has quirks of its own, and the model learns them along with the medicine. The authors look into this openly, and two of these biases are worth understanding in detail.

### Nobody dies before recruitment

UK Biobank recruited living people, mostly aged 40 to 70. So nobody in it died before recruitment, and the model learns exactly that.

::: fig id=immortal src=paper-fig5b alt="Mortality by age for national statistics, UK Biobank and Delphi" credit="Paper, Fig. 5b" col
**Yearly mortality by age.** Green is the national estimate (ONS), blue is UK Biobank, orange is Delphi-2M. The grey area is the missing deaths.
:::

Delphi follows UK Biobank: near zero before 40, and far below the national estimate for a long time after. Diseases with high mortality, such as cancers, are affected indirectly too, because only survivors were recruited.

There is a second, more subtle effect. Deaths start to appear at recruitment, which is also when BMI, smoking and alcohol are recorded. So the model could learn that people only die *after a lifestyle token appears*. To break that link, the authors shift the lifestyle tokens in time at random, from 20 years before recruitment to 40 years after. They note that this probably also weakens the real effect of smoking, alcohol and BMI.

### A missing data source looks like good health

Diagnoses come from hospitals, GPs, self-report and registries, and not every source is available for every person and period.

::: fig id=source src=paper-fig5e alt="Change in predicted disease rate after another hospital record, against the share of the disease recorded in hospital" credit="Paper, Fig. 5e" col
**The more a disease is recorded only in hospital, the more its rate rises after any other hospital record.** Each dot is one disease.
:::

Diseases that are also recorded elsewhere barely move. Diseases recorded almost only in hospital go up about ten-fold once the person has *another* hospital diagnosis. Septicaemia is the authors' example: 93% of its diagnoses come from hospital records, and its predicted rate is 8 times higher in people with any other hospital data.

Why is this a bias, and not just comorbidity? Because part of it is created by how the data were collected. If someone's hospital records are missing, all of their hospital diagnoses vanish together, and the person looks healthy. The model learns that one hospital token means that more hospital tokens can appear, whether or not the diseases are related. Some of it will be real, since any hospital stay also signals poorer health. The paper doesn't separate the two, so we don't know how large the artefact is. It also matters for transfer: in Denmark, every diagnosis comes from a hospital.

::: more Ethnicity and deprivation
Neither is an input to the model. The authors only use them to split the validation set afterwards.

::: fig id=groups src=paper-ed10ad alt="Predicted rates and recorded diagnoses by ethnicity and deprivation" credit="Paper, Extended Data Fig. 10a to 10d" col
Top: predicted disease rates by ethnic group and by deprivation. Bottom: recorded diagnoses per year of age.
:::

Predicted rates are lower for White participants and rise with deprivation. The recorded diagnoses show the same pattern, so the model reproduces the differences in the data.

::: fig id=groupauc src=paper-ed10ef alt="AUC by ethnic group and by deprivation for ten diseases" credit="Paper, Extended Data Fig. 10e and 10f" col
AUC within each group, for ten diseases. Grey dots are single age and sex brackets.
:::

Within groups, the AUCs are mostly similar, and most differences are within the uncertainty. The catch is size. The smallest groups have a few hundred people (297 Chinese participants, 755 in the most deprived group), so the intervals are wide, and many diseases have too few cases to test at all.
:::

## The authors' view

- **Accuracy** matches existing single-disease tools for most diseases, and holds up in Denmark without retraining.
- **Simulations** can estimate the burden of disease in populations and subgroups for up to 20 years, but not one person's future. Synthetic lives could stand in for personal data.
- **The explanations** show associations, such as cancers raising mortality for years. They are not causes.
- **The biases** of UK Biobank are learned too. So the model should add to clinical tools, not replace them.
- **Next**, they want to add prescriptions, blood tests, imaging and wearables, and see uses in screening and healthcare planning.

## What I think

### Caveats

**The headline 0.76 is likely optimistic**, for three reasons. The case's rate is read just before the diagnosis, often right after a closely related record. Controls exclude anyone who is *ever* diagnosed, so people who are about to get the disease never count against the model. And the same 20% of people was used to tune the hyperparameters, although the authors say that other settings give similar results.

What would a fairer design look like? One option from survival analysis is a **risk set**. Compare each case with everyone who is still undiagnosed at that age, including people diagnosed later, and read everyone's rate at the same age.

::: draw id=riskset name=riskset wide
**Who counts as a control?** Person C will be diagnosed at 77. In the paper's next-event test, C is never a control. In a risk set, C counts as a control at 72.4, because at that age C had not been diagnosed yet.
:::

This is known as an incident/dynamic time-dependent AUC ([Heagerty and Zheng, 2005](https://pubmed.ncbi.nlm.nih.gov/15737082/)). The UK longitudinal test, where everyone is read on one date, is closer to this design, and it gave 0.69.

**The comparison with existing tools has a home advantage.** Delphi is trained on UK Biobank, while most clinical scores use published equations from other cohorts. Against the comparators that were fitted to UK Biobank (the dementia score, AutoPrognosis and the authors' own transformer) the gap is only one to three AUC points.

**The population-level match of the simulations is expected.** Any well-calibrated sampler would give it. The gain for individuals is small, and mostly gone after 19 years.

**Only first occurrences are modelled.** There is no relapse, remission, readmission, severity or treatment.

**Several numbers don't agree** between the text, the figures and the code. This matters if you try to reproduce something:

| What | One place | Another place |
|---|---|---|
| People simulated from age 60 | 63,662 (main text) | 63,622 (Fig. 3 caption) |
| Age brackets for the AUC | 50 to 80 (Methods) | 40 to 80 (captions, code default) |
| Effect of pancreatic cancer on mortality | almost ten-thousand-fold (main text) | 168-fold (Fig. 4b) |
| Labels in Supplementary Fig. 4a | chapters V to IX in shifted order | the order of the colours in Fig. 2 |
| Share of correct simulated diagnoses (Fig. 3c) | reported | how a match is counted is never defined |

### What I'd take from it

The idea I like most is the competing exponentials. A normal language model predicts which token comes next, but not when. Here the same logits give both, so the model learns the gaps between events, and nobody has to choose a daily, weekly or monthly grid. If you want a prediction at a specific time, you add a "no event" token there and read the rates.

And it adds no new parameters, only one extra term in the loss.

Two questions I'd like to see answered:

- Would the model trained only on synthetic lives hold up in Denmark, or does it carry UK Biobank's quirks with it?
- Could synthetic lives from a model trained on a large cohort help train models for a small one, where the real data can't be shared? Sampling more data from a model trained on the *same* small cohort can't add information. Help can only come from a generator that has seen more.

## Reference

Shmatko, A., Jung, A. W., Gaurav, K., Brunak, S., Mortensen, L. H., Birney, E., Fitzgerald, T. & Gerstung, M. Learning the natural history of human disease with generative transformers. *Nature* 647, 248–256 (2025). [doi:10.1038/s41586-025-09529-3](https://doi.org/10.1038/s41586-025-09529-3). Code: [gerstung-lab/delphi](https://github.com/gerstung-lab/delphi).

Figures marked "Paper" are cropped from the article, published under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/), and from its supplementary information. All other diagrams are mine.
