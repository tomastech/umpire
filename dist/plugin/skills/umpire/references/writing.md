# Writing for Umpire

In downstream task and pull request titles, bodies, comments and summaries, use the repository's contributor language. Reuse its names for features, checks and roles. Preserve exact interface labels. Use the human operator's Git identity and verified source-control account. Mention Umpire when it is the subject of the work.

Use the original Umpire rule number in each citation. If Umpire removes a rule, leave its number unused.

## Simplified Technical English

Use ASD-STE100 Issue 9 for questions, updates, handoffs, issues and pull requests. Give the current step or its result. For each result, include the criterion, target ID, applicable revision, observation and shareable evidence. Name missing checks. Avoid the phrase "load-bearing".

Give one instruction per sentence. Combine actions only if they must occur at the same time. Put each condition before the instruction whose timing, scope or permission it changes. For example, write "If the claim expires, stop the write."

Limit procedural sentences to 20 words and descriptive sentences to 25 words. Count each inline code span or URL as one word. Split the remaining words at whitespace. Exclude fenced examples.

Keep each paragraph to one topic and six sentences or fewer. Use the approved meaning and part of speech for each dictionary word. Keep technical names such as "pull request" and "claim token" consistent with the product. Keep commands, field names and status labels exact.

Use a simple verb form. In place of "before editing", write "before you edit". Keep approved nouns and adjectives with an "-ing" ending, such as "missing". Write the full words in place of contractions.

## Umpire rules

| Rule                   | Instruction                                                                                                                                                                                    |
| ---------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| <a id="rule-3"></a>3   | Remove a final "-ing" phrase only if the sentence preserves the actor, action, scope, condition, evidence and result.                                                                          |
| <a id="rule-5"></a>5   | Name the supporting source. If none exists, remove the claim or identify the unverified fact.                                                                                                  |
| <a id="rule-7"></a>7   | Name the action or result. Avoid "additionally", "crucial", "delve", "enhance", "foster", "landscape", "pivotal", "showcase", "testament", "underscore" and "vibrant".                         |
| <a id="rule-8"></a>8   | Use "is" for identity or state and "has" for possession. Keep the action verb for a change or operation.                                                                                       |
| <a id="rule-9"></a>9   | State the point directly. Remove the "not just X, but Y" construction.                                                                                                                         |
| <a id="rule-10"></a>10 | Use one item per distinct action, result or decision. Remove duplicates.                                                                                                                       |
| <a id="rule-11"></a>11 | Use the documented product name throughout. Preserve exact field names and interface labels.                                                                                                   |
| <a id="rule-12"></a>12 | Use "from" and "to" for ordered endpoints with a common unit or sequence. List unordered alternatives.                                                                                         |
| <a id="rule-13"></a>13 | Use a period or comma for an aside. Avoid dashes and parenthetical substitutes. Keep hyphens that belong to a word or identifier.                                                              |
| <a id="rule-14"></a>14 | Use a colon to introduce a list or an example.                                                                                                                                                 |
| <a id="rule-15"></a>15 | Use bold only for exact control labels and lead-ins that add information. Keep other proper nouns and acronyms plain.                                                                          |
| <a id="rule-16"></a>16 | End a complete lead-in sentence with a period. Omit a lead-in that repeats the following sentence.                                                                                             |
| <a id="rule-17"></a>17 | Use sentence case for headings.                                                                                                                                                                |
| <a id="rule-18"></a>18 | Omit decorative emoji.                                                                                                                                                                         |
| <a id="rule-19"></a>19 | Use straight quotation marks and apostrophes.                                                                                                                                                  |
| <a id="rule-20"></a>20 | Remove greetings, praise and unsolicited offers. Keep questions that resolve pending decisions.                                                                                                |
| <a id="rule-22"></a>22 | Open with the answer, action or result. Skip praise and expressions of agreement.                                                                                                              |
| <a id="rule-23"></a>23 | Cut introductory phrases that add no information.                                                                                                                                              |
| <a id="rule-24"></a>24 | In Simplified Technical English, state the unknown fact directly. In other prose, use only "may" to qualify uncertainty.                                                                       |
| <a id="rule-25"></a>25 | If blocked, end with the missing decision or check and its owner. Otherwise give the verified result or next authorized action.                                                                |
| <a id="rule-26"></a>26 | Name the specific thing. Avoid abstract uses of "substrate", "wedge", "vector", "nexus", "primitive", "harness", "surface", "scaffolding", "paradigm", "ratchet", "north star" and "flywheel". |
| <a id="rule-27"></a>27 | Preserve mandatory controls. Delete generic commentary or replace it with the named operation, project artifact and observed result.                                                           |
| <a id="rule-28"></a>28 | Limit each sentence to one action, result or decision and its conditions. Give the reason separately.                                                                                          |
| <a id="rule-29"></a>29 | Name the actor. Use the active voice for instructions. In a description, use the passive voice only if the actor is unknown.                                                                   |
| <a id="rule-30"></a>30 | Replace an adverb with a more precise verb or a measurement.                                                                                                                                   |
| <a id="rule-31"></a>31 | In prose, replace "utilize" with "use" and "perform an inspection of" with "inspect". Keep technical names exact.                                                                              |
| <a id="rule-32"></a>32 | Describe the operation literally. Remove metaphors, aphorisms and descriptions that give code human intentions.                                                                                |
| <a id="rule-33"></a>33 | Write complete sentences. Spell out abbreviations and describe relationships in words. Preserve exact commands, field names and interface labels.                                              |
