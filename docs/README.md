# Lessons

Five lessons that follow a question through the program, from the file you upload to the answer you read. Each one explains a step, shows the code that does it, and ends with exercises.

You need to know a little programming. You do not need to know anything about machine learning, and the [glossary](glossary.md) has the words that are not everyday English.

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

## How to follow them

Read them in the app if you can: start the server and press **Lessons**. There, some of the figures are alive. You can move the sliders and rewrite the examples, and where a figure shows a step of the program, the result comes from the program's own file. No model is called, so you can play as long as you like for free. On GitHub you find a picture in their place.

A lesson takes between half an hour and an hour with its exercises. If you are teaching, one lesson per session works, with a last session for the groups to present a benchmark on documents of their own.

The exercises that change the code are meant to break it. Run `npm test` afterwards and read which test complains and why. To go back, use `git restore .`
