# dovindustries Coding Standards: Code Quality Checklist

Use this as a PR checklist for any dovindustries project. It holds lasting principles only. For a framework's or vendor's current APIs, load its official agent skill or read its official docs. Skip sections that don't apply to the project.

---

## 0) Project Configuration

- [ ] TypeScript strict mode enabled; no implicit `any`
- [ ] Type hints on every Python function; no `Any` where the real type is known
- [ ] `noUncheckedIndexedAccess` enabled in tsconfig
- [ ] Linting and formatting enforced (no warnings on main branches)
- [ ] Type assertions (`as`) require justification comments
- [ ] No secrets in client-accessible environment variables
- [ ] All environment variables validated at startup (runtime schema validation)
- [ ] Database types auto-generated in CI, never hand-edited
- [ ] Using current recommended packages (no deprecated auth helpers, client libraries, etc.)
- [ ] Minimum runtime/language versions meet framework requirements

---

## 1) Files & Functions

- [ ] Line length ≤ 100 chars
- [ ] Functions ≤ 50–75 lines, single responsibility
- [ ] Cyclomatic complexity ≤ 10 per function
- [ ] Files ≤ 300–400 lines, split by responsibility
- [ ] No unused imports, variables, or dead code
- [ ] No `console.log` in committed code; use structured logging
- [ ] No commented-out code kept "for later"
- [ ] No trivial wrapper functions that add no value
- [ ] Named exports preferred over default exports (except where framework requires)

---

## 2) Structure & Layering

- [ ] Business logic never in UI components
- [ ] Clear flow: UI → hooks → services → database
- [ ] Data transformation happens in services, not components
- [ ] UI components only: read props/state, call services/hooks, render
- [ ] No circular imports
- [ ] Barrel exports (`index.ts`) used sparingly—no deep re-export chains
- [ ] Feature-based folder structure for larger applications

---

## 3) Server vs Client Boundary

### Rendering Strategy

- [ ] Server rendering is the default; client rendering only when necessary
- [ ] Client boundary pushed as low as possible in component tree
- [ ] Client components receive data via props or typed hooks
- [ ] No direct database calls in client component render bodies
- [ ] Streaming/progressive rendering used for slow data sources
- [ ] Loading, error, and not-found states implemented for all routes
- [ ] Error boundaries in client components for graceful degradation

### Caching Strategy

- [ ] Caching strategy is explicit, not implicit/magical
- [ ] Cache scope appropriate: page-level, component-level, or function-level
- [ ] Cache duration explicitly configured with clear rationale
- [ ] Cache tags used for granular invalidation
- [ ] Cache invalidation triggered appropriately after mutations
- [ ] Dynamic/personalized data excluded from shared caches (or uses private caching)
- [ ] Request-time data (cookies, headers, params) handled correctly with cache boundaries

### Async Data Access

- [ ] All async APIs awaited according to current framework patterns
- [ ] Route parameters and search params accessed via current recommended pattern
- [ ] Request-scoped data (cookies, headers) accessed via current recommended pattern

---

## 4) Routing & Request Handling

### Pages & Layouts

- [ ] Page components are thin: route params + layout + calling services
- [ ] Route organization follows framework conventions
- [ ] Parallel/independent loading states used where beneficial

### Request Interception (Middleware/Proxy)

- [ ] Request interception used for: auth checks, redirects, headers—not business logic
- [ ] Request interception follows current framework patterns and naming
- [ ] No heavy computation in request interceptors (blocks all requests)
- [ ] Runs on appropriate runtime (server vs edge) per framework guidance

### Mutations

- [ ] Input validated with runtime schema validation (using the project's schema library)
- [ ] Actions return typed, consistent response shapes
- [ ] Form state managed via framework-recommended patterns
- [ ] Optimistic updates implemented where beneficial
- [ ] Cache invalidation triggered after successful mutations

### API Routes

- [ ] Input validated, auth checked, errors handled
- [ ] Consistent status codes and response shapes
- [ ] No duplicate endpoints for the same use case

---

## 5) Database Client & Auth

### Client Configuration

- [ ] Single utility functions for creating database clients
- [ ] Separate client configurations for: browser, server, elevated-privilege
- [ ] Elevated-privilege client only instantiated in server-only code paths
- [ ] Using current recommended client packages (no deprecated helpers)

### API Keys & Credentials

- [ ] Using current recommended API key format per provider guidance
- [ ] Public/client keys used only in browser-safe contexts
- [ ] Secret/elevated keys never in: client bundles, logs, version control, chat
- [ ] Key rotation strategy documented and tested
- [ ] Legacy/deprecated key formats migrated per provider timeline

### Auth Validation (Critical)

- [ ] **Auth tokens cryptographically validated on server, not just parsed**
- [ ] Session data from cookies never trusted without signature verification
- [ ] Auth resolved on server; tokens not manually stored in client state
- [ ] Secure auth flow used (PKCE or equivalent)
- [ ] Auth state change listeners properly cleaned up on unmount

### Session Management

- [ ] Session refresh handled automatically via request interceptor
- [ ] "Get current user" logic shared, not copy-pasted
- [ ] Long-lived connections (websockets, realtime) handle token refresh

---

## 6) Database Queries & Data Access

- [ ] All database calls in small, named functions in `/services` or `lib/`
- [ ] Every call checks both `data` and `error`
- [ ] Errors wrapped in domain-specific types, not raw database errors
- [ ] Explicit column selection (never `SELECT *` in production)
- [ ] Joins exclude parent rows when children are required (`!inner` or equivalent)
- [ ] N+1 queries eliminated—use joins or batch fetches
- [ ] Read functions do not write (no hidden side effects)
- [ ] Cursor-based pagination for large datasets, not offset
- [ ] Indexes verified for all filtered, sorted, and joined columns

---

## 7) Database Security

### Row Level Security

- [ ] RLS enabled on all tables with user/org data
- [ ] Policies match actual query patterns with correct tenant identifiers
- [ ] No permissive "all rows" policies
- [ ] Policies tested with different user contexts
- [ ] Auth context accessed via database auth functions, not passed from client
- [ ] Storage/file buckets have appropriate access policies

### Credential Security

- [ ] Elevated credentials only used in audited, server-only code paths
- [ ] No "temporary" broad policies left in production
- [ ] Key rotation tested and documented
- [ ] Serverless functions verify credentials appropriately per provider guidance

---

## 8) Types & Data Contracts

- [ ] No implicit `any`
- [ ] Type assertions require explicit justification
- [ ] Branded/nominal types for IDs prevent mixing (e.g., `UserId` vs `OrgId`)
- [ ] Props, function params, and returns all typed
- [ ] Shared types centralized, not duplicated
- [ ] Discriminated unions used for state variants
- [ ] `satisfies` operator used for type-safe object literals with inference
- [ ] Optional/nullable fields handled explicitly (no unguarded `!`)
- [ ] API contracts defined once, reused on client and server
- [ ] Runtime validation schemas as source of truth, types inferred from them
- [ ] Route parameter types generated or validated

---

## 9) Clarity & Naming

- [ ] Names match behavior; no misleading or vague names
- [ ] Boolean-returning functions named `is*`, `has*`, `can*`, `should*`
- [ ] Async functions named with action verbs: `fetch*`, `load*`, `get*`
- [ ] No cryptic abbreviations except universal ones (`id`, `url`, etc.)
- [ ] Complex conditions extracted into named variables or functions
- [ ] Comments explain "why" only; no stale comments
- [ ] JSDoc on exported functions with non-obvious behavior

---

## 10) Errors, Edge Cases, Resilience

- [ ] Every external call has error handling
- [ ] User-facing errors are clear and non-technical
- [ ] Error messages include actionable next steps where possible
- [ ] Edge cases covered: empty lists, large lists, missing data, double-clicks
- [ ] Race conditions handled: stale closures, concurrent mutations
- [ ] Cancellation handled for abortable operations on unmount
- [ ] Retries bounded with exponential backoff and jitter
- [ ] Multi-step flows are atomic or clearly recoverable on failure
- [ ] Idempotency keys used for payment/critical mutation endpoints

---

## 11) Performance & Scaling

- [ ] No O(n²)+ algorithms over potentially large data
- [ ] Heavy computation moved out of render; memoized or precomputed
- [ ] Manual memoization only when measured necessary (trust compiler if available)
- [ ] Large lists use pagination or virtualization
- [ ] Duplicate queries eliminated via shared loaders/hooks
- [ ] Hot paths cached with explicit duration and invalidation rules
- [ ] Layout/component deduplication leveraged where framework supports
- [ ] Database query plans verified for performance-critical paths

---

## 12) Security & Privacy

- [ ] All user input validated (length, type, format) on server
- [ ] Client-side validation exists for UX but never trusted for security
- [ ] No raw input interpolated into queries (parameterized queries only)
- [ ] XSS prevented: no unsafe HTML injection without sanitization
- [ ] Sensitive data used only when needed, minimized in scope
- [ ] Logs contain no secrets, tokens, or personally identifiable information
- [ ] Security headers configured (CSP, etc.)
- [ ] Rate limiting on auth and mutation endpoints
- [ ] Webhook endpoints verify signatures

---

## 13) UI, UX, Accessibility

- [ ] Components only render and manage UI state, not business rules
- [ ] Loading, empty, and error states all implemented
- [ ] Skeleton loaders match content shape (not generic spinners)
- [ ] No request spamming or flicker on state changes
- [ ] Debouncing on search/filter inputs
- [ ] Optimistic UI for mutations with rollback on error
- [ ] Smooth transitions for navigation/state changes where supported
- [ ] Accessibility basics: labels, headings, alt text, keyboard navigation
- [ ] Focus management on route changes and modal interactions
- [ ] Color contrast meets WCAG AA; no color-only information

---

## 14) Testing & Observability

- [ ] Main flows covered by tests (auth, data paths, writes)
- [ ] Tests cover success, failure, and edge cases
- [ ] Integration tests against real database (local or test instance)
- [ ] E2E tests for critical user journeys
- [ ] No fragile snapshot tests for highly dynamic output
- [ ] External services mocked at service boundary, not at client level
- [ ] Important flows emit structured logs with correlation IDs
- [ ] Monitoring/alerting configured for critical paths

---

## 15) Code Smells & Cleanup

- [ ] No copy-pasted logic; shared helpers where appropriate
- [ ] No fake "abstractions" that just add indirection
- [ ] No trivial wrapper functions
- [ ] Hacks marked with `TODO` and linked to issue tracker
- [ ] Technical debt tracked in issue tracker, not just comments
- [ ] No lint suppressions without explanation
- [ ] Dependencies audited regularly; no abandoned packages
- [ ] Deprecated framework APIs replaced with current equivalents

---

## 16) CI/CD & DevOps

- [ ] Database types regenerated on every PR
- [ ] Database migrations run in CI against test database
- [ ] Preview deployments have isolated database instances/branches
- [ ] Lint, type-check, and tests run before merge
- [ ] Bundle size monitored; alerts on significant increases
- [ ] Dependency vulnerability scanning enabled
- [ ] Build optimization enabled (current bundler, caching)

---

## 17) Final Questions

- [ ] If this code lives 5–10 years, will a strong developer be able to work on it calmly?
- [ ] Would I be happy to own and extend this code myself?
- [ ] Is there any place where I'd feel the urge to warn future developers?
- [ ] Is this the simplest design that fully solves the problem?
- [ ] Could I explain every architectural decision if asked?
- [ ] Is there anything here I'm not 100% confident is correct?

---

## Principles Reference

### Server-Side Auth Validation

Auth tokens can be spoofed. On the server, always:

1. **Cryptographically verify** the token signature against the auth provider's keys
2. **Never trust** decoded token data without verification
3. Check the **current documentation** for which API method provides verification vs. just parsing

### Caching Mental Model

1. **Default to dynamic** — assume nothing is cached unless you opt in
2. **Cache explicitly** — use framework directives/functions to mark cacheable code
3. **Invalidate precisely** — tag cached data so you can invalidate specific entries
4. **Separate concerns** — personalized data needs different caching than public data

### Database Security Layers

1. **Row Level Security** — database enforces access rules regardless of query source
2. **Auth context from database** — policies use database auth functions, not client-passed values
3. **Elevated access is audited** — service-level credentials used only in reviewed code paths
4. **Defense in depth** — application logic validates even if RLS exists

### Type Safety Hierarchy

1. **Strict TypeScript** — catch errors at compile time
2. **Runtime validation** — catch errors at system boundaries (API inputs, env vars)
3. **Branded types** — prevent semantic errors (mixing `UserId` with `PostId`)
4. **Generated types** — database schema as source of truth

---

## How to Use This Checklist

1. **During development**: Reference relevant sections as you build features
2. **Before PR**: Run through the full checklist; check off each item
3. **During review**: Reviewer verifies checklist items, not just code style
4. **Quarterly**: Audit against "Code Smells" and "Final Questions" sections

For implementation details, always consult, at the time of the task:

- The vendor's official agent skill, if it has one
- The framework's and database provider's official documentation
- The package's own README and migration guides
