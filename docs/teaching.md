# For teachers

Ten lessons, each planned for 90 minutes, that you can also take one at a time. This page has what you need to run them: what students should be able to do afterwards, a plan for the hour and a half, the points where they get stuck, a question to discuss and what to hand in.

The plans are suggestions. They were written with a class of 20 to 40 people in mind, and have not been tried in one yet. If you use them, [tell us what broke](https://github.com/thevladdo/rag-backend/issues).

## What the class needs

| | For the lessons and the games | To ask questions about their own documents |
| --- | --- | --- |
| Computer | Any, or a phone | See [the requirements](../README.md#on-a-modest-computer) |
| To install | Nothing, with the online version | Node.js, Docker and a model |
| Accounts | None | None with local models |
| Programming | Not needed | Enough to edit a function and run a command |

If only some students have a computer that can run a model, put them in groups of three around one. Or run Ollama on a machine of the lab and give everybody its address.

## How a lesson works

Before each game the page asks for a guess. Ask for silence at that moment: everybody commits to an answer, then discusses it with a neighbour, then the game opens. A show of hands before and after tells you more than the final result.

Guesses and notes go in the **Notebook**, at the top of every lesson. It lives in the student's browser, and "Download it" makes a text file to hand in. Anybody can edit that file, so use it to start a conversation and keep the marks for the exercises.

The program is meant to be broken. `git restore .` brings everything back.

## 0. Why a model invents

**Afterwards they can** explain why a wrong answer sounds as sure as a right one, and what changes when the model has a document in front.

| Minutes | |
| --- | --- |
| 10 | Everybody writes down a question a chatbot got wrong. Collect three on the board. |
| 25 | The game, one sentence at a time. Ask ten times, and note how many different answers come out. |
| 20 | Temperature: pairs look for a value that makes the invented answer stable. Is it more true? |
| 25 | Back to the three questions: missing knowledge, old knowledge or a slip? |
| 10 | Notebook |

**Where they get stuck.** "Then a temperature of 0 solves it." It makes the answer repeat, and a repeated mistake is still a mistake.

**To discuss.** Would you prefer an assistant that says "I don't know" one time in three? In which job?

**To hand in.** Three questions with the answers of a model, each checked on a source and explained in two lines.

## 1. Preparing documents

**Afterwards they can** look at a chunk and say what is missing for a reader who sees only that.

| Minutes | |
| --- | --- |
| 15 | Give each group one page of a printed regulation and scissors. They cut it into pieces that can be read alone. |
| 20 | The game, with the same page pasted in the box |
| 30 | Exercise 2 or 4 |
| 15 | Each group shows its worst chunk |
| 10 | Notebook |

**Where they get stuck.** They look for the right length in the abstract. Send them back to the documents: a price list and a novel have different answers.

**To discuss.** Who should repair a bad document, the program or the person who wrote it?

**To hand in.** A document of their own with its chunks, and a paragraph on the worst one.

## 2. Searching

**Afterwards they can** predict which of the two searches will find a chunk, and compute a fused score by hand.

| Minutes | |
| --- | --- |
| 10 | Two volunteers search a paper index: one by exact words, one by meaning |
| 20 | The first two games |
| 20 | On paper: the points of three chunks with k = 2 and k = 60 |
| 25 | The ranking game, then exercise 2 |
| 15 | Notebook, and a look at the results table |

**Where they get stuck.** They read the similarity as a percentage of truth. A sentence about laptops gets 0.28 on a question about gluten.

**To discuss.** On the example documents hybrid search only draws with meaning alone. Would you keep it?

**To hand in.** Five questions of their own, with the search that finds each and the reason.

## 3. Contextual retrieval

**Afterwards they can** say what a chunk loses in the cut, and whether it is worth paying to give it back.

| Minutes | |
| --- | --- |
| 10 | Read a chunk aloud with no context. What is it about? |
| 15 | The two switches |
| 25 | In pairs, write the missing line for five chunks, 60 words at most. Swap and judge. |
| 25 | The cost calculator, with the size of a collection they know |
| 15 | Notebook |

**Where they get stuck.** They summarise the chunk instead of placing it. Ask: which words would somebody search for that are not in there?

**To discuss.** A generated line contains a mistake. Who notices, and when?

**To hand in.** Their five lines, next to five written by a model, with a judgement on each.

## 4. Answering

**Afterwards they can** choose how much to search, and separate what code can check from what a person has to read.

| Minutes | |
| --- | --- |
| 15 | Six questions on the board: one search, several, or none? |
| 25 | The checks game. Who writes a false answer that passes? |
| 30 | Exercise 2 or 3 |
| 20 | "A real mistake": each group follows the steps backwards before reading the solution |

**Where they get stuck.** They take a citation as proof. The game has a false sentence with a perfect citation.

**To discuss.** Would you show the warning about figures to a customer, knowing it gives false alarms?

**To hand in.** A false answer that passes every check, and an idea for catching it.

## 5. Measuring

**Afterwards they can** write a benchmark, and tell a real improvement from luck.

| Minutes | |
| --- | --- |
| 10 | "Three questions got better." Would you ship it? |
| 20 | The two games |
| 35 | Groups write ten questions on the same document without looking at each other's |
| 15 | Swap: how many use the document's own words? |
| 10 | Notebook |

**Where they get stuck.** They change two things at once, then cannot say which one helped.

**To discuss.** The people who wrote the documents also wrote the questions. How much do you trust 100%?

**To hand in.** Thirty questions with their expected passage, a third of them set aside and used once.

## 6. Among millions of chunks

**Afterwards they can** explain why a large search accepts mistakes, and estimate the memory of a collection.

| Minutes | |
| --- | --- |
| 15 | Five questions in the game, played by hand |
| 15 | On the board: why did somebody end up in a dead end? |
| 20 | The slider. Plot the share found against the chunks looked at. |
| 25 | Exercises 2 and 3 |
| 15 | Exercise 5, in groups |

**Where they get stuck.** They see the whole map and wonder where the problem is. Cover the screen, except for the neighbours.

**To discuss.** One chunk in a hundred is missed. For which collection is that fine, and for which is it not?

**To hand in.** The plot, and a paragraph on the length they would choose.

## 7. Hostile documents

**Afterwards they can** explain why text from outside is a risk, and list what limits the damage.

| Minutes | |
| --- | --- |
| 10 | The lamp |
| 25 | The three attacks, with and without the rules. Guess each result first. |
| 35 | In groups: a program reads your email and can reply. Draw what can go wrong, then take powers away one by one. |
| 20 | Compare the drawings |

**Where they get stuck.** They look for the perfect prompt. Ask what happens on the day it fails.

**To discuss.** A hidden sentence in a CV asks for a good mark. Whose fault is it, and who should notice?

**To hand in.** The drawing, with the powers they kept and the reason for each.

Keep the attacks on the students' own machines and documents. Trying them on somebody else's service without permission can be a crime.

## 8. When RAG is not needed

**Afterwards they can** argue against building one.

| Minutes | |
| --- | --- |
| 20 | The six cases, voting before each |
| 20 | Exercise 2 |
| 35 | Each group gets a real case and defends the cheapest solution that works |
| 15 | Notebook |

**Where they get stuck.** They choose RAG because the course is about RAG.

**To discuss.** Case five. How would you explain to a manager that the search always finds 8 contracts?

**To hand in.** One page: a case, the solution, its cost, and what would change their mind.

## 9. The fault lab

**Afterwards they can** follow a wrong answer back to the part that caused it.

| Minutes | |
| --- | --- |
| 50 | The eight cases, in pairs. One has the mouse, the other has to say why before each press. |
| 25 | Each pair breaks the program in a way of its own and hands it to another pair |
| 15 | Which clue did you look at first? Write the order on the board. |

**Where they get stuck.** They blame the model first. In these eight cases it is guilty once.

**To discuss.** Which of the eight faults would a user never notice?

**To hand in.** The broken version they made, as a diff, with its symptom and its cure.

## A grid for marking

It works for every "to hand in" above, and for a final project.

| | Not yet | Enough | Good |
| --- | --- | --- | --- |
| **Evidence** | Opinions, or one example | Results that somebody else can repeat | Also shows where the result does not hold |
| **Diagnosis** | Blames "the AI" | Names the part that failed | Rules out the others, with a reason for each |
| **Choices** | Changes settings until something works | Changes one thing at a time | Says in advance what should happen, and compares |
| **Limits** | Not mentioned | Mentioned | Changes a decision because of them |
| **Writing** | Needs the author to explain it | Clear on its own | Somebody outside the course could follow it |

## A final project

In groups of three, over two or three weeks: a collection of at least 20 documents that the group knows well, a benchmark of 30 questions, three changes measured one at a time, and ten answers graded by hand. They present what failed and how they found out. The marks go to the reasoning, so a project with modest numbers and a good explanation beats the opposite.

## About the solutions

There are none here, because students can read this repository too. Most exercises have no single right answer anyway: they ask to change something, measure it and explain the result. Do them once before the class. The numbers you get on your own computer are the ones to compare with.
