# 8. When RAG is not needed

Code: `full` and `direct` in [answer.js](../server/rag/answer.js)

After seven lessons on how to build one, here is a question to ask before starting: does this problem need a search? RAG brings in a cut, two indexes, a ranking and the mistakes of each. It earns its place when three things are true:

- The model does not know the answer, because it is private, recent or very specific.
- The documents are too many to send along every time.
- The answer sits in a few passages, and somebody will want to see them.

Take one away and something simpler usually works better. Six cases, four places to put them:

<!-- play: cases -->

![A card with a case and four boxes to sort it into](images/play-cases.webp)

## Everything in the prompt

If the documents fit, send them all. There is no search that can miss, so there is no search to tune. The limit is the room in the model and the price of reading everything at every question.

The example documents are about 14,000 tokens. The search sends the model 8 chunks of about 100 tokens each, so "Read it all" reads some seventeen times more. For a handful of questions nobody would notice. For thousands a day, somebody would.

Length has a second cost. [Liu and others](https://arxiv.org/abs/2307.03172) placed the useful passage at different points of a long prompt, and models used it worst when it was in the middle. Models have improved since 2023, and the experiment is easy to repeat on yours.

## A database

"How many", "which ones", "the average of": these questions need every row, and a search returns the most similar ones. Out of 900 contracts it brings back 8. The model adds up what it has in front of it and writes a figure that looks fine.

The place for these is a table and a query. A model can still help twice: once to pull the dates out of the contracts and fill the table, and once to turn the question into a query. The counting is done by the database.

## Just the model

Rewriting, translating, summarising a text you paste: everything needed is already in the message. In this project it is the `direct` strategy, and the router picks it for greetings.

It is also the wrong place for facts. [Lesson 0](0-why-models-invent.md) shows what comes out when a model has nothing to read.

## Training a model on your documents

It comes up in every discussion. Training further on your own examples, or fine-tuning, is a good way to teach a tone, a format or a task. For facts it is awkward: when a price changes you have to train again, you cannot ask which document an answer came from, and you cannot hide one document from one user. With RAG you replace a file.

## A list to run through

| Question | If the answer is yes |
| --- | --- |
| Do all the documents fit in a prompt, at a price you accept? | Send them all |
| Does the answer need every document or every row? | A database |
| Is everything needed already in the message? | Just the model |
| Are there ten questions in all, always the same? | A page with ten answers |
| None of these? | RAG, and the other lessons |

The fourth row costs nothing to run and never invents anything.

## Try it

1. Ask the same question with "One search" and with "Read it all". Compare the answer, the time and the number of passages.
2. Ask "How many forms does the Registry have?" with one search. Then count them in [registry-forms-catalogue.md](../eval/docs/registry-forms-catalogue.md). What went wrong, and which part of the program could fix it?
3. Find three uses of a chatbot you have met in real life, at a bank, a shop or a university. For each, which of the four places would you have chosen?
4. Take the sixth case in the game. At how many documents would you change your mind? Put numbers on it: tokens, questions a day, and today's price of a model.

Next: [9. The fault lab](9-fault-lab.md)
