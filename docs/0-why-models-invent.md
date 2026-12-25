# 0. Why a model invents

Code: `nextWords` in [record.js](../scripts/record.js), `nextGame` in [games.js](../public/games.js)

A language model does one thing. It reads a text and says, for every word it knows, how likely that word is to come next. One of them is drawn, added to the text, and the whole thing starts again. An answer of a hundred words is this step repeated a hundred times or more.

Nowhere in there does it look something up, and nowhere does it check whether the sentence is true.

## Three sentences

The University of Montelume does not exist. We wrote its documents for this project, so no model can have read about its libraries. Below, `qwen3.5:4b` continues three sentences, and you can see the odds it really gave:

<!-- play: next -->

![A sentence with a blank at the end, and bars that show how likely each word is](images/play-next.webp)

| Sentence | First choice | Second choice |
| --- | --- | --- |
| The capital of Italy is the city of | Rome, 96% | A, 4% |
| The Corvina Library [...] on Fridays closes at | 18, 9% | 17, 9% |
| The same, after reading "Friday: 08:30 to 19:00" | 19, 81% | 18, 4% |

The percentages are shares of the first 16 words of each list. For a place it has never heard of, the model has no favourite. It knows that libraries close in the late afternoon and spreads its odds over reasonable times. Then one is drawn, and what you read is "18". The hesitation stays in the numbers and does not reach the sentence.

In the third row nothing about the model has changed. It has the document in front of it, and 19 goes from fourth place to first. RAG is a way of getting from the second row to the third.

## Temperature

Before drawing, the program can stretch or flatten the odds with a setting called temperature. Low values make the favourite win nearly every time. High values give the others a chance.

Try 0.1 on the invented sentence. The unlikely times disappear, but 18 and 17 keep taking turns, because they started out nearly equal. At 0 the answer is always 18, and it is as invented as before. Temperature decides how much an answer changes from one time to the next, and that is all.

## Why it does not say "I don't know"

It could. "I don't know" is a sentence like any other, and the instructions a model receives can make it more likely. Two things push the other way.

The first is the text it learned from. People who write about the opening hours of a library usually know them. Pages that say "I have no idea when it closes" are rare.

The second is how models are graded. In [Why Language Models Hallucinate](https://arxiv.org/abs/2509.04664), researchers at OpenAI and Georgia Tech compare it to an exam where a blank answer and a wrong one are both worth zero. Whoever guesses gets a better mark on average, so guessing is what gets trained.

## Three ways to be wrong

| What happened | Example | Does RAG help? |
| --- | --- | --- |
| It never knew | The hours of a library that was never on the web | Yes, if the document is in the collection |
| It knew something older | A price that changed after its training ended | Yes, if the new document replaced the old one |
| It had the facts and slipped | It reads the right table and takes the wrong row | No. You need checks, and a reader who opens the source |

The third row is why the lessons do not stop at searching. [Lesson 4](4-answering.md) is about checking an answer, and [lesson 5](5-measuring.md) about counting how often it goes wrong.

## Try it

1. Press "Ask ten times" on each of the three sentences. How many different answers do you get? Then lower the temperature and note when each sentence starts to repeat itself. Why does the capital get there so early?
2. Think of a fact about your own town that few people have written about. Ask a chatbot three times, in three new conversations, and compare the answers.
3. In the app, ask something the documents do not contain, first with "No documents" and then with "One search". What changes in the tone of the answer?
4. With Ollama running, change `invented` in `next`, in [record.js](../scripts/record.js), and run `npm run record next`. It writes the new odds into the game.

Next: [1. Preparing documents](1-preparing-documents.md)
