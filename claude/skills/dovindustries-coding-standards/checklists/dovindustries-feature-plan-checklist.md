# dovindustries Coding Standards: Feature Planning Checklist

**For Adding Features to Existing Codebases • Timeless Principles**

Use this checklist before writing any code for a new feature. Time spent planning saves multiples in implementation.

---

## 0) The Simplicity Test

Before anything else:

- [ ] Can I explain the entire feature in one sentence?
- [ ] What is the **simplest possible version** that solves the problem?
- [ ] What can we **not build** and still succeed?
- [ ] Is this a **one-way door** (irreversible) or **two-way door** (easily reversed)?
- [ ] If one-way: have I gotten sufficient review? Is the decision worth the permanence?
- [ ] Could we solve this with **configuration** instead of code?
- [ ] Could we solve this with **convention** instead of implementation?
- [ ] Am I building for **today's requirements** or hypothetical future ones?
- [ ] Will this look like a smart decision in 5 years?

**If you can't explain it simply, you don't understand it well enough to build it.**

---

## 1) Understand the Problem

### Problem Clarity (Not Solution Clarity)

- [ ] Can I state the problem without implying a solution?
- [ ] Do I understand **why** this problem exists?
- [ ] What is the **cost of not solving** this problem?
- [ ] Who feels the pain most acutely?
- [ ] How are users solving this problem today? (workarounds reveal requirements)
- [ ] Have I clarified all ambiguous terms with stakeholders?
- [ ] Have I identified what is explicitly **out of scope**?

### Hypothesis & Validation

- [ ] What is my hypothesis about how this will help?
- [ ] How will I know if I'm wrong?
- [ ] Can I validate the hypothesis **before** building the full solution?
- [ ] Is there a cheaper way to learn? (prototype, fake door test, manual process)
- [ ] What's the smallest experiment that would give confidence?

### User Perspective

- [ ] Who are the users? (roles, personas, frequency of use)
- [ ] What is the user's workflow before and after?
- [ ] What happens when things go wrong? What does the user see?
- [ ] Are there accessibility requirements?
- [ ] Are there internationalization/localization requirements?

### Business Context

- [ ] Why now? What's the urgency?
- [ ] How will success be measured? What metrics move?
- [ ] What's the expected load/scale at launch? In 1 year? In 3 years?
- [ ] Is this a permanent feature, an experiment, or a stepping stone?
- [ ] Are there compliance, legal, or regulatory considerations?

---

## 2) Explore the Existing System

### Understand the System (Not Just the Code)

- [ ] Draw the system diagram—where does this feature fit?
- [ ] What are the **upstream dependencies**? (services, databases, APIs this calls)
- [ ] What are the **downstream dependents**? (what calls this, what breaks if this breaks)
- [ ] Where are the **trust boundaries**? (auth, network, process boundaries)
- [ ] What is the **data flow**? (from user action to database and back)
- [ ] What **shared resources** does this touch? (connection pools, queues, caches)

### Find Related Code

- [ ] Search for similar features—how were they implemented?
- [ ] Identify existing patterns for: data fetching, state management, form handling, error handling
- [ ] Find relevant services, hooks, utilities that can be reused
- [ ] Check for existing UI components that match the design
- [ ] Look for previous attempts or related PRs (even closed/abandoned ones)
- [ ] Read the tests—they document expected behavior

### Understand the Data Model

- [ ] What existing tables/collections are relevant?
- [ ] What new data needs to be stored? Where does it belong?
- [ ] What is the **data lifecycle**? (created, updated, archived, deleted)
- [ ] What are the **access patterns**? (reads vs writes, by what keys, what volume)
- [ ] Are there existing relationships that need to be extended?
- [ ] What indexes exist? Will new queries need new indexes?
- [ ] What is the **data volume**? Now? In 1 year?
- [ ] Are there RLS policies or access controls to consider?

### Identify Dependencies

- [ ] What services/modules will this feature depend on?
- [ ] What depends on the code I'll be modifying? (reverse dependencies)
- [ ] Are there external APIs or third-party services involved?
- [ ] Are there shared components that might need modification?
- [ ] Are there feature flags or configuration that affects this area?

---

## 3) Analyze Scale & Performance

### Know the Numbers

- [ ] What is the **expected QPS** (queries per second) for this feature?
- [ ] What is the **p50, p95, p99 latency target**?
- [ ] What is the **latency budget** for each component in the critical path?
- [ ] What is the **acceptable error rate**?
- [ ] What is the **data volume**? Rows? Bytes? Growth rate?
- [ ] What is the **cost per request**? (compute, database, third-party APIs)

### Scale Thinking

- [ ] Does this work at **10x** current scale? What breaks first?
- [ ] Does this work at **100x**? What would we need to change?
- [ ] What is the **scaling bottleneck**? (database, CPU, memory, network, third-party)
- [ ] Is the algorithm **O(1), O(n), O(n²)**? Is that acceptable for expected n?
- [ ] Are there **hot spots**? (single rows, locks, popular keys)
- [ ] Does this create **thundering herd** potential? (cache stampede, retry storms)

### Resource Consumption

- [ ] What database connections does this use? From what pool?
- [ ] What memory does this consume? Per request? Accumulated?
- [ ] Are there background jobs? What's their resource profile?
- [ ] Does this add to **bundle size**? How much? Is it lazy-loaded?
- [ ] Does this add new **external dependencies**? What's their reliability?

---

## 4) Assess Impact & Risk

### Blast Radius

- [ ] What existing functionality could this break?
- [ ] Which user flows touch the code I'm modifying?
- [ ] Are there other teams or features that depend on this code?
- [ ] What happens if this feature has bugs? Who is affected and how badly?
- [ ] Is there a way to reduce the blast radius? (feature flags, gradual rollout)

### Data Impact

- [ ] Does this require a database migration?
- [ ] Is the migration reversible? What's the rollback plan?
- [ ] Will the migration require downtime or lock tables?
- [ ] Does existing data need to be backfilled or transformed?
- [ ] Are there data retention or deletion requirements?

### Performance Impact

- [ ] Will this add queries to hot paths?
- [ ] Could this create N+1 query patterns?
- [ ] Will this significantly increase bundle size?
- [ ] Are there caching implications?
- [ ] Could this affect other users? (noisy neighbor, shared resources)

### Security Impact

- [ ] Does this introduce new attack surfaces?
- [ ] Does this handle sensitive data? (PII, payments, credentials)
- [ ] Are there new authorization requirements?
- [ ] Does this need security review?

---

## 5) Design the Solution

### High-Level Approach

- [ ] What are 2-3 different approaches? What are the tradeoffs?
- [ ] Which approach best fits existing patterns in the codebase?
- [ ] Does this approach scale to 10x the expected usage?
- [ ] Is this the simplest solution that fully solves the problem?
- [ ] Have I consulted with someone who knows this area well?

### Data Design

- [ ] Schema design documented (new tables, columns, relationships)
- [ ] Indexes planned for expected query patterns
- [ ] Access control / RLS policies designed
- [ ] Migration strategy documented
- [ ] Backward compatibility considered (can old code still work during rollout?)

### API Design

- [ ] API contract defined (request/response shapes, status codes)
- [ ] Error responses designed (what errors can occur, what does client see)
- [ ] Idempotency considered for mutations
- [ ] Rate limiting / abuse prevention considered
- [ ] Versioning strategy if modifying existing APIs

### UI Design

- [ ] All states covered: loading, empty, error, success, partial
- [ ] Responsive behavior defined
- [ ] Interaction patterns consistent with existing UI
- [ ] Optimistic updates where appropriate
- [ ] Accessibility requirements addressed

### State Management

- [ ] Where does state live? (server, URL, local, global)
- [ ] How is state synchronized across components?
- [ ] What happens to state on navigation, refresh, errors?
- [ ] How is stale data handled?

---

## 6) Break Down the Work

### Decomposition

- [ ] Can this be split into independent, shippable increments?
- [ ] What is the minimum viable version that provides value?
- [ ] Are there preparatory refactors that should happen first?
- [ ] What can be parallelized vs. what must be sequential?
- [ ] Are there natural checkpoints for review?

### Task Sizing

- [ ] Each task is ≤ 1 day of work (ideally ≤ 4 hours)
- [ ] Each task has clear acceptance criteria
- [ ] Dependencies between tasks are identified
- [ ] Unknowns are called out with spikes/research tasks
- [ ] Integration points are explicitly identified

### Order of Operations

- [ ] Database changes before code that uses them
- [ ] Backend before frontend that depends on it
- [ ] Core functionality before edge cases
- [ ] Happy path before error handling (but don't skip error handling)
- [ ] Feature flag in place before any user-visible changes

---

## 7) Plan for Failure (Failure Mode Analysis)

### Systematic "What If" Analysis

For each component in the system, ask:

- [ ] What if it's **slow**? (10x latency)
- [ ] What if it's **down**? (100% errors)
- [ ] What if it **returns wrong data**? (silent corruption)
- [ ] What if it's **overloaded**? (rate limited, queue full)
- [ ] What if the **network partitions**? (can reach A but not B)

### Specific Failure Scenarios

- [ ] What if the **database is slow**? Does the UI hang? Timeout? Show stale data?
- [ ] What if a **third-party API is down**? Is there a fallback? Graceful degradation?
- [ ] What if the **cache is cold**? Can the system handle the thundering herd?
- [ ] What if a **user retries rapidly**? Is the operation idempotent?
- [ ] What if there's a **partial failure**? (wrote to DB but didn't send email)
- [ ] What if **deployment fails midway**? (some servers on old code, some on new)
- [ ] What if the **feature flag service is down**? What's the default?

### Cascading Failures

- [ ] Could this failure cause **upstream** systems to fail?
- [ ] Could this failure cause **downstream** systems to fail?
- [ ] Are there **circuit breakers** in place?
- [ ] Are there **timeouts** at every network boundary?
- [ ] Are **retries bounded** with exponential backoff and jitter?
- [ ] Is there **bulkhead isolation**? (failure in one area doesn't take down everything)

### Data Corruption Scenarios

- [ ] What if the **migration partially applies**?
- [ ] What if **writes succeed but reads fail**?
- [ ] What if there's **clock skew** between servers?
- [ ] What if the **same request is processed twice**?
- [ ] How would I **detect** data corruption?
- [ ] How would I **fix** data corruption?

### Rollback Strategy

- [ ] Can the feature be disabled **without a deploy**? (feature flag)
- [ ] Can database migrations be **reversed**?
- [ ] What data would be **lost or orphaned** on rollback?
- [ ] How long would rollback take? **Seconds? Minutes? Hours?**
- [ ] Who has **authority to rollback**?
- [ ] Have I **tested** the rollback procedure?

---

## 8) Plan for Operations

### Observability

- [ ] What **metrics** indicate the feature is working correctly?
- [ ] What **metrics** indicate the feature is broken?
- [ ] What is the **baseline** before launch? (so I can compare)
- [ ] Are **logs structured** with correlation IDs for tracing?
- [ ] Can I **trace a request** end-to-end across services?
- [ ] Are **errors categorized**? (user error vs system error vs dependency error)

### Alerting

- [ ] What conditions should **page someone**?
- [ ] What conditions should **create a ticket**?
- [ ] What conditions are **informational only**?
- [ ] Are alerts **actionable**? (not just "something is wrong")
- [ ] Are there **runbooks** for each alert?
- [ ] Have I tested that alerts **actually fire**?

### Debugging in Production

- [ ] Can I **query the state** of the system for a specific user/request?
- [ ] Can I **replay a failed request** to understand what happened?
- [ ] Can I **enable debug logging** without a deploy?
- [ ] Are there **admin tools** to inspect and fix data?
- [ ] Can I **identify** which code path a request took?

### On-Call Considerations

- [ ] What does the **3am scenario** look like?
- [ ] Can an on-call engineer who didn't build this **diagnose and fix issues**?
- [ ] Is the **runbook complete**? Does it cover common scenarios?
- [ ] What's the **escalation path**?
- [ ] Are there **safe manual interventions**? (kill switches, data fixes)

---

## 9) Plan Testing Strategy

### Unit Testing

- [ ] What pure functions need unit tests?
- [ ] What are the critical edge cases to cover?
- [ ] Are there existing test utilities/helpers to use?

### Integration Testing

- [ ] What workflows need integration tests?
- [ ] How will database state be managed in tests?
- [ ] Are there existing integration test patterns to follow?

### End-to-End Testing

- [ ] What critical user journeys need E2E coverage?
- [ ] Are there existing E2E tests that need updating?
- [ ] How will this be tested in staging/preview environments?

### Manual Testing

- [ ] What needs manual testing before launch?
- [ ] Is there a QA process to follow?
- [ ] What devices/browsers need testing?
- [ ] Are there accessibility audits required?

---

## 10) Plan the Rollout

### Rollout Strategy

- [ ] Big bang or gradual rollout?
- [ ] If gradual: what percentage increments? Based on what criteria?
- [ ] Are there specific users/accounts to test with first?
- [ ] What's the timeline from code complete to 100% rollout?
- [ ] Who approves moving to each phase?

### Communication

- [ ] Who needs to know this is launching? (support, sales, stakeholders)
- [ ] Is user-facing documentation needed?
- [ ] Are there changelog or release note requirements?
- [ ] Is training needed for support/sales?

### Launch Day

- [ ] What time of day/week is safest to launch?
- [ ] Who is available if something goes wrong?
- [ ] What's the communication channel for issues?
- [ ] What metrics will I watch immediately after launch?

---

## 11) Document the Plan

### Before Starting

- [ ] Written summary of approach shared with team
- [ ] Technical design reviewed by relevant people
- [ ] Open questions resolved and decisions documented
- [ ] Task breakdown in project management tool
- [ ] Estimated timeline communicated

### What to Document

- [ ] **Context**: Why this feature exists, what problem it solves
- [ ] **Decisions**: Key choices made and why (for future developers)
- [ ] **Tradeoffs**: What was explicitly not done and why
- [ ] **How to test**: Manual testing steps for reviewers
- [ ] **Rollout notes**: Feature flags, gradual rollout details

---

## 12) Final Sanity Checks

### The Jeff Dean Test

- [ ] Can I explain this design in **5 minutes** to a senior engineer?
- [ ] Could this be **10x simpler**?
- [ ] Do I know the **latency numbers** for every network call in the critical path?
- [ ] Have I **measured** or am I **guessing**?
- [ ] What would I do differently if this needed to handle **100x the load**?
- [ ] What's the **operational cost** of this feature? (oncall burden, maintenance)

### Reality Check

- [ ] Is the timeline realistic given other commitments?
- [ ] Do I have access to everything I need? (environments, credentials, permissions)
- [ ] Are the right people available for review?
- [ ] Are there holidays, freezes, or other blockers coming up?
- [ ] Is this the right time? Are there dependencies landing soon that would make this easier?

### Scope Check

- [ ] Am I solving the **right problem**?
- [ ] Am I building the **smallest thing** that delivers value?
- [ ] Have I resisted the urge to "fix everything while I'm in there"?
- [ ] Is there anything I'm **assuming** that I should **validate** first?
- [ ] Have I identified the **unknowns** and planned spikes for them?

### Confidence Check

- [ ] On a scale of 1-10, how confident am I in this plan?
- [ ] What would **increase my confidence**?
- [ ] What's the **biggest risk** I'm worried about?
- [ ] Is there someone I should **talk to** before starting?
- [ ] Am I **proud** of this design? Would I present it to the best engineer I know?

---

## Quick Reference: Numbers to Know

### Latency Numbers (Approximate)

| Operation                        | Time      |
| -------------------------------- | --------- |
| L1 cache reference               | 1 ns      |
| L2 cache reference               | 4 ns      |
| Main memory reference            | 100 ns    |
| SSD random read                  | 16 μs     |
| HDD random read                  | 2 ms      |
| Same datacenter round trip       | 500 μs    |
| Cross-region round trip          | 50-150 ms |
| Typical database query (indexed) | 1-10 ms   |
| Typical database query (complex) | 10-100 ms |
| Third-party API call             | 50-500 ms |

### Scale Reference Points

| Scale          | Requests/sec | Requests/day |
| -------------- | ------------ | ------------ |
| Low traffic    | 1-10         | ~500K        |
| Medium traffic | 100-1K       | ~50M         |
| High traffic   | 10K-100K     | ~5B          |
| Massive scale  | 1M+          | ~100B+       |

### Rule of Thumb

- **1 million rows**: Still fast with indexes
- **100 million rows**: Need to think carefully about queries
- **1 billion rows**: Need specialized solutions (partitioning, sharding)
- **1 MB payload**: Getting large for API responses
- **100 ms latency**: User starts to notice
- **1 second latency**: User definitely notices
- **10 seconds**: User gives up

---

## Quick Reference: Common Mistakes

### Planning Mistakes

| Mistake                                                | Better Approach                               |
| ------------------------------------------------------ | --------------------------------------------- |
| Starting to code before understanding the problem      | Write a one-paragraph problem statement first |
| Designing the solution before understanding the system | Draw the system diagram; understand data flow |
| Not searching for existing patterns                    | Spend 30 min exploring the codebase first     |
| Planning in isolation                                  | Rubber-duck the plan with a teammate          |
| Underestimating migration complexity                   | Write the migration before estimating         |
| Assuming the happy path is most of the work            | Error handling and edge cases are often 50%+  |

### Scale & Performance Mistakes

| Mistake                         | Better Approach                            |
| ------------------------------- | ------------------------------------------ |
| Not knowing the latency numbers | Measure; don't guess                       |
| Designing for average case only | Design for p99; the tail matters           |
| Ignoring data growth            | Ask: what happens with 100x data?          |
| Unbounded queries               | Always paginate; always limit              |
| Assuming cache will save you    | Cache is an optimization, not architecture |
| Not considering cold start      | What happens when cache is empty?          |

### Operational Mistakes

| Mistake                       | Better Approach                        |
| ----------------------------- | -------------------------------------- |
| No feature flag               | Ship dark; enable gradually            |
| Can't rollback                | Test rollback before you need it       |
| No runbook                    | Write the runbook before launch        |
| Alerts that aren't actionable | Every alert needs a response procedure |
| Can't debug in production     | Build observability in from the start  |
| Oncall afterthought           | Design for the 3am scenario            |

### Scoping Mistakes

| Mistake                                        | Better Approach                                |
| ---------------------------------------------- | ---------------------------------------------- |
| "While I'm in there, I'll also..."             | Separate PR for unrelated improvements         |
| Building for hypothetical future needs         | Build for current requirements; refactor later |
| Perfect error handling before happy path works | Get it working, then make it robust            |
| Designing for 1000x scale on day one           | Design for 10x; know how you'd get to 100x     |
| One-way door decision made casually            | Identify irreversible decisions; get review    |

### Execution Mistakes

| Mistake                               | Better Approach                           |
| ------------------------------------- | ----------------------------------------- |
| Giant PR with everything              | Series of small, reviewable PRs           |
| Database migration in same PR as code | Migration first, then code in separate PR |
| Manual testing only at the end        | Test continuously as you build            |
| No baseline metrics                   | Measure before and after                  |
| Launch on Friday                      | Launch when you can watch it              |

---

## Templates

### One-Paragraph Problem Statement

```
Currently, [users/system] experience [problem] when [situation].
This causes [negative impact].
This feature will [solution] so that [benefit].
Success looks like [measurable outcome].
```

### Technical Approach Summary

```
## Context
[Why this feature exists]

## Approach
[High-level description of solution]

## Key Decisions
- [Decision 1]: [Why]
- [Decision 2]: [Why]

## Data Changes
- [New tables/columns]
- [Migration strategy]

## Risks
- [Risk 1]: [Mitigation]
- [Risk 2]: [Mitigation]

## Open Questions
- [Question 1]
- [Question 2]

## Tasks
1. [Task 1] - [estimate]
2. [Task 2] - [estimate]
...
```

### Pre-Launch Checklist

```
- [ ] Feature flag in place and defaulted to off
- [ ] Database migration applied and verified
- [ ] All tests passing
- [ ] Manual testing completed
- [ ] Monitoring/alerting configured
- [ ] Rollback plan documented and tested
- [ ] Stakeholders notified
- [ ] Support documentation updated
- [ ] Ready for gradual rollout
```

---

## How to Use This Checklist

### For Small Features (< 1 day)

Focus on: Sections 0, 1, 2, 6, 12

### For Medium Features (1-5 days)

Focus on: Sections 0-6, 9, 12

### For Large Features (1+ weeks)

Complete all sections; consider writing a design document

### For Unfamiliar Areas

Spend extra time on: Sections 2-3 (System & Scale)

### For High-Risk Changes

Spend extra time on: Sections 4, 7, 8, 10 (Risk, Failure, Operations, Rollout)
