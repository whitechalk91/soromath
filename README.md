<h1><a id="title" href="https://warpromo.github.io/soromath/" target="_blank">soromath</a></h1>
<img src="./images/example.png"></img>
<img src="./images/example2.png"></img>
<img src="./images/example3.png"></img>
<h1><a id="title" href="https://warpromo.github.io/soromath/" target="_blank">https://warpromo.github.io/soromath/</a></h1>
<h1>In soromath, you practice your mental math</h1>
<h1>There are many things to customize, such as different modes, flash anzan, and even a voice-mode.</h1>
<h1><b>Made using HTML + Javascript + CSS</b></h1>

## Prime factorization practice

Open `index.html` in a browser, choose **mode**, select **prime factorization**,
and deselect **addition** to practice only factoring. Solve the starting `12 =`
problem to begin the test; this warm-up does not count toward your score.

Enter only prime factors, in any order, then press **Enter**. For example, 12
accepts `2*2*3`, `3 × 2 × 2`, or `2^2*3`. You can also use `x` or `·` to
multiply. Composite factors such as `4*3` are rejected. For a prime number such
as 13, enter `13`.

- **Easy:** numbers from 2 to 100.
- **Medium:** numbers from 2 to 1,000.
- **Hard:** numbers from 2 to 10,000.
- **Custom:** set a number range using the gear beside the mode (2 to 1,000,000).

The mode uses the existing timer, problem-count sessions, voice mode, scores,
live corrections, and end-of-test answer review. Select multiple modes to mix
factoring with other exercises. Settings are saved in the browser.

## Times tables from 1 to 25

Choose **mode** to find separate categories named **1 times table**, **2 times
table**, and so on through **25 times table**. Open the gear beside a table to
choose **×10 (1–10)** or **×25 (1–25)**, and **Multiplication (×)** or
**Division (÷)**. Each table remembers its own choices in the browser.

For example, the 11 table through ×10 practices `11 × 1` through `11 × 10`.
Switching it to division practices `11 ÷ 11` through `110 ÷ 11`, with whole-number
answers from 1 to 10. Deselect other modes to practice one table, or select
several tables to mix them, including different operations and ranges.

Answer the starting multiplication by 1 (or division of the table number by
itself) to begin the session. This warm-up does not count toward your score.
Changing a selected table's settings restarts the current practice session.
The tables use the existing timer, problem-count sessions, voice mode, answer
review, and Personal Stats categories. Easy, medium, and hard do not change
your table range or operation. Existing settings default to multiplication
through ×25.

## Problem calculations and targeted practice

Open **Focus / Problem calculations** for regular practice shortcuts: easy
addition, multiplication tables 1–25, division facts from tables 1–10, squares
from 1² to 25², Nth Roots, prime factorization, and the 12 times table. Nth Roots
and prime factorization use your current settings; individual tables retain their
×10 / ×25 range choices.

The app records response time and correctness for new regular attempts. Each
calculation is reviewed after five attempts, then after each further batch of
five. The list stays unchanged during a partial batch. Commuted addition facts
share progress, while different modes and settings have separate baselines.

The default speed threshold is 1.5 standard deviations above the average for
other calculations in the same section and settings, with a minimum gap of
0.3 seconds. The comparison needs ten correct answers from at least three other
calculations. You can choose 1, 1.5, or 2 deviations. Two mistakes or timeouts in
five attempts also flag a calculation. Results show response times, accuracy,
estimated extra time, and progress toward the next review.

Choose **Practice problem calculations** for the whole list, or **Practice** on
an individual row. Targeted practice replays the saved calculations using their
normal answer rules. It does not update the problem list or regular Personal
Stats. Use **Return to regular practice** for the next five-attempt reassessment.
Warm-ups and voice practice are excluded; hidden-tab time is paused. Recent
progress is saved in this browser. Old session history has no per-question
timing, so individual calculation tracking begins with new answers.

## Verbal Reasoning Academy — Level 1: Language Precision

Open **Verbal / Verbal Reasoning Academy** in the navigation. This update adds the
five supplied Level 1 modules as a separate academy; the existing GMAT and Memory
exercises remain available.

1. **Reading Accuracy:** match identical sentences, identify omitted and
   substituted words, and distinguish changed wording from changed meaning.
   After answering, word differences are highlighted. Sentences grow longer
   across the three practice stages.
2. **Quantifiers:** translate quantity language into expressions and expressions
   back into sentences, including all, some, none, and inclusive boundaries.
   Variables and finite group sizes are stated explicitly, and mathematically
   equivalent distractors are excluded.
3. **Negation:** negate all, some, none, exact counts, inequalities, and both.
   Questions distinguish a logical negation from a stronger opposite statement.
4. **Compound Statements:** use the four-person, two-licence table to select all
   matching people. Feedback identifies correct, missed, and extra people,
   including “not both” versus “does not lack both.”
5. **Complex Negation:** unpack quantities and multiple layers of NOT, including
   counting failures and held versus missing licences. Explanations show the
   transformations step by step.

Each module has a worked lesson and three selectable stages, with randomized
20-question sessions. Score at least 17/20 (85%) at each stage to mark a module
mastered; the next unfinished stage is recommended. This is a training checkpoint,
not a standardized assessment. Sessions have no time limit or speed requirement.
Accuracy, average response time, streaks, stage scores, and progress are saved
under `soromath.verbal-academy.v1`, separately from other app history. Navigation,
hidden pages, and answer-review time do not inflate the next answer's timing.
Reloading restores the exact question, choice order, selection, and feedback.
Completed sessions include a review of incorrect answers. Practice remains usable
if browser storage is blocked or full, with an unsaved-progress notice.

This release implements the supplied five Level 1 modules. The remaining 25
modules in the proposed six-level academy await their curriculum outlines.

## GMAT reasoning: modules 1–4

Open **GMAT / GMAT reasoning** in the navigation bar. Each module has a separate
20-question session, accuracy, average answer time, streak, and saved progress.

**Module 1 — Language translation:** select one of four mathematical expressions.
Questions cover at least, at most, exactly, strict comparisons, held versus
missing qualifications, negation, double negation, group language, and basic
conditionals. Every question states its variable and domain. Distractors are
checked for mathematical equivalence so exactly one choice is correct.

**Module 2 — Interactive group selection:** independently select the first
qualification only, the second only, both, or neither. Check the answer to see
an explanation and a Venn diagram. Text and symbols distinguish correctly
selected, missed, extra, and unneeded regions; feedback lists missed and extra
groups explicitly. “Not both” includes Neither; “neither” means outside both.

**Module 3 — Formula selection:** choose one of five formulas for the requested
group, without doing arithmetic. `T` is the total, `A` and `B` are qualification
totals, and `I` is Both; `A` and `B` each include `I`. Questions distinguish
`A + B − I` (at least one), `A + B − 2I` (exactly one), `T − I` (not both), and
`T − A − B + I` (neither), including negated and missing-qualification wording.

**Module 4 — Numerical application:** use a randomized table of employee totals
and enter a whole-number answer. Totals are built from four nonnegative,
disjoint Venn regions so the overlap and total are always consistent. Feedback
shows the correct formula, numerical substitution, and result. The table and
entered answer are preserved on reload and included in incorrect-answer review.

All four modules keep separate progress and statistics. Existing Module 1 and 2
saves remain available when this update is installed.

Use **Next question** after reviewing feedback. After 20 answers, see the session
result and review incorrect answers. You can switch modules or reload without
losing progress. Time pauses while this view or the browser tab is hidden, and
review time is excluded. These modules save separately from arithmetic CPM,
Personal Stats, and the Focus calculation list. Opening GMAT resets an active
arithmetic session. A quick language and symbol guide is available below the
questions.

## Fundamental mathematical properties

Use the **a+b / Math properties** navigation button to review all ten rules:
commutative addition and multiplication, associative addition and multiplication,
the distributive property, additive and multiplicative identities, the zero
property, and additive and multiplicative inverses. Each row has a **Practice**
button, and **Practice all properties** starts a mixed session.

Fill in `?` and press **Enter**. For example, `3 + 5 = ? + 3` expects `5`,
`7 + ? = 0` expects `-7`, and `5 × ? = 1` expects `1/5` or `0.2`.
Equivalent fractions are accepted. Use an exact fraction for repeating decimals,
such as `1/3`. Zero is excluded from generated example numbers, so reciprocal
questions always have an answer.

Example numbers range from 1–9 on easy, 1–25 on medium, and 1–99 on hard. Custom
ranges support 1–999. The modes work with existing scores, answer review, voice
mode, mixed practice, and Personal Stats.

This fork is maintained at https://github.com/whitechalk91/soromath, based on
WarpRomo/soromath. The original license and attribution are preserved.

Run all checks with `node --test tests/*.test.cjs`.
