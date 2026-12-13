# Code Smells Checklist

**The Canonical Reference for Detecting Rot in Software**

Code smells are not bugs. They are **symptoms of deeper problems** — structural weaknesses that make code harder to understand, change, and trust.

A smell doesn't mean the code is wrong. It means the code is **asking to be examined**.

> _"A code smell is a surface indication that usually corresponds to a deeper problem in the system."_
> — Martin Fowler

---

## 0) The Philosophy of Smells

### What Smells Indicate

Smells are heuristics. They point to:

- **Violated principles** (SOLID, DRY, YAGNI, KISS)
- **Missing abstractions** (concepts not named)
- **Wrong abstractions** (forced structures)
- **Accumulated complexity** (entropy over time)
- **Communication failures** (intent not expressed)

### The Refactoring Mindset

- [ ] Smells are **opportunities**, not failures
- [ ] Fix smells **before they compound**
- [ ] Refactor in **small, safe steps**
- [ ] Tests enable **confident refactoring**
- [ ] Perfect is the enemy of **good enough**

### The Prime Directive

> **Code is read far more often than it is written.**

Every smell degrades readability. Readability is **not optional** — it is the primary measure of code quality.

---

## 1) Bloaters

_Code that has grown too large to handle effectively._

### Long Method / Function

**Smell**: Function is too long to understand at a glance.

- [ ] Function exceeds **~20 lines** (a signal to look closer; the enforced limit is 75)
- [ ] Multiple **levels of abstraction** in one function
- [ ] Need to **scroll** to see the whole function
- [ ] Function has **multiple responsibilities**
- [ ] Lots of **local variables**
- [ ] Deep **nesting** (if inside if inside if)

**Why it smells**: Long functions hide intent, mix abstraction levels, and resist testing.

**Refactoring**: Extract Method, Replace Temp with Query, Decompose Conditional.

```
// Smell: 50-line function doing many things
function processOrder(order) {
  // validate
  // calculate totals
  // apply discounts
  // check inventory
  // charge payment
  // send confirmation
  // update analytics
}

// Better: Each step is its own function
function processOrder(order) {
  validateOrder(order);
  const totals = calculateTotals(order);
  const finalPrice = applyDiscounts(totals, order.customer);
  reserveInventory(order.items);
  chargePayment(order.customer, finalPrice);
  sendConfirmation(order);
}
```

### Large Class / Module

**Smell**: Class has too many responsibilities or too much code.

- [ ] Class exceeds **~200-300 lines**
- [ ] Class has **many instance variables**
- [ ] Class has **unrelated methods**
- [ ] Class name includes **"And"** or **"Manager"** or **"Handler"**
- [ ] Changes to class happen for **unrelated reasons**

**Why it smells**: God classes know too much, do too much, and change for every reason. They violate Single Responsibility.

**Refactoring**: Extract Class, Extract Subclass, Replace Conditional with Polymorphism.

### Long Parameter List

**Smell**: Function takes too many parameters.

- [ ] More than **3-4 parameters**
- [ ] Parameters are **related to each other**
- [ ] Same parameters passed to **multiple functions**
- [ ] **Boolean parameters** that change behavior

**Why it smells**: Hard to remember order, hard to understand call sites, indicates missing object.

**Refactoring**: Introduce Parameter Object, Preserve Whole Object, Replace Parameter with Method Call.

```
// Smell
function createUser(firstName, lastName, email, street, city, zip, country, phone) {}

// Better: Group related parameters
function createUser(name: Name, address: Address, contact: ContactInfo) {}

// Or use object parameter
function createUser(userData: CreateUserInput) {}
```

### Primitive Obsession

**Smell**: Using primitives instead of small objects for simple tasks.

- [ ] **Strings** used for structured data (phone, email, money, dates)
- [ ] **Numbers** used for IDs, amounts, measurements without units
- [ ] **Arrays** used for fixed structures (use objects/tuples)
- [ ] **Magic strings/numbers** instead of constants or enums
- [ ] **Validation repeated** everywhere the primitive is used

**Why it smells**: Primitives don't express intent, don't validate themselves, and spread validation logic everywhere.

**Refactoring**: Replace Primitive with Object, Introduce Value Object, Replace Type Code with Class.

```
// Smell: Primitives everywhere
function sendMoney(amount: number, currency: string, toAccount: string) {}
sendMoney(100, "USD", "1234567890"); // What's what?

// Better: Value objects
function sendMoney(amount: Money, toAccount: AccountNumber) {}
sendMoney(Money.usd(100), new AccountNumber("1234567890"));
```

### Data Clumps

**Smell**: Same group of data appears together repeatedly.

- [ ] Same **3+ parameters** passed together to multiple functions
- [ ] Same **fields** appear in multiple classes
- [ ] Changing one **requires changing the others**

**Why it smells**: The grouping is a concept that deserves a name. Missing abstraction.

**Refactoring**: Extract Class, Introduce Parameter Object.

```
// Smell: Same fields everywhere
class Order { startDate, endDate, ... }
class Rental { startDate, endDate, ... }
function isInRange(date, startDate, endDate) {}

// Better: Extract the concept
class DateRange { start, end, contains(date) {} }
class Order { period: DateRange, ... }
```

---

## 2) Object-Orientation Abusers

_Misuse of OO principles or failure to use them when appropriate._

### Switch Statements / Long Conditionals

**Smell**: Same switch/if-else appears in multiple places based on type.

- [ ] **Switch on type** to determine behavior
- [ ] **Same condition** checked in multiple places
- [ ] Adding a type requires **changing multiple files**
- [ ] Conditionals have **many branches** (> 3-4)

**Why it smells**: Type-based switching is often polymorphism waiting to be discovered. Violates Open/Closed.

**Refactoring**: Replace Conditional with Polymorphism, Replace Type Code with State/Strategy.

```
// Smell: Type switching
function calculatePay(employee) {
  switch (employee.type) {
    case 'hourly': return employee.hours * employee.rate;
    case 'salaried': return employee.salary / 12;
    case 'commissioned': return employee.sales * employee.commission;
  }
}

// Better: Polymorphism
interface Employee { calculatePay(): Money }
class HourlyEmployee implements Employee { calculatePay() { return this.hours * this.rate; } }
class SalariedEmployee implements Employee { calculatePay() { return this.salary / 12; } }
```

### Temporary Field

**Smell**: Object fields only used in certain circumstances.

- [ ] Fields are **null/undefined** most of the time
- [ ] Fields only set for **certain operations**
- [ ] Need to check if field is set **before using**

**Why it smells**: Makes object state confusing. Breaks expectations about what an object contains.

**Refactoring**: Extract Class, Introduce Null Object, Replace Conditional with Polymorphism.

### Refused Bequest

**Smell**: Subclass doesn't use inherited methods or properties.

- [ ] Subclass **overrides methods to do nothing**
- [ ] Subclass doesn't use **most inherited behavior**
- [ ] Inheritance used for **code reuse**, not true "is-a" relationship
- [ ] Subclass **throws NotImplemented** for inherited methods

**Why it smells**: Inheritance hierarchy is wrong. Composition might be better.

**Refactoring**: Replace Inheritance with Delegation, Push Down Method, Extract Superclass.

### Parallel Inheritance Hierarchies

**Smell**: Creating a subclass in one hierarchy requires creating one in another.

- [ ] Two class hierarchies **mirror each other**
- [ ] Classes have **matching names** (ModelProcessor, ViewProcessor, etc.)
- [ ] Adding a type requires **adding to both hierarchies**

**Why it smells**: Hierarchies are coupled. Changes ripple across multiple files.

**Refactoring**: Move Method, Move Field to consolidate hierarchies.

---

## 3) Change Preventers

_Code that makes changes difficult and risky._

### Divergent Change

**Smell**: One class is commonly changed for many different reasons.

- [ ] Class modified for **unrelated features**
- [ ] Different **developers/teams** modify the same class
- [ ] Class is a **merge conflict hotspot**

**Why it smells**: Violates Single Responsibility Principle. Too many reasons to change.

**Refactoring**: Extract Class (one per axis of change).

### Shotgun Surgery

**Smell**: A single change requires many small changes in different classes.

- [ ] Simple feature requires **touching many files**
- [ ] Same kind of change **repeated** in multiple places
- [ ] Easy to **miss one** of the places that needs changing

**Why it smells**: Related behavior is scattered. One concept, many locations.

**Refactoring**: Move Method, Move Field, Inline Class to consolidate.

```
// Smell: Adding a field requires changes everywhere
class User { name, email }           // Add phone here
class UserForm { ... }               // Add phone field here
class UserValidator { ... }          // Add phone validation here
class UserSerializer { ... }         // Add phone serialization here
class UserEmailTemplate { ... }      // Add phone to template here

// Better: Consolidate phone-related logic
class PhoneNumber { value, validate(), format() }
class User { phone: PhoneNumber }    // Self-validating, self-formatting
```

### Feature Envy

**Smell**: A method uses more features from another class than its own.

- [ ] Method accesses **many fields** of another object
- [ ] Method does **calculations** that belong to another class
- [ ] Method knows too much about **another object's structure**

**Why it smells**: Method is in the wrong class. Logic should be with the data.

**Refactoring**: Move Method, Extract Method.

```
// Smell: orderProcessor knows too much about Order internals
class OrderProcessor {
  getTotalPrice(order) {
    return order.items.reduce((sum, item) =>
      sum + item.price * item.quantity * (1 - item.discount), 0
    ) + order.shippingCost - order.couponDiscount;
  }
}

// Better: Logic lives with data
class Order {
  getTotalPrice() {
    return this.itemsTotal() + this.shippingCost - this.couponDiscount;
  }
  itemsTotal() {
    return this.items.reduce((sum, item) => sum + item.lineTotal(), 0);
  }
}
```

### Inappropriate Intimacy

**Smell**: Classes are too involved with each other's internals.

- [ ] Classes access each other's **private data**
- [ ] Classes have **circular dependencies**
- [ ] **Bidirectional associations** between classes
- [ ] Changes to one class **break** the other

**Why it smells**: Tight coupling. Can't understand or change one without the other.

**Refactoring**: Move Method, Move Field, Extract Class, Hide Delegate.

---

## 4) Dispensables

_Code that is unnecessary and should be removed._

### Dead Code

**Smell**: Code that is never executed.

- [ ] **Unreachable code** after return/throw
- [ ] **Unused variables** or parameters
- [ ] **Unused functions** or methods
- [ ] **Commented-out code** (use version control instead)
- [ ] **Features** that were never finished

**Why it smells**: Dead code confuses readers. "Is this important? Why is it here?"

**Refactoring**: Delete it. That's what version control is for.

```
// Smell: Commented code, unused variables, unreachable code
function process(data) {
  const DEBUG = false;  // Never used
  // const oldWay = data.map(x => x * 2);  // Why is this here?

  if (isValid(data)) {
    return transform(data);
    console.log('done');  // Unreachable
  }

  // return oldImplementation(data);  // Still need this?
}
```

### Speculative Generality

**Smell**: Code designed for future use cases that don't exist.

- [ ] **Abstract classes** with only one subclass
- [ ] **Parameters** unused by any caller
- [ ] **Methods** that are never called
- [ ] **Hooks** for extension that aren't used
- [ ] **"Framework"** features for a single use case

**Why it smells**: YAGNI violation. Complexity without benefit.

**Refactoring**: Collapse Hierarchy, Remove Unused Parameter, Remove Dead Code.

```
// Smell: Over-engineered for hypothetical future
interface DataSource { fetch(), transform(), validate(), cache(), retry() }
class SimpleFileReader implements DataSource {
  fetch() { /* only method actually used */ }
  transform() { throw new NotImplementedException(); }
  validate() { throw new NotImplementedException(); }
  cache() { throw new NotImplementedException(); }
  retry() { throw new NotImplementedException(); }
}

// Better: Build what you need
class SimpleFileReader {
  fetch() { ... }
}
```

### Lazy Class

**Smell**: Class doesn't do enough to justify its existence.

- [ ] Class has **very few methods** or fields
- [ ] Class is just a **pass-through**
- [ ] Class was **reduced by refactoring** and is now anemic
- [ ] Class exists for **"maybe someday"**

**Why it smells**: Adds indirection without value. Every class has a cost.

**Refactoring**: Inline Class, Collapse Hierarchy.

### Duplicate Code

**Smell**: Same or similar code in multiple places.

- [ ] **Identical code** in multiple methods/classes
- [ ] **Similar code** with minor variations
- [ ] **Copy-pasted code** with modifications
- [ ] **Same logic** expressed differently

**Why it smells**: DRY violation. Bugs must be fixed in multiple places. Understanding requires reading all copies.

**Refactoring**: Extract Method, Extract Class, Pull Up Method, Form Template Method.

**Note**: Not all duplication is bad. Sometimes similar-looking code is **coincidentally similar** and should evolve independently. The test: Would a change to one **require** changing the other?

---

## 5) Couplers

_Code that creates excessive coupling between components._

### Message Chains

**Smell**: Client asks object A for object B, then asks B for object C, etc.

```
// Smell: Train wreck
user.getDepartment().getManager().getAssistant().getEmail()
```

- [ ] Chain of **getThis().getThat().getOther()**
- [ ] Client depends on **entire navigation structure**
- [ ] Any change to structure **breaks the client**

**Why it smells**: Law of Demeter violation. Client knows too much about object graph.

**Refactoring**: Hide Delegate, Extract Method, Move Method.

```
// Better: Ask, don't navigate
user.getManagerAssistantEmail()
// Or: Inject what you need
function notify(email: string) {}
```

### Middle Man

**Smell**: Class that just delegates to another class.

- [ ] Most methods just **call another object**
- [ ] Class has **no logic of its own**
- [ ] Every change requires updating **both classes**

**Why it smells**: Unnecessary indirection. Just use the delegate directly.

**Refactoring**: Remove Middle Man, Inline Method.

```
// Smell: Pointless delegation
class PersonWrapper {
  constructor(private person: Person) {}
  getName() { return this.person.getName(); }
  getAge() { return this.person.getAge(); }
  getAddress() { return this.person.getAddress(); }
}

// Better: Just use Person directly
```

### Indecent Exposure

**Smell**: Class exposes internal details that should be private.

- [ ] **Public fields** that should be private
- [ ] **Implementation details** in public API
- [ ] Clients depend on **internal structure**
- [ ] **Getters** for mutable internal collections

**Why it smells**: Breaks encapsulation. Can't change internals without breaking clients.

**Refactoring**: Encapsulate Field, Encapsulate Collection.

```
// Smell: Exposes mutable internal
class Order {
  public items: Item[] = [];  // Anyone can mutate
}

// Better: Protect internals
class Order {
  private items: Item[] = [];

  addItem(item: Item) { this.items.push(item); }
  getItems(): readonly Item[] { return this.items; }
}
```

---

## 6) Naming Smells

_Names that fail to communicate._

### Mysterious Name

**Smell**: Name doesn't reveal purpose.

- [ ] **Single-letter names** (except i, j for loops)
- [ ] **Abbreviations** that aren't obvious
- [ ] **Generic names** (data, info, temp, value, item)
- [ ] **Misleading names** that don't match behavior

**Why it smells**: Reader must decipher meaning. Mental overhead.

```
// Smell
function calc(a, b, t) { return a + (b - a) * t; }
const d = getData();
let temp = user.name;

// Better
function lerp(start, end, t) { return start + (end - start) * t; }
const activeUsers = getActiveUsers();
let displayName = user.name;
```

### Inconsistent Names

**Smell**: Same concept has different names in different places.

- [ ] **fetch/get/retrieve/load** used interchangeably
- [ ] **user/customer/account** for same thing
- [ ] **controller/handler/manager** without pattern

**Why it smells**: Reader wonders if different names mean different things.

**Refactoring**: Rename to use consistent terminology throughout codebase.

### Names with Encodings

**Smell**: Names include type or scope information.

- [ ] **Hungarian notation** (strName, iCount)
- [ ] **Suffixes** like _str, _arr, _obj
- [ ] **Interface prefix** (IUserService)
- [ ] **Impl suffix** (UserServiceImpl)

**Why it smells**: Redundant with type system. Noise in the signal.

```
// Smell
const strUserName: string;
interface IUserService {}
class UserServiceImpl implements IUserService {}

// Better
const userName: string;
interface UserService {}
class DefaultUserService implements UserService {}
```

### Names Too Long or Short

**Smell**: Name length doesn't match scope.

- [ ] **Short names** for wide scope
- [ ] **Long names** for narrow scope
- [ ] Names that are **sentences**

**Rule of thumb**: Name length should be proportional to scope. Loop variables can be `i`. Module-level constants should be descriptive.

```
// Smell
const n = getUsersFromDatabaseWhoHaveNotLoggedInForThirtyDays();
for (let userIndex = 0; userIndex < users.length; userIndex++) {}

// Better
const inactiveUsers = getInactiveUsers({ days: 30 });
for (let i = 0; i < users.length; i++) {}
```

---

## 7) Comment Smells

_Comments that indicate problems._

### Commented-Out Code

**Smell**: Old code left in comments.

- [ ] Code blocks **commented out**
- [ ] **"Temporary"** commented code
- [ ] **Multiple versions** in comments

**Why it smells**: We have version control. Commented code is confusing noise.

**Refactoring**: Delete it. Use git to find old versions.

### Redundant Comments

**Smell**: Comment says what the code obviously says.

```
// Smell
i++; // increment i
return user; // return the user
// Loop through users
for (const user of users) {}
```

**Why it smells**: Noise. Adds nothing. Can get out of sync with code.

**Refactoring**: Delete the comment. Make code self-documenting.

### Mandated Comments

**Smell**: Comments required by policy but not by necessity.

- [ ] **JSDoc for every function** (even trivial ones)
- [ ] **Changelog in every file**
- [ ] **Author tags** (use git blame)

**Why it smells**: Ceremony over value. Often out of date.

### Comments as Deodorant

**Smell**: Comment explains confusing code instead of fixing it.

```
// Smell
// This calculates the discounted price by applying the
// discount rate to the original price, unless the discount
// is greater than 50%, in which case we cap it at 50%
const p = d > 0.5 ? op * 0.5 : op * (1 - d);

// Better: No comment needed
const discountedPrice = originalPrice * (1 - Math.min(discount, 0.5));
// Or
const discountedPrice = applyDiscount(originalPrice, discount, { maxDiscount: 0.5 });
```

**Why it smells**: Comment is a crutch. Fix the code instead.

### TODO/FIXME Proliferation

**Smell**: Codebase littered with unfixed TODOs.

- [ ] **TODOs older than 6 months**
- [ ] **FIXMEs** that are never fixed
- [ ] **HACK/XXX** markers that became permanent

**Why it smells**: Technical debt without tracking. Broken windows.

**Refactoring**: Fix it, file an issue, or delete it.

---

## 8) Architecture Smells

_Structural problems at a larger scale._

### Circular Dependencies

**Smell**: Module A depends on B, which depends on A (directly or transitively).

- [ ] Can't **deploy** modules independently
- [ ] **Import cycles** cause initialization issues
- [ ] Changes **ripple** through the cycle

**Why it smells**: Modules aren't truly independent. Can't understand one without the other.

**Refactoring**: Extract shared dependencies, Dependency Inversion, break the cycle.

### Dependency on Concrete Implementation

**Smell**: Code depends on specific implementations rather than abstractions.

- [ ] Importing **concrete classes** instead of interfaces
- [ ] **Hard-coded** external service calls
- [ ] Can't **substitute** implementations (for testing, etc.)

**Why it smells**: Tight coupling. Can't change implementation without changing clients.

**Refactoring**: Dependency Injection, Extract Interface.

```
// Smell: Depends on concrete
class OrderService {
  private db = new PostgresDatabase();
  private email = new SendGridEmailer();
}

// Better: Depends on abstractions
class OrderService {
  constructor(
    private db: Database,
    private email: Emailer
  ) {}
}
```

### God Module

**Smell**: One module that everything depends on.

- [ ] Module is imported **everywhere**
- [ ] Module has **unrelated utilities**
- [ ] Changes to module **risk breaking everything**

**Why it smells**: Inappropriate centralization. Too much responsibility.

**Refactoring**: Split into focused modules by domain.

### Layer Violations

**Smell**: Code bypasses architectural layers.

- [ ] UI directly **accesses database**
- [ ] Business logic **imports UI components**
- [ ] Cross-cutting concerns **scattered** through layers

**Why it smells**: Layers exist for separation. Violations negate the benefits.

```
// Smell: Controller directly uses database
class UserController {
  async getUser(id) {
    return await db.query('SELECT * FROM users WHERE id = $1', [id]);
  }
}

// Better: Proper layering
class UserController {
  constructor(private userService: UserService) {}

  async getUser(id) {
    return await this.userService.findById(id);
  }
}
```

### Anemic Domain Model

**Smell**: Domain objects are just data bags with no behavior.

- [ ] Classes have **only getters/setters**
- [ ] **All logic** is in service classes
- [ ] Domain objects are **indistinguishable** from DTOs

**Why it smells**: Procedural code masquerading as OO. Logic separated from data.

```
// Smell: Anemic model
class Order {
  id: string;
  items: Item[];
  status: string;
}

class OrderService {
  calculateTotal(order: Order) { ... }
  canShip(order: Order) { ... }
  ship(order: Order) { ... }
}

// Better: Rich domain model
class Order {
  private items: Item[];
  private status: OrderStatus;

  calculateTotal() { ... }
  canShip() { ... }
  ship() { ... }
}
```

---

## 9) Testing Smells

_Problems that surface in tests._

### Fragile Tests

**Smell**: Tests break when implementation changes, not behavior.

- [ ] Tests verify **internal implementation details**
- [ ] Tests use **exact string matching** where semantics matter
- [ ] Tests break when **refactoring** (even if behavior unchanged)

**Why it smells**: Tests should verify behavior, not implementation. Brittle tests reduce refactoring confidence.

### Slow Tests

**Smell**: Tests take too long, so developers skip them.

- [ ] Unit test suite takes **> 5 minutes**, or the full suite **> 10 minutes** (see `dovindustries-testing-checklist.md`)
- [ ] Individual unit tests take **> 1 second**
- [ ] Developers **don't run tests** before committing

**Why it smells**: Slow tests break the feedback loop. Developers work without a safety net.

### Mystery Guest

**Smell**: Test depends on external data or state that isn't visible in the test.

- [ ] Test relies on **external files**
- [ ] Test depends on **database state**
- [ ] Can't understand test **without knowing the context**

**Why it smells**: Test isn't self-contained. Reader can't understand the expectation.

```
// Smell: Where does user come from?
test('getUser returns correct data', async () => {
  const user = await getUser('test-user-id');
  expect(user.name).toBe('John');
});

// Better: Setup is explicit
test('getUser returns correct data', async () => {
  const created = await createUser({ name: 'John' });
  const user = await getUser(created.id);
  expect(user.name).toBe('John');
});
```

### Conditional Test Logic

**Smell**: Tests contain if/else, loops, or try/catch.

- [ ] Tests have **branches**
- [ ] Tests have **loops** over test cases
- [ ] Tests **catch exceptions** to verify failure

**Why it smells**: Test logic can have bugs. Tests should be straightforward.

### Assertion Roulette

**Smell**: Multiple assertions without clear identification.

- [ ] Test has **many assertions**
- [ ] When test fails, **unclear which assertion** failed
- [ ] Assertions lack **descriptive messages**

**Why it smells**: Hard to diagnose failures. Test might be testing too much.

---

## 10) Concurrency Smells

_Problems in multi-threaded or async code._

### Shared Mutable State

**Smell**: Multiple threads/processes modify the same data.

- [ ] **Global variables** modified by multiple functions
- [ ] **Class fields** accessed without synchronization
- [ ] **Race conditions** possible

**Why it smells**: Race conditions cause intermittent bugs. Hardest bugs to find and fix.

**Refactoring**: Immutability, message passing, proper synchronization.

### Async/Callback Hell

**Smell**: Deeply nested callbacks or unstructured async code.

- [ ] **Pyramid of doom** (nested callbacks)
- [ ] **Forgotten await** in async functions
- [ ] **Unclear error handling** in async chains

**Why it smells**: Hard to follow, easy to introduce bugs, error handling is complex.

```
// Smell: Callback hell
getData(function(a) {
  getMoreData(a, function(b) {
    getMoreData(b, function(c) {
      // ...
    });
  });
});

// Better: Async/await
const a = await getData();
const b = await getMoreData(a);
const c = await getMoreData(b);
```

### Premature Optimization for Concurrency

**Smell**: Complex concurrency for insufficient benefit.

- [ ] **Thread pools** for simple sequential work
- [ ] **Locks** everywhere "just in case"
- [ ] **Async** for trivially fast operations

**Why it smells**: Concurrency adds complexity. Only add when proven necessary.

---

## 11) Security Smells

_Code patterns that often indicate security problems._

### Hardcoded Secrets

**Smell**: Credentials, API keys, or secrets in code.

- [ ] **API keys** in source files
- [ ] **Passwords** in configuration
- [ ] **Secrets** in version control

**Why it smells**: Secrets in code are secrets shared with everyone who has code access.

### Unvalidated Input

**Smell**: User input used without validation.

- [ ] **Direct string concatenation** in queries
- [ ] **Unsanitized** user input in output
- [ ] **Trust** of client-provided data

**Why it smells**: Injection attacks, XSS, data corruption.

```
// Smell: SQL injection
const query = `SELECT * FROM users WHERE name = '${userName}'`;

// Smell: XSS
element.innerHTML = userComment;

// Better: Parameterized queries, escaped output
const query = `SELECT * FROM users WHERE name = $1`;
db.query(query, [userName]);
element.textContent = userComment;
```

### Broad Exception Handling

**Smell**: Catching all exceptions and ignoring them.

- [ ] `catch (e) {}` — **empty catch block**
- [ ] `catch (Exception e)` — **catch-all**
- [ ] Logging error but **continuing as if nothing happened**

**Why it smells**: Hides failures. Security issues may be silently ignored.

---

## 12) Performance Smells

_Patterns that often indicate performance problems._

### N+1 Queries

**Smell**: Loop that executes a query per iteration.

```
// Smell: N+1
const users = await getUsers();
for (const user of users) {
  user.orders = await getOrdersForUser(user.id); // Query per user!
}

// Better: Batch query
const users = await getUsers();
const orders = await getOrdersForUsers(users.map(u => u.id));
// Associate orders with users in memory
```

### Premature Optimization

**Smell**: Complex optimization without measured need.

- [ ] **Caching** without profiling
- [ ] **Micro-optimizations** in non-hot paths
- [ ] **Sacrificing readability** for unmeasured performance

**Why it smells**: Complexity without benefit. Often wrong about what's slow.

> _"Premature optimization is the root of all evil"_ — Donald Knuth

### Unbounded Operations

**Smell**: Operations without limits.

- [ ] **SELECT without LIMIT**
- [ ] **Reading entire file** into memory
- [ ] **Unbounded loops** or recursion
- [ ] **No pagination** for lists

**Why it smells**: Works with small data, fails with large data. Time bomb.

---

## 13) The Meta-Smells

_Smells about the development process itself._

### Broken Windows

**Smell**: Small problems left unfixed accumulate into big problems.

- [ ] **One file** with poor style leads to more
- [ ] **One test disabled** leads to more
- [ ] **One TODO** leads to hundreds

**Why it smells**: Normalization of deviance. Quality becomes negotiable.

### Cargo Cult Programming

**Smell**: Using patterns or practices without understanding why.

- [ ] **Design patterns** applied inappropriately
- [ ] **Best practices** followed blindly
- [ ] **Copy-pasted code** without understanding

**Why it smells**: Patterns without understanding create accidental complexity.

### Golden Hammer

**Smell**: Applying the same solution to every problem.

- [ ] **Everything is a microservice**
- [ ] **Everything uses the ORM**
- [ ] **Everything needs a factory**

**Why it smells**: Different problems need different solutions.

### Lava Flow

**Smell**: Dead code preserved because "it might be needed."

- [ ] **Nobody knows** what some code does
- [ ] **Afraid to delete** code
- [ ] **Ancient code** untouched for years

**Why it smells**: Fossilized code accumulates. Adds to cognitive load.

---

## Quick Reference: Smell Categories

### Bloaters

- [ ] Long Method
- [ ] Large Class
- [ ] Long Parameter List
- [ ] Primitive Obsession
- [ ] Data Clumps

### Object-Orientation Abusers

- [ ] Switch Statements
- [ ] Temporary Field
- [ ] Refused Bequest
- [ ] Parallel Inheritance Hierarchies

### Change Preventers

- [ ] Divergent Change
- [ ] Shotgun Surgery
- [ ] Feature Envy
- [ ] Inappropriate Intimacy

### Dispensables

- [ ] Dead Code
- [ ] Speculative Generality
- [ ] Lazy Class
- [ ] Duplicate Code

### Couplers

- [ ] Message Chains
- [ ] Middle Man
- [ ] Indecent Exposure

### Naming Smells

- [ ] Mysterious Name
- [ ] Inconsistent Names
- [ ] Names with Encodings

### Comment Smells

- [ ] Commented-Out Code
- [ ] Redundant Comments
- [ ] Comments as Deodorant

### Architecture Smells

- [ ] Circular Dependencies
- [ ] God Module
- [ ] Layer Violations
- [ ] Anemic Domain Model

### Concurrency Smells

- [ ] Shared Mutable State
- [ ] Callback Hell

### Security Smells

- [ ] Hardcoded Secrets
- [ ] Unvalidated Input

### Performance Smells

- [ ] N+1 Queries
- [ ] Unbounded Operations

---

## The Principles Behind the Smells

Understanding the principles helps you recognize new smells:

### SOLID

- **S**ingle Responsibility — One reason to change
- **O**pen/Closed — Open for extension, closed for modification
- **L**iskov Substitution — Subtypes substitutable for base types
- **I**nterface Segregation — Clients shouldn't depend on unused interfaces
- **D**ependency Inversion — Depend on abstractions, not concretions

### Other Core Principles

- **DRY** — Don't Repeat Yourself (knowledge should have single representation)
- **YAGNI** — You Aren't Gonna Need It (don't build for hypothetical futures)
- **KISS** — Keep It Simple, Stupid (simplest solution that works)
- **Law of Demeter** — Only talk to immediate friends
- **Composition over Inheritance** — Prefer flexible composition
- **Encapsulation** — Hide internal details behind interfaces
- **Separation of Concerns** — Different concerns in different modules

### The Ultimate Test

For any code, ask:

> **Would I be comfortable reading this code at 3am during an outage?**

If not, it probably smells.

---

## How to Use This Checklist

### During Code Writing

Internalize the smells. Avoid them as you write.

### During Code Review

Use as a reference for giving constructive feedback.

### During Refactoring

Identify smells, then apply appropriate refactorings.

### For Learning

Study each smell, understand why it's a problem, practice identifying it.

### For Team Standards

Select relevant smells for your team's code review guidelines.
