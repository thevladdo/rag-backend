# 4. Answering

Code: [answer.js](../server/rag/answer.js), [prompts.js](../server/llm/prompts.js), [grounding.js](../server/rag/grounding.js), [factory.js](../server/llm/factory.js)

The chunks are ready. Now somebody has to decide how much to search, write the answer, and check it. The first and the second are jobs for a model. The third is not.

## One question, one strategy

"Hi" does not need a search. "When does the library close?" needs one. "Which library closes later, and by how much?" needs two, and one search would return a mix of both that may miss one of them.

Choosing the amount of retrieval from the question is the idea behind [Adaptive-RAG](https://arxiv.org/abs/2403.14403). Here a small model reads the question and picks:

| On the page | In the API | What happens |
| --- | --- | --- |
| Decide for me | `auto` | The small model picks one of the next three. |
| One search | `search` | One search, one answer. The usual case. |
| Several searches | `agentic` | The model writes its own searches, reads the results and decides whether to search again, up to five times. |
| No documents | `direct` | The small model replies without searching. For greetings. |
| Read it all | `full` | Every document goes in the prompt. Up to 200,000 tokens. |

The router never picks `full`, because its cost depends on the size of your collection and that decision is yours.

When it hesitates between `direct` and `search`, the prompt tells it to search. The two mistakes do not cost the same. A useless search costs a moment. An answer from the model's memory looks like all the others and has no source.

The router replies with a structured output: the program sends a schema that allows three words, and gets one of them back. Local models do not always respect it, so anything unexpected becomes `search`.

## Several searches

In `agentic` the model gets a tool, `search_documents`, and calls it when it wants. After each result it can answer, search again with other words, or look up something it has just discovered.

A tool is less mysterious than it sounds. The program sends the model a name, a description and the parameters. The model replies "call `search_documents` with this query" instead of answering. The program runs the search, sends back the result, and the conversation goes on:

```
You      Which library stays open later on Saturdays, Corvina or Tessari?
Model    search_documents("Corvina library hours Saturday")
Program  5 chunks
Model    search_documents("Tessari library hours Saturday")
Program  5 chunks
Model    Tessari library stays open later on Saturdays. [...]
```

These are the searches `qwen3.5:2b` really made. It split the question by itself and wrote two queries that make sense on their own, which is what the prompt asks for: the search engine does not see the conversation, so "and the other one?" would find nothing.

Two details keep it under control. The number of searches has a limit, `MAX_SEARCHES`. And a chunk keeps the number it had when it was first found, so `[3]` means the same thing from the first search to the last.

## The prompt

This is what the model reads for a question with one search:

```
<passages>
<passage number="1" source="internships.md" section="Curricular Internships > How to start">
The host organisation needs an agreement with the university. [...]
</passage>

<passage number="2" source="registry-forms-catalogue.md" section="Registry Forms Catalogue">
[...]
</passage>
</passages>

Question: What is form TC-05 for?
```

The rules are in a separate message, the system prompt. All the prompts are in one file. Compare them and you will find the same habits:

- They say what the result is for. "The reader will check your answer against the passages" gets better citations than a bare order to cite.
- They say what to do when things go wrong: the answer is not there, or two documents disagree. Without a way out, a model tends to answer anyway.
- Documents come first and the question last. It helps with long prompts, and lets the provider cache the part that repeats.
- Documents sit inside tags, and the model is told they are data. A file could contain "ignore your instructions", which is called prompt injection. This lowers the risk and does not remove it. The real protection is that here the model can only search: it cannot send, delete or buy anything.

## Checking the answer

A prompt asks, and sometimes the model does not do it. After the answer, plain code verifies two things:

- Every citation points to a chunk the model received.
- Every figure in the answer appears in those chunks or in the question.

These are the real checks. Press the examples, then write an answer of your own and try to fool them:

<!-- play: check -->

![An answer to edit, the two chunks it should come from, and the result of the checks](images/play-check.webp)

The second check gives false alarms. If the model works out that one library stays open four and a half hours longer, that figure is in no document. So the page shows a warning and leaves the answer visible.

The last example is the important one. The citation exists, 19:00 exists, and the sentence is false. Whether a chunk supports a sentence takes a reader, or another model, to decide.

## A real mistake

It also happens outside the examples. This is what `qwen3.5:2b` wrote after the two searches above:

> Tessari library stays open later on Saturdays. Corvina is closed [2], while Tessari opens at 14:00 (2 PM) on Saturday, compared to Corvina's closing time of 13:30 (1:30 PM).

The conclusion is right and the reasons are not: "closed" and "14:00" are both in the Sunday rows. The citation check passed. The figures check flagged "2" and "1:30", which are only the afternoon times written in another way.

Follow the steps backwards, as you would with a problem of your own. Were both opening hours among the chunks? Yes, so the search did its job. Were the tables whole, with their headers? Yes, so the cut did too. The model misread a table that was in front of it, and the thing to try is a larger model. Changing the chunk length or `k` would have been a waste of an afternoon.

## Changing the model

The program uses three models, one per job:

| Setting | Job | What matters |
| --- | --- | --- |
| `ANSWER_MODEL` | Writes the answer, runs the searches | Reading carefully |
| `FAST_MODEL` | Routes, reranks, writes the context | Price and speed, since it is called often |
| `EMBEDDING_MODEL` | Computes the vectors | Your languages. Changing it means computing all the documents again |

Each is written `provider:model`, for example `anthropic:claude-opus-5-6` or `ollama:qwen3.5:4b`. The rest of the program does not know which one it is talking to: it asks `factory.js` for a model and gets back an object that always has the same methods. OpenAI and Anthropic name things differently, and those differences stay inside `openai.js` and `anthropic.js`. To try a new provider you write one file, and the search, the prompts and the page stay as they are.

## Try it

1. Ask "Which library stays open later on Saturdays?" with one search, then with several. Compare the searches and the chunks.
2. Ask something the documents do not cover. Then remove "If they do not contain the answer, say so" from `ANSWER_RULES` and ask again.
3. The example documents include the regulations of two different years. Find a rule that changed and ask about it without saying the year. What should a good answer do?
4. Write a document that contains an instruction for the model, upload it, and ask a question that finds it. Does the model obey?
5. Add a check of your own to `grounding.js`. For example, warn when a paragraph has no citation.
6. Ask the same five questions to a small model and to a large one. Where does the difference show, and is it worth the price?

Next: [5. Measuring](5-measuring.md)
