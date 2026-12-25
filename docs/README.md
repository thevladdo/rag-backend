# Lessons

Ten lessons that follow a question through the program, from the file you upload to the answer you read, and then try to break it. Each one explains a step, shows the code that does it, and ends with exercises.

You need to know a little programming. You do not need to know anything about machine learning, and the [glossary](glossary.md) has the words that are not everyday English.

0. [Why a model invents](0-why-models-invent.md)

   Playing the part of the model, one word at a time.

1. [Preparing documents](1-preparing-documents.md)

   Turning a file into pieces that still make sense when read alone.

2. [Searching](2-searching.md)

   Looking by meaning and by exact words, and merging two rankings without spoiling them.

3. [Contextual retrieval](3-contextual-retrieval.md)

   Giving back to a chunk what the cut took away, and deciding when that is worth paying for.

4. [Answering](4-answering.md)

   Choosing how much to search, writing the prompt, and checking what the model wrote.

5. [Measuring](5-measuring.md)

   Finding out if a change made things better, or if you were lucky.

6. [Among millions of chunks](6-among-millions.md)

   Finding the closest one without looking at all of them.

7. [Hostile documents](7-hostile-documents.md)

   What happens when a file gives orders to the model.

8. [When RAG is not needed](8-when-not-to-use-rag.md)

   Six cases, and a simpler answer for most of them.

9. [The fault lab](9-fault-lab.md)

   Eight broken programs. Find the part, and see it repaired.

## How to follow them

Read them [online](https://thevladdo.github.io/rag-backend/lessons/), with nothing to install, or in the app: start the server and press **Lessons**. There the figures are games. Most of them ask you to guess the result first, and your guesses end up in a **Notebook** that you can download. Where a game shows a step of the program, the result comes from the program's own file. No model is called, so you can play as long as you like for free. On GitHub you find a picture in their place.

A lesson takes between half an hour and an hour with its exercises. They can be read in order, or one at a time: the fault lab is the only one that needs those before it. If you teach, there is [a page for you](teaching.md), with a plan for each lesson and a grid for marking.

The exercises that change the code are meant to break it. Run `npm test` afterwards and read which test complains and why. To go back, use `git restore .`
