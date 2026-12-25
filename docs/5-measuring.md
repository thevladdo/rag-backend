# 5. Measuring

Code: [eval/run.js](../eval/run.js), [eval/score.js](../eval/score.js), [eval/questions.jsonl](../eval/questions.jsonl)

You change a setting, ask three questions, and the answers look better. Was it the setting? Three questions cannot tell you. A benchmark is a list of questions with known answers, and it is the only way to compare two versions without arguing.

## What is measured

Only the search. Each question comes with a sentence copied from the document that answers it, and the program checks at which place the chunk with that sentence arrives:

```json
{"question": "What is form TC-05 for?", "expect": "the training plan is filled in with form TC-05", "source": "internships.md", "group": "exact"}
```

If the right chunk never reaches the model, the answer cannot be right, whatever the model. That makes this the first thing to check. It is also cheap: it uses the embedding model and no chat model.

- **recall@5** and **recall@8**: the share of questions whose chunk is among the first 5 or 8.
- **MRR**: 1 if the chunk is first, 1/2 if second, 1/3 if third, averaged. It moves even when recall is already at 100%.

Here are ten questions. Move the right chunk of one of them from 1st to 2nd place, then of another from 5th to 6th, and see which number notices:

<!-- play: metrics -->

![Ten questions with the place of the right chunk, and the three numbers computed from them](images/play-metrics.webp)

Recall only sees the border: 1st and 5th place are the same to it, and 5th and 6th are not. MRR cares about the top and hardly about the rest. Neither is better. If the model reads 8 chunks, recall@8 says how many questions have a chance, and MRR says how much noise comes before the good part.

## The documents and the questions

The 18 documents in [eval/docs](../eval/docs) describe the University of Montelume, which does not exist. That matters: a model may have read about a real university during training, and here it has to use the documents.

The 60 questions are in four groups, because an average hides where a search fails:

| Group | Questions | What is difficult |
| --- | --- | --- |
| `paraphrase` | 22 | The question uses other words than the document. |
| `exact` | 12 | The answer depends on a code or a name. |
| `context` | 14 | The chunk alone does not say what it refers to. |
| `table` | 12 | The answer is a row of a table. |

The groups are what made [lesson 2](2-searching.md) possible. On average, exact words look like a bad search: 48% of first places against 80%. Split by group, they are the best one for codes, 92% against 75%, and hopeless with paraphrases. The average alone would have told you to throw them away.

Some traps are there on purpose. There are two libraries with different rules, and the regulations of two years that disagree on fees and deadlines. A search that only gets the topic right will bring back the wrong one.

## Running it

```bash
npm run eval
```

It uses its own collection and deletes it at the end, so your documents are not touched. With `embeddinggemma` on three CPU cores it took about four minutes, nearly all of it spent on embeddings.

Any setting can be changed for one run by writing it in front:

```bash
TOP_K=10 CHUNK_MAX_CHARS=600 npm run eval
```

`npm run eval -- --rerank` and `npm run eval -- --contextual` add more rows, and call the fast model. `npm run eval -- --misses` lists the questions that failed. Start from those: reading five failures teaches more than any average.

Change one thing at a time and write down what you did. With two changes in one run, you will not know which one to thank.

## Was it luck?

Take two versions of a program that are exactly the same, both finding the right chunk 85% of the time. Give each its own set of questions, and count. Press the button a few times:

<!-- play: luck -->

![Two identical versions that get different scores by chance, with a slider for the number of questions](images/play-luck.webp)

With 60 questions, differences of five points come and go. With 1,000 they are rare. The benchmark helps itself a little by asking both versions the same questions, which removes part of the chance, but the warning stays: when two rows are close, call it a draw.

If a difference matters to you, look at the single questions. "The new version finds these four and loses none" is a better argument than "93% against 87%".

## Its limits

- 138 chunks are few, and finding one among 138 is easier than among a million. Meaning alone already reaches 100% at 5, so on these documents MRR and first place are the columns to watch.
- One question is worth 1.7 points out of 100. A difference of two or three points is one or two questions.
- The same people wrote the documents and the questions, and real users ask in ways nobody expects.
- The answers themselves are not graded. That takes people, or a model used as a judge and checked by people.

## Grading the answers

When the search is good and you want to look at the answers, start by hand. Take twenty questions and mark each answer on two separate things:

- **Is it true to the chunks?** Every sentence is supported by what the model read.
- **Does it answer?** It says what was asked, all of it, and admits what is missing.

They fail for different reasons. A false sentence points to the model or the prompt. An incomplete answer often points back to the search.

A model can do this at scale, with the same criteria written in a prompt. Before trusting it, compare its marks with yours on those twenty. If you agree on eighteen, it can help. If you agree on twelve, you have a second opinion and no judge.

## Your own benchmark

1. Put your documents in `eval/docs`, as Markdown, in place of the example ones.
2. Write at least 30 questions. The best are real ones, asked by people who need the answer.
3. For each one, copy the sentence that answers it into `expect`, exactly as it is written in the document. The program refuses to start if it cannot find it.
4. Put a third of the questions aside in another file. Tune the settings on the others, and use that third once, at the end.

Write the questions before looking at the documents, or ask someone who has not read them. Whoever has just read a sentence uses its words in the question, and that makes the search look better than it is.

## Try it

1. Run the benchmark with two embedding models and compare the groups. Do they fail on the same questions?
2. Try to write a question that has its answer in the documents and is not found in the first 8. What makes it hard?
3. Add a group of questions with no answer in the documents. What should the benchmark check for them?
4. Grade twenty answers by hand as right, partial or wrong. Then ask a model to grade them with the same criteria. How often do you agree?
5. In the last game, find the smallest benchmark in which two identical versions stay within five points of each other nine times out of ten.

Next: [6. Among millions of chunks](6-among-millions.md)
