# 9. The fault lab

Code: `faults` in [record.js](../scripts/record.js)

A wrong answer rarely says where it comes from. The document may be missing, the cut may have broken a table, the ranking may have buried the right chunk, or the model may have misread it. From outside, the eight of them look alike: a sentence that is not true.

We broke the program in eight points, one at a time, and asked it a question each time. The answers below were written by `qwen3.5:4b`, except where the fault is the model itself. Read the complaint, look at the clues, and press the part you think is broken.

<!-- play: faults -->

![A question, a wrong answer and a line of eight stations, from the documents to the model](images/play-faults.webp)

## An order that saves time

Going backwards from the answer, each question cuts the suspects in half:

1. **Is the right passage among those the model read?** If it is, the search worked, and what is left is the prompt or the model.
2. **If it is not, is it anywhere in the collection?** Open the document. If the document is missing or old, nothing after it can help.
3. **If it is there, how does its chunk look when read alone?** A table without its header, or a paragraph that does not say what it is about, points at the cut and the labels.
4. **If the chunk is fine, where did each search place it?** First in one and absent from the other points at the merge. Low in both points at the search.
5. **Was it just below the last place?** Then the model is reading too few.

Then change one thing and ask again. If you change two and the answer improves, you still do not know which one was broken.

## What the recordings taught us

Not every fault gave a wrong answer at once. Some we had to look for, and this is worth knowing before you trust a test that went well:

- **The cut.** With chunks of 260 characters the model said 290 euros instead of 205. On most of the other questions about tables, the same cut did no harm. A fault can sit there for months until somebody asks the wrong question.
- **The prompt.** Told to reply with a price and nothing else, the model mostly found a way to refuse. We repeated the question until it gave in, and in three rounds that happened at the third, the fourth and the sixth attempt. If you had tried it once, you would have called that prompt safe.
- **The model.** The small one is often right. On this question it gave one year's price and overlooked the other.

One answer proves little either way. That is what the benchmark of [lesson 5](5-measuring.md) is for.

## Try it

1. Go through the eight cases again and look only at "What it read". In how many can you name the culprit from that alone?
2. Break the program yourself. In [retrieve.js](../server/rag/retrieve.js) or [chunk.js](../server/rag/chunk.js) change one line, index the example documents again, and find a question that suffers. Then give it to somebody and time them.
3. Run `npm test` on your broken version. If no test complains, write the one that would have.
4. Which of the eight faults would a user never notice? What could the page show to help?

With this you have seen the whole program, and broken most of it. Go back to the [list of lessons](README.md), or try it on documents of your own.
