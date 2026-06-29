# Engineering Disciplines Around LLMs

None of these terms has a single authoritative definition; the descriptions
below reflect the rough consensus that has emerged across the industry.

## Prompt Engineering

Prompt engineering is the practice of structuring natural-language inputs
(prompts) so a generative model produces the desired, accurate, and relevant
output. It rests on understanding how the model interprets language and on
supplying enough context for the task. Common techniques include few-shot,
chain-of-thought, role assignment, and iterative refinement of the wording.

## Context Engineering

Context engineering is widely described (after Karpathy) as "the art and
science of filling the context window with just the right information for the
next step." It treats the finite, volatile, and costly context window as the
model's working memory, and deliberately writes, selects, compresses, and
isolates the facts, tools, and history placed in it. Anthropic frames it as
the natural evolution of prompt engineering for industrial-grade LLM apps.

## Harness Engineering

The simplest framing: everything in an AI agent except the model itself is the
harness — i.e. **LLM + Harness = AI Agent**. The harness (or "scaffolding") is
the infrastructure layer that wraps an LLM and turns it into a reliable
autonomous agent: system prompt, tool schemas, sub-agent registry, and memory
are assembled before the first interaction, and at runtime the harness
orchestrates tool dispatch, manages context, enforces guardrails, and handles
errors so the agent stays robust over a long task.

## Loop Engineering

The term was popularized by Addy Osmani ("Loop Engineering", June 2026), who
defines it as "replacing yourself as the person who prompts the agent — you
design the system that does it instead." It sits one floor above harness
engineering: rather than holding the agent turn by turn, you build a system
that finds work, hands it out, checks the result, records what is done, and
decides the next step — running on a timer, spawning helpers, and feeding
itself.
