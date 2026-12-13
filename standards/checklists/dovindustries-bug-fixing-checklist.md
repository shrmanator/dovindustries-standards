# Bug Fixing Checklist

**Timeless Principles for Diagnosing and Fixing Software Bugs**

A bug is a gift. It reveals a gap in your understanding of the system.

**Don't waste it by just making the symptom go away.**

---

## 0) Before You Touch the Code

### Stop and Think

- [ ] Do I **understand the bug**, or am I guessing?
- [ ] Can I **reproduce it reliably**?
- [ ] Do I know **what correct behavior looks like**?
- [ ] Am I about to fix the **root cause** or the **symptom**?
- [ ] Is this **urgent** (production down) or can I take time to understand?
- [ ] Am I the **right person** to fix this? Who knows this code best?

### Resist the Urge

- [ ] ❌ Don't start changing code until you can reproduce
- [ ] ❌ Don't fix what you don't understand
- [ ] ❌ Don't assume you know the cause before investigating
- [ ] ❌ Don't fix it "real quick" without tests
- [ ] ❌ Don't deploy without verifying the fix works

### Understand the Stakes

- [ ] What's the **impact**? (Users affected, revenue lost, data at risk)
- [ ] What's the **urgency**? (Production down vs. minor annoyance)
- [ ] What's the **blast radius** of a bad fix? (Could make it worse?)
- [ ] Should I **mitigate first** and fix properly later?

**The fastest fix is the one you don't have to redo.**

---

## 1) Gather Information

### What Do We Know?

- [ ] **What** is the bug? (Observed behavior vs expected behavior)
- [ ] **Who** reported it? (Can I ask follow-up questions?)
- [ ] **When** did it start? (Recent deploy? Recent data change?)
- [ ] **Where** does it occur? (Environment, browser, device, user type)
- [ ] **How often**? (Every time? Intermittent? Under load?)
- [ ] **Who** is affected? (All users? Specific segment? One person?)

### Collect Evidence

- [ ] **Error messages** (exact text, stack traces)
- [ ] **Logs** (relevant timeframe, correlation IDs)
- [ ] **Screenshots/recordings** (if UI bug)
- [ ] **Network requests** (if API-related)
- [ ] **Steps to reproduce** (as specific as possible)
- [ ] **User context** (account, permissions, data state)

### Check Recent Changes

- [ ] What **deployed recently**? (Check deploy history)
- [ ] What **PRs merged** in relevant timeframe?
- [ ] Any **config changes**? (Feature flags, env vars)
- [ ] Any **database migrations**?
- [ ] Any **dependency updates**?
- [ ] Any **infrastructure changes**?

### Check History

- [ ] Has this **happened before**? (Search issues, incidents)
- [ ] Is there a **related bug** that was "fixed"?
- [ ] Are there **similar bugs** in the same area?
- [ ] What does the **git history** reveal about this code?

---

## 2) Reproduce the Bug

### Why Reproduction Matters

> If you can't reproduce it, you can't verify you fixed it.

- [ ] I can reproduce the bug **reliably**
- [ ] I can reproduce it **locally** (not just in production)
- [ ] I know the **exact steps** to trigger it
- [ ] I know the **minimum conditions** to trigger it

### Reproduction Strategy

1. **Start with reported steps** — Do exactly what the reporter did
2. **Simplify** — Remove variables until you find the minimum case
3. **Vary conditions** — What makes it happen vs not happen?
4. **Document** — Write down exact reproduction steps

### When You Can't Reproduce

- [ ] Am I in the **same environment**? (Version, config, data)
- [ ] Am I using the **same data**? (User account, records)
- [ ] Is it **timing-dependent**? (Race condition, load)
- [ ] Is it **state-dependent**? (Cache, session, cookies)
- [ ] Is it **environment-specific**? (Browser, OS, device)
- [ ] Is it **permission-dependent**? (User role, feature flag)
- [ ] Add **logging** to production to catch it next time
- [ ] Ask reporter for **more details** or screen share

### Intermittent Bugs

- [ ] What's the **frequency**? (1 in 10? 1 in 1000?)
- [ ] Is there a **pattern**? (Time of day, load level, specific users)
- [ ] Can I **increase the odds**? (Stress test, repeat rapidly)
- [ ] Is it a **race condition**? (Add delays, change timing)
- [ ] Is it **data-dependent**? (Specific records trigger it)

---

## 3) Understand the System

### Before Diving Into Code

- [ ] Do I understand **how this feature works**?
- [ ] Do I understand the **data flow**?
- [ ] Do I know the **components involved**?
- [ ] Do I know the **dependencies**?
- [ ] Have I read the **relevant code** (not just the error line)?

### Map the Problem Space

- [ ] What **components** are involved?
- [ ] What is the **data flow** for this operation?
- [ ] Where are the **boundaries**? (API, database, external service)
- [ ] What **assumptions** does the code make?
- [ ] Where could those **assumptions be violated**?

### Questions to Ask

- [ ] What was the code **supposed to do**?
- [ ] What is it **actually doing**?
- [ ] What **changed** between working and broken?
- [ ] What **state** triggers the bug?
- [ ] What **inputs** trigger the bug?

---

## 4) Find the Root Cause

### The 5 Whys

Don't stop at the first answer:

```
Bug: User sees error when submitting form
Why? → API returned 500
Why? → Database query failed
Why? → Query timed out
Why? → Missing index on large table
Why? → Index was dropped in migration (ROOT CAUSE)
```

- [ ] I asked "why" until I hit **the actual cause**
- [ ] I can explain the **chain of causation**
- [ ] Fixing this cause would **prevent recurrence**

### Root Cause vs Symptom

| Symptom Fix                 | Root Cause Fix                |
| --------------------------- | ----------------------------- |
| Add try/catch to hide error | Fix what's throwing the error |
| Increase timeout            | Fix why it's slow             |
| Retry on failure            | Fix why it's failing          |
| Add null check              | Fix why it's null             |
| Clear cache                 | Fix why cache is invalid      |

- [ ] My fix addresses the **root cause**, not the symptom
- [ ] If I only fix the symptom, I've documented **why** and created a follow-up

### Debugging Techniques

**Binary search**: Narrow down where the bug is

- [ ] Is the data correct at point A? Point B? Point C?
- [ ] Which commit introduced the bug? (git bisect)
- [ ] Which component is at fault?

**Instrumentation**: Add visibility

- [ ] Add logging at key points
- [ ] Add metrics to quantify the problem
- [ ] Use debugger to step through code

**Isolation**: Remove variables

- [ ] Does it happen with simpler input?
- [ ] Does it happen with different user?
- [ ] Does it happen in isolation? (Remove other code)

**Comparison**: Find the difference

- [ ] What's different between working and broken?
- [ ] What changed recently?
- [ ] What's different about affected users/data?

### Common Root Cause Categories

| Category       | Questions to Ask                                               |
| -------------- | -------------------------------------------------------------- |
| **State**      | What state is corrupted? How did it get that way?              |
| **Timing**     | What race condition exists? What ordering assumption is wrong? |
| **Input**      | What input wasn't handled? What validation is missing?         |
| **Resource**   | What's exhausted? (Memory, connections, disk, rate limits)     |
| **Dependency** | What external system failed? What contract was violated?       |
| **Logic**      | What case wasn't considered? What assumption was wrong?        |
| **Data**       | What data is malformed? How did it get in the system?          |
| **Config**     | What's misconfigured? What environment difference matters?     |

---

## 5) Consider the Full Picture

### What Else Could Be Affected?

- [ ] Could this bug **exist elsewhere**? (Same pattern in other code)
- [ ] Could the fix **break something else**?
- [ ] Are there **other callers** of this code?
- [ ] Are there **other paths** to this bug?
- [ ] Is this a **sign of a larger problem**?

### The Iceberg Question

> If I found one bug here, are there more under the surface?

- [ ] Is this an **isolated mistake** or a **pattern**?
- [ ] Should I **audit similar code**?
- [ ] Should I add **defensive checks** elsewhere?
- [ ] Should I **refactor** to prevent this class of bug?

### Similar Bugs to Check

- [ ] **Same code**: Are there other bugs in this function/file?
- [ ] **Same pattern**: Is this pattern misused elsewhere?
- [ ] **Same data**: Are there other issues with this data?
- [ ] **Same author**: Did I make this mistake elsewhere? (No shame—learn)
- [ ] **Same time**: What else shipped with this bug?

---

## 6) Design the Fix

### Fix Quality Criteria

- [ ] Fix addresses the **root cause**
- [ ] Fix is **minimal** (smallest change that fixes the issue)
- [ ] Fix is **safe** (won't introduce new bugs)
- [ ] Fix is **clear** (future readers will understand)
- [ ] Fix follows **existing patterns** in the codebase

### Consider Multiple Approaches

- [ ] What are **2-3 ways** to fix this?
- [ ] What are the **tradeoffs**?
- [ ] Which is **safest**?
- [ ] Which is **most maintainable**?
- [ ] Is a **quick fix now + proper fix later** appropriate?

### What About the Data?

- [ ] Is there **corrupted data** that needs fixing?
- [ ] Can corrupted data cause **further problems**?
- [ ] Do I need a **data migration**?
- [ ] Can I **identify all affected records**?
- [ ] What's the **rollback plan** for data changes?

### Defense in Depth

- [ ] Should I add **validation** to catch this earlier?
- [ ] Should I add **logging** to detect this sooner?
- [ ] Should I add **monitoring** to alert on this?
- [ ] Should I add **safeguards** against similar bugs?

---

## 7) Write the Fix

### The Fix Itself

- [ ] Fix is **minimal** — changes only what's necessary
- [ ] Fix is **readable** — clear what it does and why
- [ ] Fix has **no side effects** — doesn't change unrelated behavior
- [ ] Fix handles **edge cases** revealed by investigation
- [ ] Fix has **comments** explaining non-obvious reasoning

### Write the Test First

- [ ] Write a test that **reproduces the bug**
- [ ] Verify the test **fails before the fix**
- [ ] Verify the test **passes after the fix**
- [ ] Test covers the **root cause**, not just the symptom
- [ ] Test would **catch regression** if bug is reintroduced

### Regression Test Quality

```
/**
 * Regression test for: [ISSUE-123]
 *
 * Bug: [What went wrong]
 * Root cause: [Why it went wrong]
 * Fix: [What was changed]
 *
 * This test verifies [specific scenario] that triggered the bug.
 */
```

- [ ] Test documents **what bug it prevents**
- [ ] Test covers the **exact scenario** that failed
- [ ] Test is **named clearly** (describes the bug scenario)
- [ ] Test is **linked to issue** (for future reference)

### Code Review Focus

For bug fixes, reviewers should verify:

- [ ] The bug is **understood** (not just papered over)
- [ ] The root cause is **addressed** (not just the symptom)
- [ ] The fix is **complete** (handles all cases)
- [ ] The fix is **safe** (won't break other things)
- [ ] The test would **catch regression**
- [ ] Similar code **doesn't have the same bug**

---

## 8) Verify the Fix

### Before Deploying

- [ ] Bug **no longer reproduces** with the fix
- [ ] **Regression test passes**
- [ ] **Existing tests pass** (fix didn't break anything)
- [ ] **Code review approved**
- [ ] Tested in **staging/preview environment**
- [ ] Tested with **production-like data** (if possible)

### Test the Fix Thoroughly

- [ ] Test the **exact reproduction case**
- [ ] Test **variations** of the bug scenario
- [ ] Test **edge cases** discovered during investigation
- [ ] Test **normal operation** still works
- [ ] Test **related functionality** wasn't broken

### What If It's Urgent?

For critical production bugs:

1. **Mitigate first** (feature flag off, rollback, manual fix)
2. **Fix properly** (not rushed)
3. **Test thoroughly** (even under time pressure)
4. **Deploy safely** (canary if possible)
5. **Monitor closely** (watch for issues)
6. **Document** (incident report later)

---

## 9) Deploy the Fix

### Deployment Strategy

- [ ] **Feature flag** if available (deploy dark, enable gradually)
- [ ] **Canary deployment** if available (small percentage first)
- [ ] **Deploy during business hours** (when you can monitor)
- [ ] **Avoid Friday deploys** (unless truly urgent)
- [ ] **Have rollback ready** (know how to undo if needed)

### Monitoring After Deploy

- [ ] **Error rates** back to normal?
- [ ] **Affected metrics** improved?
- [ ] **No new errors** introduced?
- [ ] **User reports** stopped?
- [ ] **Performance** unchanged?

### Verify in Production

- [ ] Bug **no longer occurs** in production
- [ ] Fix works for **affected users**
- [ ] **No side effects** observed
- [ ] **Metrics confirm** the fix worked

---

## 10) Close the Loop

### Update the Issue

- [ ] Document the **root cause**
- [ ] Document the **fix**
- [ ] Link the **PR/commit**
- [ ] Note any **follow-up work** needed
- [ ] Close the issue (or mark resolved)

### Communicate

- [ ] Notify **reporter** that it's fixed
- [ ] Notify **affected users** if appropriate
- [ ] Update **status page** if there was an outage
- [ ] Inform **team** of what was learned

### Document the Learning

- [ ] What **caused** the bug?
- [ ] How was it **detected**?
- [ ] How was it **diagnosed**?
- [ ] How was it **fixed**?
- [ ] How will we **prevent similar bugs**?

---

## 11) Prevent Recurrence

### The Bug as a Gift

Every bug reveals a gap. Use it:

- [ ] **Process gap**: Should code review have caught this?
- [ ] **Testing gap**: Should a test have caught this?
- [ ] **Monitoring gap**: Should we have detected this sooner?
- [ ] **Design gap**: Is the system too fragile?
- [ ] **Knowledge gap**: Did we not understand something?

### Systemic Improvements

- [ ] Add **automated test** (already did this, right?)
- [ ] Add **monitoring/alerting** for this failure mode
- [ ] Update **documentation** if understanding was wrong
- [ ] Update **code review checklist** if applicable
- [ ] Consider **refactoring** if code is too fragile
- [ ] Consider **linting rules** if pattern can be detected

### Pattern Recognition

Ask:

- [ ] Is this a **class of bug** we could prevent broadly?
- [ ] Can we add **static analysis** to catch this?
- [ ] Can we add **runtime validation** to catch this?
- [ ] Can we **design the system** to make this impossible?
- [ ] Should we **train the team** on this failure mode?

---

## 12) Post-Incident Learning (For Significant Bugs)

### When to Do a Post-Mortem

- [ ] **Production outage** (any duration)
- [ ] **Data loss or corruption**
- [ ] **Security incident**
- [ ] **Significant user impact**
- [ ] **Bug that reveals systemic issues**
- [ ] **Recurring bug** (came back after being "fixed")

### Blameless Post-Mortem

- [ ] Focus on **systems**, not people
- [ ] Ask "how did the system allow this?" not "who screwed up?"
- [ ] Identify **contributing factors** (not single root cause)
- [ ] Generate **actionable improvements**
- [ ] **Follow up** on action items

### Post-Mortem Template

```
## Summary
[One paragraph: what happened, impact, duration]

## Timeline
- HH:MM — [Event]
- HH:MM — [Event]
...

## Root Cause
[What was the technical root cause?]

## Contributing Factors
- [What made this possible?]
- [What made detection slow?]
- [What made resolution slow?]

## Impact
- [Users affected]
- [Duration]
- [Revenue/data/trust impact]

## What Went Well
- [What helped us detect/resolve this?]

## What Could Be Improved
- [What would have prevented this?]
- [What would have detected this sooner?]
- [What would have resolved this faster?]

## Action Items
- [ ] [Action] — Owner — Due Date
- [ ] [Action] — Owner — Due Date
```

---

## Quick Reference: Debugging Heuristics

### When You're Stuck

| Try This                   | Why It Works                         |
| -------------------------- | ------------------------------------ |
| **Explain to rubber duck** | Forces you to articulate assumptions |
| **Read the actual error**  | Often contains the answer            |
| **Check the logs**         | See what actually happened           |
| **Binary search**          | Narrow down the problem space        |
| **Simplify the case**      | Remove variables                     |
| **Take a break**           | Fresh eyes see more                  |
| **Ask for help**           | Others see your blind spots          |
| **Question assumptions**   | "I know X works" — but does it?      |

### Common Bug Patterns

| Pattern              | Look For                                       |
| -------------------- | ---------------------------------------------- |
| **Off-by-one**       | Loops, array indices, pagination               |
| **Null/undefined**   | Missing data, failed fetches, optional fields  |
| **Race condition**   | Async code, shared state, ordering assumptions |
| **Type coercion**    | Strings vs numbers, truthy/falsy               |
| **Timezone issues**  | Date comparisons, display vs storage           |
| **Encoding issues**  | Unicode, URL encoding, special characters      |
| **Case sensitivity** | File paths, identifiers, comparisons           |
| **Floating point**   | Money calculations, equality checks            |
| **Cache staleness**  | Old data, invalidation missed                  |
| **State corruption** | Global state, leaked state between requests    |

### Red Flags in Bug Reports

| Red Flag                     | What It Often Means                    |
| ---------------------------- | -------------------------------------- |
| "Works on my machine"        | Environment difference                 |
| "Only happens sometimes"     | Race condition or state-dependent      |
| "Started happening recently" | Recent deploy caused it                |
| "Only for some users"        | Data-dependent or permission-dependent |
| "Works after refresh"        | Client state issue                     |
| "Only under load"            | Resource exhaustion or race condition  |
| "Can't reproduce"            | Missing context or intermittent        |

---

## Quick Reference: Common Mistakes

### Investigation Mistakes

| Mistake                             | Better Approach                               |
| ----------------------------------- | --------------------------------------------- |
| Jumping to fix before understanding | Reproduce first, understand second, fix third |
| Assuming you know the cause         | Follow the evidence                           |
| Fixing the symptom                  | Ask "why" until you find root cause           |
| Not reproducing locally             | You can't verify what you can't reproduce     |
| Ignoring related evidence           | Check logs, metrics, recent changes           |

### Fix Mistakes

| Mistake                 | Better Approach                          |
| ----------------------- | ---------------------------------------- |
| No test for the bug     | Write test that fails before fix         |
| Fix is too broad        | Minimal change that addresses root cause |
| Fix has side effects    | Change only what's necessary             |
| Fix without code review | More eyes catch more issues              |
| No documentation        | Document root cause and fix              |

### Deployment Mistakes

| Mistake                        | Better Approach                   |
| ------------------------------ | --------------------------------- |
| Deploy to everyone immediately | Canary or gradual rollout         |
| Deploy and walk away           | Monitor after deploy              |
| Deploy Friday evening          | Deploy when you can watch it      |
| No rollback plan               | Know how to undo before deploying |
| Don't verify in production     | Confirm fix works for real users  |

### Learning Mistakes

| Mistake                      | Better Approach                     |
| ---------------------------- | ----------------------------------- |
| Close issue and forget       | Document learnings                  |
| Blame the person             | Fix the system that allowed the bug |
| Don't check for similar bugs | Audit similar code                  |
| Don't update process         | Improve to prevent recurrence       |
| No follow-up on action items | Track and complete improvements     |

---

## Templates

### Bug Investigation Notes

```markdown
## Bug: [Short description]

**Issue**: [link]
**Reported**: [date, by whom]
**Severity**: [Critical/High/Medium/Low]

### Observed Behavior

[What's happening]

### Expected Behavior

[What should happen]

### Reproduction Steps

1. [Step 1]
2. [Step 2]
3. [Bug occurs]

### Environment

- Browser/Device:
- User/Account:
- Environment:
- Version/Deploy:

### Evidence Collected

- Logs: [link or snippet]
- Error: [exact message]
- Screenshots: [if applicable]

### Investigation Notes

- [What I tried]
- [What I found]
- [Current hypothesis]

### Root Cause

[Once identified]

### Fix Plan

[Proposed solution]
```

### Bug Fix PR Description

```markdown
## Fixes: [ISSUE-123]

### Bug Summary

[One sentence: what was broken]

### Root Cause

[Why it was broken]

### The Fix

[What this PR changes]

### Testing

- [ ] Regression test added
- [ ] Verified bug no longer reproduces
- [ ] Verified no side effects

### Deployment Notes

[Any special considerations for deploying this fix]
```

### Bug Fix Checklist

```markdown
## Before Starting

- [ ] I can reproduce the bug
- [ ] I understand what correct behavior looks like
- [ ] I've checked recent changes for cause

## Investigation

- [ ] I understand the root cause (not just symptom)
- [ ] I've documented my findings
- [ ] I've considered if this exists elsewhere

## The Fix

- [ ] Regression test written (fails before fix)
- [ ] Fix addresses root cause
- [ ] Fix is minimal and safe
- [ ] Code review approved

## Deployment

- [ ] Tested in staging
- [ ] Deployed with monitoring
- [ ] Verified in production
- [ ] Communicated with stakeholders

## Follow-up

- [ ] Issue closed with documentation
- [ ] Learnings documented
- [ ] Prevention measures considered
```

---

## How to Use This Checklist

### For Minor Bugs

Focus on: Sections 0-2, 6-7, 9-10

### For Significant Bugs

Focus on: Sections 0-10

### For Production Incidents

Complete all sections including Section 12

### When You're Stuck Debugging

Focus on: Section 4 (Root Cause), Quick Reference tables

### For Post-Incident Review

Focus on: Sections 11-12

### For Bug Fix Code Review

Focus on: Section 7 (Code Review Focus)
