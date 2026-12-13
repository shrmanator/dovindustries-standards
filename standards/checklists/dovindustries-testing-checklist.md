# Testing & Regression Testing Checklist

**Timeless Principles for Software Testing**

Testing is not about proving your code works. It's about **finding the bugs before your users do**.

---

## 0) The Testing Mindset

### Philosophy

- [ ] Am I testing to **find bugs** or to **check boxes**?
- [ ] Am I testing **behavior** or **implementation**?
- [ ] Would this test **fail if the feature broke**?
- [ ] Would this test **pass if the feature works differently but correctly**?
- [ ] Am I testing what **matters** or what's **easy to test**?
- [ ] If this test fails, will I **know what's broken**?

### The Right Questions

- [ ] What's the **worst thing** that could go wrong?
- [ ] What **has** gone wrong before? (Check incident history, bug reports)
- [ ] What are the **assumptions** in this code that could be violated?
- [ ] Where are the **boundaries**? (Between systems, between valid/invalid input)
- [ ] What happens with **bad data**? **No data**? **Too much data**?

### Cost-Benefit Thinking

- [ ] What's the **cost of a bug** in this code? (User impact, revenue, data loss)
- [ ] What's the **cost of this test**? (Write time, run time, maintenance)
- [ ] Is this test **worth the maintenance burden** it will create?
- [ ] Am I testing at the **right level** of the pyramid?

### What You Run It Against

- [ ] Could this check **fail** in the environment I am running it in? If the
      environment cannot exhibit the failure, a pass proves nothing — and it
      will still get written down as if it did.
- [ ] Am I testing the **generated surface** or just the helper behind it? A
      passing unit test over a list-builder says nothing about whether the route
      emits the list.
- [ ] Has this check been **seen to fail**? Delete the wiring, watch it go red,
      restore it. A check that has only ever passed is an assumption with a
      green tick beside it.
- [ ] Does anything crossing an I/O boundary get **driven end to end at least
      once**, rather than only against a mock?

If the project's `AGENTS.md` documents what to verify against, follow its
worked examples.

**The goal is confidence, not coverage.**

---

## 1) Test Strategy

### What to Test (Prioritized)

1. **Critical paths**: User journeys that must never break (auth, payments, core workflows)
2. **Money paths**: Anything involving transactions, billing, financial calculations
3. **Data integrity**: Writes, migrations, transformations that could corrupt data
4. **Security boundaries**: Auth, authorization, input validation, access control
5. **Integration points**: External APIs, databases, third-party services
6. **Complex logic**: Algorithms, state machines, business rules with many branches
7. **Edge cases with history**: Things that have broken before
8. **Regression triggers**: Code areas that frequently cause bugs

### What NOT to Test (or Test Lightly)

- [ ] Framework behavior (trust the framework tests)
- [ ] Trivial code (simple getters, pass-through functions)
- [ ] Third-party library internals
- [ ] Implementation details that may change
- [ ] UI layout (unless it's functionally critical)
- [ ] Generated code

### Test Pyramid Balance

```
        /\
       /  \      E2E Tests (Few, Slow, High Confidence)
      /----\
     /      \    Integration Tests (Some, Medium Speed)
    /--------\
   /          \  Unit Tests (Many, Fast, Focused)
  /------------\
```

- [ ] **Unit tests**: Fast, isolated, test one thing
- [ ] **Integration tests**: Test components working together
- [ ] **E2E tests**: Test complete user journeys
- [ ] Ratio is roughly **70/20/10** (unit/integration/E2E)
- [ ] If pyramid is inverted: tests are slow, flaky, and hard to maintain

### Test Boundaries

- [ ] **Unit tests** mock external dependencies
- [ ] **Integration tests** use real database, mock external services
- [ ] **E2E tests** use real everything (or production-like environment)
- [ ] Boundaries are **consistent** across the codebase

---

## 2) Unit Testing

### What Makes a Good Unit Test

- [ ] Tests **one behavior** (one reason to fail)
- [ ] **Fast** (< 100ms, ideally < 10ms)
- [ ] **Isolated** (no shared state, no test order dependence)
- [ ] **Deterministic** (same input → same result, always)
- [ ] **Readable** (test name describes the behavior being tested)
- [ ] **Maintainable** (doesn't break when implementation changes)

### Test Structure (Arrange-Act-Assert)

```
// Arrange: Set up the preconditions
// Act: Execute the behavior being tested
// Assert: Verify the expected outcome
```

- [ ] Each section is **clearly separated**
- [ ] Arrange is **minimal** (only what's needed for this test)
- [ ] Act is **one action** (call one function/method)
- [ ] Assert is **specific** (check exact expected values)

### Naming Convention

- [ ] Test name describes **what** is being tested
- [ ] Test name describes **expected behavior**
- [ ] Test name describes **conditions/context**
- [ ] Example: `calculateTax_withZeroIncome_returnsZero`
- [ ] When test fails, name tells you **what broke**

### Edge Cases to Cover

- [ ] **Empty/null/undefined** inputs
- [ ] **Boundary values** (0, 1, max, max+1, min, min-1)
- [ ] **Invalid types** (string where number expected)
- [ ] **Malformed data** (bad JSON, invalid dates)
- [ ] **Unicode and special characters**
- [ ] **Very large inputs** (long strings, big numbers, many items)
- [ ] **Concurrent access** (if applicable)
- [ ] **Time-dependent behavior** (timezones, DST, leap years)

### Mocking Principles

- [ ] Mock **external dependencies**, not internal implementation
- [ ] Mock at **boundaries** (network, filesystem, database, time)
- [ ] Mocks **behave like the real thing** (same interface, realistic responses)
- [ ] Don't mock **what you own** (unless necessary for isolation)
- [ ] Verify **interactions** only when interaction is the behavior being tested
- [ ] **Minimize mocks** (if everything is mocked, what are you testing?)

---

## 3) Integration Testing

### What Integration Tests Verify

- [ ] Components **work together correctly**
- [ ] **Data flows** through the system as expected
- [ ] **Database queries** return correct results
- [ ] **API contracts** are honored
- [ ] **Error handling** works across component boundaries
- [ ] **Transactions** commit/rollback correctly

### Database Testing

- [ ] Tests use **isolated database state** (no interference between tests)
- [ ] Database is **reset between tests** (or use transactions that rollback)
- [ ] **Migrations** are tested (up and down)
- [ ] **Indexes** are present (queries perform acceptably)
- [ ] **Constraints** are enforced (foreign keys, unique, not null)
- [ ] Tests work with **realistic data volumes** (not just 3 rows)

### API Testing

- [ ] **Happy path** returns expected response
- [ ] **Error cases** return appropriate status codes and messages
- [ ] **Validation errors** are clear and helpful
- [ ] **Auth/authz** is enforced (unauthorized returns 401/403, not 500)
- [ ] **Rate limiting** works (if applicable)
- [ ] **Idempotency** works for mutations (if applicable)
- [ ] **Response shapes** match contracts/types

### External Service Testing

- [ ] External services are **mocked consistently**
- [ ] Mock responses are **realistic** (based on real API responses)
- [ ] **Error responses** from externals are tested
- [ ] **Timeouts** are tested
- [ ] **Retry behavior** is tested
- [ ] Tests don't **hit real external services** (no surprise bills, no flakiness)

---

## 4) End-to-End Testing

### E2E Test Selection

- [ ] Test **critical user journeys** only (not every possible path)
- [ ] Test **happy paths** thoroughly
- [ ] Test **key error scenarios** (payment failure, auth expiry)
- [ ] Test **cross-browser only if necessary** (know your user base)
- [ ] Each E2E test has **clear business value**

### E2E Test Quality

- [ ] Tests are **stable** (not flaky)
- [ ] Tests **wait correctly** (not arbitrary sleeps)
- [ ] Tests use **reliable selectors** (data-testid, not CSS classes)
- [ ] Tests are **independent** (can run in any order)
- [ ] Tests **clean up after themselves**
- [ ] Tests work in **CI environment** (headless, containerized)

### E2E Test Performance

- [ ] Individual test runs in **< 30 seconds** (ideally < 10)
- [ ] Full E2E suite runs in **< 10 minutes** (ideally < 5)
- [ ] Tests **parallelize** where possible
- [ ] Slow tests are **tagged** and can be run separately

### E2E Anti-Patterns

- [ ] ❌ Testing everything E2E (use the right level of the pyramid)
- [ ] ❌ Arbitrary `sleep()` calls (use proper waits)
- [ ] ❌ Flaky selectors that break on UI changes
- [ ] ❌ Tests that depend on specific database state
- [ ] ❌ Tests that can't run in parallel
- [ ] ❌ Tests that are slow because of poor setup/teardown

### Agent Pre-Push Verification Bar

Field bugs routinely ship with green unit tests and no end-to-end browser
pass: a sign-up hand-off whose mocked-router test asserted the broken
behavior, a brand tint that desaturated to white on a real phone, overlays
surviving navigation. Mocks cannot catch a cancelled
route transition or a color that dies on a dark OLED. Before pushing:

- [ ] **Drive the complete user journey in a real browser against the
      production build** (build and start it the way production does, then drive it with a
      browser-automation tool), not just
      the changed screen — including navigation legs into and out of the flow
- [ ] **Both auth states** (signed in, signed out/anonymous) for any flow
      that saves, alerts, or redirects
- [ ] **Anything touching routing, auth, overlays, or timing** gets the
      browser pass even when the diff is one line — the one-line fixes were
      the ones that broke
- [ ] **Batch related changes and verify the batch** — a push-fix-push
      cascade ships intermediate broken states to whoever merges fast
- [ ] Verify against a **freshly started server on a fresh port** — a stale
      server over a rebuilt `.next` serves dead chunks and fakes failures
      (and hides real ones)

---

## 5) Regression Testing

### Regression Prevention

- [ ] **Every bug fix includes a test** that would have caught it
- [ ] Tests are added **before the fix** (verify test fails first)
- [ ] Bug is documented in test (link to issue/incident)
- [ ] Test covers the **root cause**, not just the symptom
- [ ] Similar bugs are considered (if X broke, could Y break similarly?)

### Regression Test Suite

- [ ] **Critical regressions** are in fast-running suite (runs on every commit)
- [ ] **All regressions** are in full suite (runs on PR/merge)
- [ ] Suite is **fast enough to run frequently**
- [ ] Suite is **stable** (no flaky tests)
- [ ] Failed tests **block deployment**

### Regression Risk Assessment

For each change, ask:

- [ ] What **worked before** that might break now?
- [ ] What code **depends on** what I changed?
- [ ] What code **calls** what I changed?
- [ ] What **assumptions** might I have violated?
- [ ] Are there **implicit contracts** I might have broken?

### Regression Test Strategy by Change Type

| Change Type        | Test Focus                                                     |
| ------------------ | -------------------------------------------------------------- |
| Bug fix            | Test for that specific bug + related scenarios                 |
| New feature        | New tests + run existing tests for affected areas              |
| Refactor           | Existing tests should still pass; add tests if coverage is low |
| Dependency update  | Run full suite; focus on areas using that dependency           |
| Database migration | Test migration + test queries on migrated data                 |
| API change         | Contract tests + downstream consumer tests                     |
| Config change      | Tests for affected code paths + deployment verification        |

---

## 6) Test Quality

### Tests That Actually Catch Bugs

- [ ] Test would **fail if feature broke** (mutation testing mindset)
- [ ] Test checks **actual behavior**, not just "didn't throw"
- [ ] Assertions are **specific** (`equals`, not `truthy`)
- [ ] Tests check **important side effects**, not just return values
- [ ] Tests verify **error messages/codes**, not just "an error occurred"

### Avoiding False Confidence

- [ ] Tests don't just check that **code runs** (weak assertions)
- [ ] Tests don't **duplicate implementation** (testing it does what it does)
- [ ] Mocks aren't so heavy that tests **pass even if production breaks**
- [ ] Tests aren't **tautological** (testing that mock returns what you told it to)
- [ ] High coverage doesn't mean **important things are covered**

### Test Code Quality

- [ ] Tests are **readable by humans** (not just by you, today)
- [ ] Tests have **no logic** (no if/else, minimal loops)
- [ ] **Setup is minimal** and relevant to the test
- [ ] **Helper functions** for common setup are DRY but readable
- [ ] Tests **document expected behavior** (they're living documentation)
- [ ] **Duplication is sometimes OK** (test clarity > DRY)

### Test Failure Quality

- [ ] Failed test **clearly indicates what broke**
- [ ] Error message shows **expected vs actual**
- [ ] Test name tells you **what scenario failed**
- [ ] You can **debug quickly** from failure message alone
- [ ] Failed tests don't **cascade** (one bug = one failure, not fifty)

---

## 7) Test Data & State

### Test Data Principles

- [ ] Tests create **their own data** (don't depend on seeded data)
- [ ] Test data is **minimal** (only what's needed for the test)
- [ ] Test data is **realistic** (valid formats, reasonable values)
- [ ] Test data uses **factories/builders** (not copy-pasted objects)
- [ ] Sensitive data is **never in tests** (no real emails, no real secrets)

### Test Isolation

- [ ] Tests **don't share state** (no global variables, no shared database rows)
- [ ] Tests can **run in any order**
- [ ] Tests can **run in parallel**
- [ ] Each test **cleans up after itself** (or uses transactions)
- [ ] Failed test doesn't **break subsequent tests**

### Managing Test State

- [ ] Database state reset is **fast** (truncate, not drop/create)
- [ ] Use **transactions** where possible (rollback instead of cleanup)
- [ ] Shared resources have **unique identifiers per test** (avoid collisions)
- [ ] Time-dependent tests **mock time**, not use actual time
- [ ] Random values are **seeded** for reproducibility

### Test Data Anti-Patterns

- [ ] ❌ Shared "golden" database that tests modify
- [ ] ❌ Tests that must run in specific order
- [ ] ❌ Tests that use `sleep()` to wait for state
- [ ] ❌ Tests with IDs hardcoded from another test
- [ ] ❌ Tests that break when run in parallel

---

## 8) Flaky Tests

### Flaky Test Zero Tolerance

- [ ] Flaky tests are **tracked and fixed immediately**
- [ ] Known flaky tests are **quarantined**, not ignored
- [ ] Flaky test rate is **monitored** as a metric
- [ ] Root cause is **always identified** (not just "retry and hope")
- [ ] Team **agrees** that flaky tests are unacceptable

### Common Flakiness Causes

| Cause                     | Fix                                                   |
| ------------------------- | ----------------------------------------------------- |
| Race conditions           | Proper waits, synchronization, deterministic ordering |
| Time dependence           | Mock time, use time-agnostic assertions               |
| Test order dependence     | Isolate tests, reset state properly                   |
| Shared state              | Each test creates own data                            |
| Network dependence        | Mock external services                                |
| Resource exhaustion       | Clean up properly, use resource pools                 |
| Floating point comparison | Use epsilon comparison or round                       |
| Unordered collections     | Sort before comparing or use set comparison           |

### Debugging Flaky Tests

- [ ] Can I **reproduce locally**? (run same test 100x)
- [ ] Does it fail at **specific times**? (timezone, DST, midnight)
- [ ] Does it fail **under load**? (resource contention)
- [ ] Does it fail **in specific order**? (state pollution)
- [ ] Does it fail **in CI only**? (environment difference)
- [ ] What's **different** when it fails vs passes? (logs, timing)

### Flaky Test Response

1. **Quarantine immediately** (don't let it block others)
2. **Investigate within 24 hours** (don't let it rot)
3. **Fix the root cause** (not just add retries)
4. **Add monitoring** (detect if it regresses)
5. **Document the fix** (help future debugging)

---

## 9) Test Performance

### Test Speed Goals

| Test Type               | Target  | Max Acceptable |
| ----------------------- | ------- | -------------- |
| Single unit test        | < 10ms  | < 100ms        |
| Unit test suite         | < 30s   | < 2min         |
| Single integration test | < 1s    | < 5s           |
| Integration suite       | < 5min  | < 15min        |
| Single E2E test         | < 10s   | < 30s          |
| E2E suite               | < 5min  | < 15min        |
| Full test suite         | < 10min | < 30min        |

### Keeping Tests Fast

- [ ] Tests don't do **unnecessary setup**
- [ ] Database operations are **minimized** (batch inserts, use transactions)
- [ ] External calls are **mocked** (no network latency)
- [ ] Heavy operations are **cached** across tests where safe
- [ ] Tests **parallelize** where possible
- [ ] Slow tests are **identified and optimized**

### Test Performance Anti-Patterns

- [ ] ❌ `sleep()` calls for timing
- [ ] ❌ Creating more data than needed
- [ ] ❌ Not reusing expensive setup (when safe)
- [ ] ❌ Running database migrations per test
- [ ] ❌ Starting/stopping servers per test
- [ ] ❌ Making real network calls

### Parallelization

- [ ] Tests are **isolated** (prerequisite for parallelization)
- [ ] Database tests use **separate schemas/databases** or **transactions**
- [ ] File tests use **unique temp directories**
- [ ] Tests don't **share ports** or other scarce resources
- [ ] CI is configured for **parallel execution**

---

## 10) CI/CD Integration

### Tests in CI Pipeline

- [ ] **Unit tests** run on every push (< 5 min)
- [ ] **Integration tests** run on every PR (< 15 min)
- [ ] **E2E tests** run before merge (< 15 min)
- [ ] **Full suite** runs on main branch (nightly if too slow)
- [ ] **Failed tests block merge**

### CI Test Environment

- [ ] CI environment **matches production** (same versions, same config)
- [ ] Tests run in **isolated containers** (no state leakage between runs)
- [ ] **Secrets** are managed properly (not in test code)
- [ ] **Database** is provisioned fresh for each run
- [ ] **External services** are mocked or use test instances

### Test Reporting

- [ ] Failed tests show **clear error messages**
- [ ] **Logs** are captured for failed tests
- [ ] **Screenshots/videos** captured for failed E2E tests
- [ ] Test **duration** is tracked (catch slowdowns early)
- [ ] **Flaky test rate** is tracked
- [ ] **Coverage** is tracked (but not as a vanity metric)

### Deployment Gates

- [ ] **All tests pass** before deploy (no exceptions)
- [ ] **No new flaky tests** introduced
- [ ] **Coverage** doesn't decrease (if tracked)
- [ ] **Security scans** pass (if in pipeline)
- [ ] **Performance benchmarks** don't regress (if tracked)

---

## 11) Test Coverage

### Coverage Philosophy

- [ ] Coverage measures **what code ran**, not **what was verified**
- [ ] 100% coverage ≠ bug-free code
- [ ] Low coverage in critical paths **is a problem**
- [ ] High coverage in trivial code **is wasted effort**
- [ ] **Branch coverage** > line coverage

### Coverage Targets (Reasonable)

| Area                    | Target |
| ----------------------- | ------ |
| Critical business logic | 90%+   |
| Core utilities          | 80%+   |
| API handlers            | 70%+   |
| Overall                 | 60-80% |

### Coverage Anti-Patterns

- [ ] ❌ Chasing 100% coverage (diminishing returns)
- [ ] ❌ Writing tests just to increase coverage
- [ ] ❌ Excluding files to hit targets
- [ ] ❌ Testing implementation instead of behavior
- [ ] ❌ Treating coverage as the only quality metric

### Coverage Done Right

- [ ] Coverage shows **untested code paths** (find blind spots)
- [ ] **Critical paths** have high coverage (verify important code)
- [ ] **New code** doesn't decrease overall coverage
- [ ] Coverage reports show **branches**, not just lines
- [ ] Use coverage to **guide**, not to **mandate**

---

## 12) Testing in Production

### Observability as Testing

- [ ] **Errors** are detected and alerted on
- [ ] **Anomalies** in metrics trigger investigation
- [ ] **User complaints** are treated as test failures
- [ ] **Logs** enable debugging production issues
- [ ] **Traces** show request flow through the system

### Canary Testing

- [ ] New code is deployed to **small percentage first**
- [ ] **Metrics** are compared between canary and baseline
- [ ] **Automatic rollback** if canary shows problems
- [ ] **Gradual rollout** with increasing percentage

### Feature Flags as Testing

- [ ] Features launch **disabled** (dark launch)
- [ ] Features enable for **internal users first**
- [ ] Features enable for **small percentage** of real users
- [ ] **Metrics** tracked per feature flag state
- [ ] **Quick disable** if problems emerge

### Synthetic Monitoring

- [ ] **Health checks** verify system is up
- [ ] **Smoke tests** run against production periodically
- [ ] **Critical paths** are tested end-to-end
- [ ] **Alerts** fire if synthetic tests fail
- [ ] Tests don't **affect real data** (use test accounts)

---

## 13) Advanced Testing Techniques

### Property-Based Testing

Instead of testing specific examples, test that **properties hold for all inputs**:

- [ ] **Invariants**: Properties that must always be true
- [ ] **Round-trip**: `decode(encode(x)) === x`
- [ ] **Idempotence**: `f(f(x)) === f(x)` where applicable
- [ ] **Commutativity**: Order shouldn't matter where it shouldn't
- [ ] **Bounds**: Output always within expected range

When to use:

- [ ] Parsing/serialization
- [ ] Mathematical operations
- [ ] State machines
- [ ] Data transformations
- [ ] Anything with clear invariants

### Mutation Testing

**Question your tests**: Would they catch bugs?

- [ ] Mutation testing **changes code** and verifies tests fail
- [ ] **Surviving mutants** reveal weak tests
- [ ] Focus on **critical code paths**
- [ ] Use to **validate test quality**, not as a gate

### Chaos Engineering (for Distributed Systems)

- [ ] **Kill services** randomly—does system recover?
- [ ] **Inject latency**—does system timeout gracefully?
- [ ] **Fill disks**—does system handle resource exhaustion?
- [ ] **Corrupt packets**—does system handle network issues?
- [ ] **Clock skew**—does system handle time drift?

### Contract Testing

For services with consumers:

- [ ] **Provider tests** verify API matches contract
- [ ] **Consumer tests** verify expectations match provider
- [ ] **Breaking changes** are detected before deploy
- [ ] Contracts are **versioned** and **documented**

### Load Testing

- [ ] **Baseline performance** is established
- [ ] **Target load** is defined (expected traffic × safety margin)
- [ ] Tests verify system handles **normal load**
- [ ] Tests identify **breaking point**
- [ ] **Degradation** is graceful under overload

### Fault Injection

- [ ] **Database failures** are simulated
- [ ] **Network partitions** are simulated
- [ ] **Third-party outages** are simulated
- [ ] **Resource exhaustion** is simulated
- [ ] System **recovers** when faults clear

---

## 14) Test Effectiveness

### Measuring Test Value

- [ ] **Bug escape rate**: How many bugs reach production?
- [ ] **Mean time to detect**: How quickly do tests catch bugs?
- [ ] **Test/bug ratio**: Are tests catching the bugs that matter?
- [ ] **Flaky test rate**: What percentage of tests are unreliable?
- [ ] **Test maintenance cost**: How much time spent on test upkeep?

### Questions to Ask

- [ ] If I deleted this test, **would we notice**?
- [ ] Has this test **ever caught a bug**?
- [ ] Is this test **worth the maintenance cost**?
- [ ] Does this test give **false confidence**?
- [ ] Would **mutation testing** show this test is weak?

### Test Portfolio Analysis

Periodically review:

- [ ] Which tests **catch the most bugs**? (keep and improve)
- [ ] Which tests **never fail**? (maybe too weak or too trivial)
- [ ] Which tests **fail frequently**? (either catching bugs or flaky)
- [ ] Which tests are **slowest**? (optimize or move to different tier)
- [ ] What **isn't tested** that should be? (risk analysis)

### The Ultimate Test

> **If production broke right now, would your tests have caught it?**

If the answer is "probably not," you have the wrong tests.

---

## Quick Reference: Common Testing Mistakes

### Strategy Mistakes

| Mistake                              | Better Approach                               |
| ------------------------------------ | --------------------------------------------- |
| Testing everything at E2E level      | Use test pyramid; E2E for critical paths only |
| No tests for bug fixes               | Every fix needs a regression test             |
| Testing implementation, not behavior | Test what it does, not how it does it         |
| Ignoring flaky tests                 | Fix or quarantine immediately                 |
| Coverage as a goal                   | Coverage as a guide to find gaps              |

### Test Design Mistakes

| Mistake                 | Better Approach                              |
| ----------------------- | -------------------------------------------- |
| Test does too much      | One behavior per test                        |
| Test name is vague      | Name describes scenario and expected outcome |
| Weak assertions         | Assert specific expected values              |
| Testing private methods | Test through public interface                |
| Complex test logic      | Tests should have no branches/loops          |

### Test Data Mistakes

| Mistake                    | Better Approach                        |
| -------------------------- | -------------------------------------- |
| Shared test database state | Each test creates its own data         |
| Hardcoded IDs              | Use factories, let database assign IDs |
| Real data in tests         | Use realistic but fake data            |
| Too much setup             | Minimal data needed for each test      |
| Tests depend on order      | Each test is independent               |

### Performance Mistakes

| Mistake              | Better Approach                  |
| -------------------- | -------------------------------- |
| `sleep()` for timing | Proper waits, poll for condition |
| Real external calls  | Mock external services           |
| Database per test    | Use transactions, rollback       |
| No parallelization   | Design for parallel execution    |
| Slow setup per test  | Shared setup where safe          |

---

## Templates

### Unit Test Template

```
describe('[Unit/Function being tested]', () => {
  describe('[Method/Scenario]', () => {
    it('[expected behavior] when [conditions]', () => {
      // Arrange
      const input = createTestInput({ /* minimal data */ });

      // Act
      const result = functionBeingTested(input);

      // Assert
      expect(result).toEqual(expectedValue);
    });

    it('throws [ErrorType] when [invalid condition]', () => {
      // Arrange
      const invalidInput = createTestInput({ /* invalid data */ });

      // Act & Assert
      expect(() => functionBeingTested(invalidInput))
        .toThrow(ExpectedError);
    });
  });
});
```

### Integration Test Template

```
describe('[Feature/API endpoint]', () => {
  beforeEach(async () => {
    // Reset database state
    await resetDatabase();
  });

  it('returns [expected result] for [scenario]', async () => {
    // Arrange
    await createTestData({ /* setup */ });

    // Act
    const response = await apiCall({ /* params */ });

    // Assert
    expect(response.status).toBe(200);
    expect(response.body).toMatchObject({ /* expected shape */ });

    // Verify side effects
    const dbRecord = await getRecord(id);
    expect(dbRecord.field).toBe(expectedValue);
  });
});
```

### Regression Test Template

```
/**
 * Regression test for: [ISSUE-123]
 *
 * Bug: [Brief description of the bug]
 * Root cause: [What caused it]
 * Fix: [How it was fixed]
 */
it('handles [edge case] correctly (regression: ISSUE-123)', () => {
  // This specific scenario caused [bug description]
  const input = { /* exact input that triggered the bug */ };

  const result = functionBeingTested(input);

  expect(result).toEqual(expectedCorrectBehavior);
});
```

### Test Review Checklist

```markdown
## Test Review Checklist

- [ ] Tests cover the new/changed functionality
- [ ] Tests cover error cases
- [ ] Tests would fail if the feature broke
- [ ] Tests are readable and maintainable
- [ ] No flaky test indicators (sleep, timing, shared state)
- [ ] Test names describe behavior clearly
- [ ] Assertions are specific (not just "truthy")
- [ ] Mocks are minimal and realistic
- [ ] No hardcoded IDs or test order dependence
- [ ] Tests run fast enough
```

---

## How to Use This Checklist

### For Adding Tests to New Code

Focus on: Sections 1, 2, 6, 7

### For Debugging Flaky Tests

Focus on: Section 8

### For Reviewing Test Quality

Focus on: Sections 6, 7, 14, Common Mistakes

### For Improving Test Suite

Focus on: Sections 9, 10, 11, 14

### For Regression Prevention

Focus on: Section 5

### For Test Strategy Decisions

Focus on: Sections 0, 1, 12, 13

### For Distributed Systems

Focus on: Sections 12, 13 (Chaos, Contract, Load Testing)

### For High-Stakes Code (payments, security, data integrity)

Complete all sections; add property-based and mutation testing
