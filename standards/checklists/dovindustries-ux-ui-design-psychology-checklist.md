# UX/UI Design — Psychology, Behavior & Best Practices Checklist

> **Philosophy:** Design for how humans actually think — not how we wish they did.
> **Core Truth:** Every pixel is a psychological event. Users don't read your interface — they _scan_, _assume_, _decide_, and _feel_ in milliseconds.

---

## Table of Contents

1. [The 50ms Window — First Impressions](#1-the-50ms-window--first-impressions)
2. [Cognitive Load — The Invisible Enemy](#2-cognitive-load--the-invisible-enemy)
3. [The Laws of UX — Psychological Foundations](#3-the-laws-of-ux--psychological-foundations)
4. [Visual Hierarchy & Attention](#4-visual-hierarchy--attention)
5. [Progressive Disclosure — Show Less, Achieve More](#5-progressive-disclosure--show-less-achieve-more)
6. [Micro-Interactions & Feedback](#6-micro-interactions--feedback)
7. [Onboarding — The Make-or-Break Moment](#7-onboarding--the-make-or-break-moment)
8. [Forms & Input — Where Users Abandon You](#8-forms--input--where-users-abandon-you)
9. [Navigation & Information Architecture](#9-navigation--information-architecture)
10. [Motion & Animation Psychology](#10-motion--animation-psychology)
11. [Color, Typography & Emotional Design](#11-color-typography--emotional-design)
12. [Trust, Credibility & Persuasion](#12-trust-credibility--persuasion)
13. [Cognitive Biases — Design With the Grain](#13-cognitive-biases--design-with-the-grain)
14. [Mobile & Touch — Thumb-Zone Reality](#14-mobile--touch--thumb-zone-reality)
15. [Empty States, Errors & Edge Cases](#15-empty-states-errors--edge-cases)
16. [Loading, Performance & Perceived Speed](#16-loading-performance--perceived-speed)
17. [Accessibility — Design for All Brains](#17-accessibility--design-for-all-brains)
18. [Dark Patterns — What Never to Do](#18-dark-patterns--what-never-to-do)
19. [Conversion & Behavioral Design](#19-conversion--behavioral-design)
20. [Testing, Measuring & Iterating](#20-testing-measuring--iterating)

---

## 1. The 50ms Window — First Impressions

Users form a visceral opinion about your product in **50 milliseconds** (Lindgaard, 2006). This judgment — "I trust this" or "this feels cheap" — is almost entirely emotional and nearly irreversible. The aesthetic-usability effect means a beautiful interface is _literally perceived as more functional_, even when it isn't.

**What the user thinks:** "Do I belong here? Is this legit? Do I understand what this does?"

**What the user does:** Scans top-left to center. Checks the headline. Evaluates visual polish. Decides to stay or bounce within 2-3 seconds.

### Design for It

- [ ] The value proposition is visible above the fold in ≤ 8 words
- [ ] Visual polish is high — clean alignment, consistent spacing, professional typography
- [ ] The color palette communicates the right emotion (trust = blue, energy = orange, premium = dark + minimal)
- [ ] There is clear visual hierarchy: one dominant element per viewport
- [ ] The interface looks like what the user expects for this category (Jakob's Law — "users spend most of their time on _other_ sites")
- [ ] White space is generous — it communicates confidence, not emptiness
- [ ] No visual noise: every element earns its place on the screen
- [ ] Load time is under 2 seconds — a slow site feels untrustworthy before any content loads

---

## 2. Cognitive Load — The Invisible Enemy

Cognitive load is the mental effort required to use your interface. Every label, option, animation, and color competes for limited working memory. **Miller's Law:** humans can hold 7±2 chunks in working memory. Exceed that, and they freeze, guess, or leave.

**What the user thinks:** "This is too much. I'll do it later." (They won't.)

**What the user does:** Scans for the path of least resistance. If they can't find it in seconds, they abandon.

### Types of Cognitive Load

| Type           | Source                               | Your Job                                                 |
| -------------- | ------------------------------------ | -------------------------------------------------------- |
| **Intrinsic**  | Inherent complexity of the task      | Can't eliminate — simplify the presentation              |
| **Extraneous** | Bad design, clutter, irrelevant info | Eliminate ruthlessly                                     |
| **Germane**    | Mental effort building understanding | Support with patterns, metaphors, progressive disclosure |

### Design for It

- [ ] Every screen has ONE primary action — never two equally-weighted CTAs
- [ ] Group related elements (Gestalt: Law of Proximity) — whitespace between groups, tightness within groups
- [ ] Chunk information into groups of 3-5 items (not 7 — research now leans toward lower end)
- [ ] Use recognition over recall — show options, don't make users remember
- [ ] Defaults are set intelligently — the "do nothing" path should be the right path for most users
- [ ] Labels use the user's language, not internal jargon
- [ ] Remove every element that doesn't serve the current task (Signal-to-Noise Ratio)
- [ ] Complex tasks are broken into steps (multi-step > monolithic form)
- [ ] Visual consistency reduces parsing effort — same patterns, same places, same styles
- [ ] No "mystery meat" navigation — users should never wonder "what happens if I click this?"

---

## 3. The Laws of UX — Psychological Foundations

These are the non-negotiable principles. Violating them doesn't just make bad design — it makes design that fights the user's brain.

### Heuristics

| Law                   | Principle                                                      | Design Implication                                                                     |
| --------------------- | -------------------------------------------------------------- | -------------------------------------------------------------------------------------- |
| **Hick's Law**        | Decision time increases logarithmically with number of choices | Limit options. 3 pricing tiers, not 5. Filter before showing results.                  |
| **Fitts's Law**       | Time to target = f(distance, size)                             | Make primary CTAs large and close. Put destructive actions far from constructive ones. |
| **Jakob's Law**       | Users prefer interfaces that work like ones they already know  | Follow platform conventions. Don't reinvent navigation.                                |
| **Miller's Law**      | Working memory holds 7±2 items                                 | Chunk content. Phone numbers: 555-867-5309, not 5558675309.                            |
| **Parkinson's Law**   | Work expands to fill available time                            | Keep flows short. Set expectations ("This takes 2 minutes").                           |
| **Doherty Threshold** | Feedback must arrive within 400ms to feel instant              | Show loading states within 100ms. Complete responses under 400ms.                      |

### Gestalt Principles

| Principle         | Users will...                                  | Design Implication                                       |
| ----------------- | ---------------------------------------------- | -------------------------------------------------------- |
| **Proximity**     | Group nearby elements as related               | Space between sections > space within sections           |
| **Similarity**    | Assume same-looking elements do the same thing | Consistent button styles, consistent link colors         |
| **Common Region** | See elements in a shared boundary as grouped   | Cards, bordered sections, background colors for grouping |
| **Continuity**    | Follow visual lines and curves                 | Align elements. Guide eyes along reading paths.          |
| **Closure**       | Complete incomplete shapes mentally            | Icons can be minimal — the brain fills gaps              |
| **Figure-Ground** | Separate foreground from background            | Modals, overlays, elevated cards with shadows            |

### Cognitive Bias

| Bias                           | How it works                               | Design Implication                                       |
| ------------------------------ | ------------------------------------------ | -------------------------------------------------------- |
| **Aesthetic-Usability Effect** | Beautiful = perceived as more usable       | Invest in visual design — it's not vanity, it's function |
| **Von Restorff Effect**        | The different thing is remembered          | Make your CTA visually distinct from everything else     |
| **Serial Position Effect**     | First and last items are remembered best   | Put key info at the start and end of lists               |
| **Peak-End Rule**              | Experiences judged by peak moment + ending | Nail the confirmation/success state. End on delight.     |
| **Zeigarnik Effect**           | Incomplete tasks nag at memory             | Progress bars, checklists, "80% complete" indicators     |
| **Goal-Gradient Effect**       | Effort increases as users near a goal      | Show progress. "Almost there!" accelerates completion.   |

### Principles

| Principle                                     | Rule                                                         | Design Implication                                                    |
| --------------------------------------------- | ------------------------------------------------------------ | --------------------------------------------------------------------- |
| **Tesler's Law** (Conservation of Complexity) | Every system has irreducible complexity                      | Someone absorbs the complexity — make it the system, not the user     |
| **Postel's Law**                              | Be liberal in what you accept, conservative in what you send | Accept varied inputs (formats, typos). Output clean, consistent data. |
| **Occam's Razor**                             | Simplest solution is usually best                            | If two designs solve the problem, ship the simpler one                |
| **Pareto Principle**                          | 80% of effects from 20% of causes                            | Optimize the 20% of features used 80% of the time                     |

### Checklist

- [ ] Hick's Law: No screen presents more than 5-7 choices without filtering/grouping
- [ ] Fitts's Law: Primary CTA is the largest interactive element and closest to the user's cursor/thumb
- [ ] Jakob's Law: Core navigation patterns match industry standards
- [ ] Doherty Threshold: Every interaction provides feedback within 400ms
- [ ] Von Restorff: The most important element on each screen looks visually distinct
- [ ] Peak-End Rule: The completion/success state is designed with as much care as the main flow
- [ ] Gestalt grouping is intentional — not accidental proximity

---

## 4. Visual Hierarchy & Attention

Users don't read — they **scan**. Eye-tracking studies consistently show F-pattern scanning on text-heavy pages and Z-pattern on marketing pages. Your job is to control _where eyes go_ and _in what order_.

**What the user thinks:** Nothing. Attention is pre-conscious. They don't decide where to look — you decide for them.

**What the user does:** Fixates on the largest, highest-contrast, most isolated element first. Then scans for supporting context. Then looks for the next action.

### Hierarchy Tools (Strongest → Weakest)

1. **Size** — Bigger draws first
2. **Color/Contrast** — High contrast pops against low contrast
3. **Position** — Top-left in LTR cultures (top-right in RTL)
4. **Isolation** — White space around an element = importance
5. **Typography weight** — Bold > Regular > Light
6. **Motion** — Movement captures attention instantly (use sparingly)
7. **Imagery** — Faces draw eyes. Eyes direct gaze (people look where pictured people look).

### The Squint Test

Blur your screen or squint until you can't read text. The elements that remain visible ARE your visual hierarchy. If those aren't the most important elements — redesign.

### Checklist

- [ ] Every screen has exactly ONE focal point
- [ ] CTA buttons are the highest-contrast element
- [ ] Headlines follow a clear typographic scale (e.g., 40/32/24/18/16/14)
- [ ] No two elements compete for attention at the same level
- [ ] Information follows F-pattern (content) or Z-pattern (landing pages)
- [ ] Faces in images direct gaze toward CTAs or key content
- [ ] Color is used to communicate meaning (status, hierarchy, action) — not decoration
- [ ] The design passes the squint test

---

## 5. Progressive Disclosure — Show Less, Achieve More

**Principle:** Show users only what they need, when they need it. Hide complexity behind interaction. Reduce the _apparent_ complexity without reducing capability.

**What the user thinks:** "This is simple. I can do this." (Even if the underlying system is enormously complex.)

### Types

| Type                     | Pattern                                    | Example                                |
| ------------------------ | ------------------------------------------ | -------------------------------------- |
| **Staged**               | Linear steps, one screen at a time         | Multi-step checkout, onboarding wizard |
| **Conditional**          | Content appears based on user input        | "Add child" reveals age fields         |
| **Contextual**           | Info appears at the moment it's relevant   | Tooltip on hover, help text on focus   |
| **Progressive Enabling** | Controls activate only after prerequisites | "Submit" disabled until form is valid  |

### Patterns That Implement It

- Accordions and expandable sections
- Tabs and segmented controls
- "Show more" / "Load more" buttons
- Tooltips and popovers
- Multi-step forms with progress indicators
- Collapsible sidebars and menus
- "Advanced options" behind a toggle
- Inline editing (click to expand)

### Checklist

- [ ] New users see core features only — advanced features are discoverable but not visible
- [ ] Complex forms are broken into logical steps with a progress indicator
- [ ] Help text appears contextually, not in a wall of instructions
- [ ] Advanced settings are hidden behind "Advanced" or "More options" toggles
- [ ] Every hidden element is discoverable through logical interaction
- [ ] Mobile views are more aggressively disclosed than desktop (less space = more stages)
- [ ] No "empty" progressive disclosure — every layer adds value

---

## 6. Micro-Interactions & Feedback

Micro-interactions are the nervous system of your UI. They communicate state, guide behavior, prevent errors, and add emotional texture. Without them, users feel like they're pushing buttons in the dark.

**What the user thinks:** "Did that work? What's happening? Am I doing this right?"

**What the user does:** Looks for visual confirmation. If none comes within 400ms (Doherty Threshold), assumes the system is broken and clicks again.

### The Four Components (Dan Saffer)

1. **Trigger** — What initiates it (user action or system event)
2. **Rules** — What happens when triggered
3. **Feedback** — How the user perceives the response
4. **Loops/Modes** — What happens over time (repeat, escalate, expire)

### Essential Micro-Interactions

| Interaction                  | Purpose                               | Example                                         |
| ---------------------------- | ------------------------------------- | ----------------------------------------------- |
| **Button state change**      | Confirm tap/click registered          | Color change, depression animation              |
| **Loading indicator**        | Signal processing in progress         | Spinner, skeleton screen, progress bar          |
| **Validation feedback**      | Confirm or correct input in real-time | Green check on valid email, red border on error |
| **Success confirmation**     | Confirm action completed              | Checkmark animation, toast notification         |
| **Hover state**              | Indicate interactivity                | Cursor change, subtle scale/color shift         |
| **Pull-to-refresh**          | Confirm gesture registered            | Spring animation, loading indicator             |
| **Scroll progress**          | Orient user within content            | Progress bar, sticky header transformation      |
| **Toggle/switch**            | Show state change                     | Slide animation with color transition           |
| **Skeleton screen**          | Reduce perceived wait time            | Gray content-shaped placeholders                |
| **Empty state illustration** | Guide action when no content exists   | Friendly illustration + clear CTA               |

### Checklist

- [ ] Every user action produces visible feedback within 100ms
- [ ] Buttons have distinct idle, hover, active, disabled, and loading states
- [ ] Form inputs validate inline and in real-time (not on submit)
- [ ] Success states are celebrated — the peak-end rule applies
- [ ] Error states are helpful, specific, and actionable (not just "Error occurred")
- [ ] Loading states are shown within 100ms if the action takes > 400ms
- [ ] Skeleton screens are used instead of blank-screen spinners for content loading
- [ ] Micro-interactions are consistent throughout the product — same patterns everywhere
- [ ] No interaction is "silent" — if a user does something, something happens visually

---

## 7. Onboarding — The Make-or-Break Moment

**The data:** 75-80% of users who download an app never return after Day 1. Onboarding is not optional — it's survival infrastructure. The goal isn't to explain your product — it's to deliver the **"aha moment"** as fast as humanly possible.

**What the user thinks:** "Show me why I should care. If I don't get value in 60 seconds, I'm gone."

**What the user does:** Skips tutorials. Taps through carousels. Ignores tooltips. Only pays attention when they're actively doing something.

### Core Principles

1. **Value before registration** — Let users experience the product before asking for signup
2. **Show, don't tell** — Learning by doing > reading instructions
3. **One thing at a time** — Each screen has one purpose
4. **Immediate payoff** — The first completed action should feel rewarding
5. **Escapable** — Always provide a "Skip" option (power users will use it)

### Onboarding Anti-Patterns

| Anti-Pattern                            | Why It Fails                                        |
| --------------------------------------- | --------------------------------------------------- |
| 5-screen carousel explaining features   | Users skip it. Zero retention.                      |
| Mandatory account creation before value | 40-60% bounce at signup wall                        |
| Full feature tour on first launch       | Overwhelming. Users remember nothing.               |
| Tooltips pointing at everything         | "Tooltip blindness" — users dismiss without reading |
| No onboarding at all                    | Users fumble, get confused, leave                   |

### Onboarding That Works

| Pattern                                                      | When to Use                                         |
| ------------------------------------------------------------ | --------------------------------------------------- |
| **Task-based** (Duolingo: complete first lesson immediately) | Products where doing = understanding                |
| **Checklist-driven** (Notion: complete 5 setup tasks)        | Products with many configuration steps              |
| **Contextual tooltips** (triggered by behavior, not time)    | Complex UIs where features are discovered gradually |
| **Empty state guidance** (show what goes here + how)         | Content-creation tools                              |
| **Persona-based** (ask role/goal, then customize)            | Products serving different user types               |

### Checklist

- [ ] User reaches "aha moment" within 60 seconds of first interaction
- [ ] Value is delivered BEFORE account creation is required
- [ ] Onboarding is task-based (user does things) not tour-based (user watches things)
- [ ] Each onboarding step has ONE clear action
- [ ] Progress is visible (step indicators, checklists, progress bars)
- [ ] Skip option is always available
- [ ] Onboarding adapts to user type (new vs returning, beginner vs power user)
- [ ] Empty states are designed as onboarding — they teach by showing what should be there
- [ ] Success is celebrated at each milestone (Zeigarnik + peak-end)

---

## 8. Forms & Input — Where Users Abandon You

Forms are where ambition meets friction. Every field is a potential exit. Baymard Institute research shows that **69% of e-commerce carts are abandoned**, with "too long/complicated checkout" being a top reason.

**What the user thinks:** "How much do they actually need? Is this worth it?"

**What the user does:** Scans the form length before starting. If it looks long, they procrastinate or leave.

### Core Principles

1. **Ask for the minimum** — Every field you remove increases completion
2. **One column** — Multi-column forms increase errors by 25-50%
3. **Labels above inputs** — Faster scanning than left-aligned labels
4. **Validate inline** — Catch errors as they type, not on submit
5. **Group logically** — Personal info → Payment → Confirmation
6. **Show progress** — "Step 2 of 3" reduces anxiety

### Field-Level Best Practices

- [ ] Labels are above input fields (not inside as placeholders that disappear)
- [ ] Placeholder text shows format examples, not label repetition
- [ ] Required fields are the default — mark optional fields instead
- [ ] Input types match keyboard (email → email keyboard, phone → numpad)
- [ ] Autofill is enabled and works correctly (`autocomplete` attributes)
- [ ] Errors appear inline next to the field, not in a banner at the top
- [ ] Error messages tell the user what to do, not what went wrong ("Enter a valid email" not "Invalid input")
- [ ] Successful validation is shown (green check on valid fields)
- [ ] Long forms are broken into multi-step flows with progress indicators
- [ ] Optional fields are clearly marked or removed entirely
- [ ] Smart defaults reduce typing (country auto-detected, date pickers, toggles)
- [ ] "Confirm password" field is replaced with a show/hide toggle
- [ ] Submit button label describes the action ("Create Account", not "Submit")
- [ ] Disabled submit buttons explain _why_ they're disabled (tooltip on hover)

---

## 9. Navigation & Information Architecture

Navigation is how users build a mental model of your product. If the structure doesn't match their mental model, they're lost — and a lost user is an ex-user.

**What the user thinks:** "Where is the thing I need? I thought it would be here."

**What the user does:** Scans primary navigation first. If the label doesn't match their mental model, they start clicking at random (information foraging theory — users follow "information scent").

### Design for It

- [ ] Navigation labels use user language (validated with card sorting)
- [ ] Primary navigation has ≤ 7 items (Hick's Law + Miller's Law)
- [ ] Current location is always visible (breadcrumbs, active tab highlighting, page titles)
- [ ] The logo always links to the home page
- [ ] Critical actions are ≤ 3 clicks/taps from any screen
- [ ] Search is available on every page for products with > 50 content items
- [ ] Mobile navigation uses established patterns (bottom tabs, hamburger menu for secondary)
- [ ] Navigation is consistent across all pages — never moves, never changes
- [ ] Destructive navigation (logout, delete account) is visually separated from primary actions
- [ ] Back button / escape hatch is always available — users should never feel trapped

### Information Scent

Users follow links based on how strongly the link label "smells" like what they're looking for. Weak scent = users click the wrong thing or give up.

- [ ] Link text and button labels describe the destination/action, not generic "Click here"
- [ ] Categories and sections use specific language, not clever/cute names
- [ ] Search results show enough context for users to evaluate relevance without clicking

---

## 10. Motion & Animation Psychology

Animation is not decoration — it's communication. Motion tells users where things came from, where they went, what changed, and what to do next. But bad motion is worse than no motion — it creates nausea, distraction, and delay.

**What the user thinks:** (Nothing — good animation is invisible. Bad animation triggers "wait..." or "ugh.")

### Purpose-Driven Motion

| Purpose         | Example                                                |
| --------------- | ------------------------------------------------------ |
| **Orientation** | Page transitions showing direction of navigation       |
| **Feedback**    | Button press animation confirming the tap              |
| **Continuity**  | Shared element transitioning between screens           |
| **Hierarchy**   | Staggered list items showing parent-child relationship |
| **Delight**     | Confetti on task completion (sparingly!)               |
| **Focus**       | Modal sliding in with background dimming               |

### Timing Guidelines

| Duration  | Use For                                           |
| --------- | ------------------------------------------------- |
| 100-200ms | Micro-interactions (hover, focus, button press)   |
| 200-300ms | UI transitions (modals, menus, panels)            |
| 300-500ms | Layout changes, shared element transitions        |
| 500ms+    | Decorative/delight only — never for functional UI |
| > 1000ms  | **Never.** Users perceive this as broken.         |

### Easing

| Easing                            | When                                           |
| --------------------------------- | ---------------------------------------------- |
| `ease-out` (fast start, slow end) | Elements entering the screen                   |
| `ease-in` (slow start, fast end)  | Elements leaving the screen                    |
| `ease-in-out`                     | Elements moving within the screen              |
| `linear`                          | Only for continuous loops (spinners, progress) |
| `spring`                          | Physical interactions (drag, throw, bounce)    |

### Checklist

- [ ] Every animation has a clear purpose (orientation, feedback, continuity, hierarchy, focus)
- [ ] UI transitions are 200-300ms (200ms for snappy UI, 300ms for meaningful transitions)
- [ ] Animations use `ease-out` for entrances, `ease-in` for exits
- [ ] `prefers-reduced-motion` is respected — animations are skippable/reduced
- [ ] No animation blocks user interaction — users can tap through
- [ ] Animation doesn't repeat unless it's a loading state
- [ ] Only transform and opacity are animated for 60fps performance
- [ ] Stagger is used for lists (50-100ms between items, max 5-7 items staggered)
- [ ] Delight animations are rare — overuse makes them annoying, not delightful

---

## 11. Color, Typography & Emotional Design

Design is emotional first, rational second. Users decide how they feel about your product before they decide what they think about it (the Affect Heuristic). Color and typography are your primary emotional levers.

### Color Psychology (Contextual, Not Universal)

| Color             | Common Associations               | UI Usage                           |
| ----------------- | --------------------------------- | ---------------------------------- |
| **Blue**          | Trust, stability, professionalism | Fintech, enterprise, social media  |
| **Green**         | Success, growth, confirmation     | Positive states, eco, health       |
| **Red**           | Urgency, error, importance        | Errors, destructive actions, sales |
| **Orange/Yellow** | Energy, warning, optimism         | CTAs, warnings, creative products  |
| **Purple**        | Premium, creativity, wisdom       | Premium tiers, creative tools      |
| **Black/Dark**    | Luxury, sophistication, power     | Premium products, fashion, media   |
| **White/Light**   | Clean, minimal, open              | SaaS, health, content platforms    |

### Typography Rules

- [ ] Body text is 16px minimum (18px for readability-critical products)
- [ ] Line height is 1.5x-1.75x for body text
- [ ] Maximum 60-80 characters per line for comfortable reading
- [ ] Only 2 font families maximum (one for headings, one for body — or one for both)
- [ ] Font weights create hierarchy: Bold headings → Medium subheadings → Regular body
- [ ] Readability targets 8th-grade level (even for educated audiences — cognitive load principle)
- [ ] Sufficient color contrast: 4.5:1 for body text, 3:1 for large text (WCAG AA)

### Emotional Design (Don Norman's Three Levels)

| Level          | What It Is                          | Design Application                          |
| -------------- | ----------------------------------- | ------------------------------------------- |
| **Visceral**   | Instant gut reaction (appearance)   | Visual polish, color, imagery, typography   |
| **Behavioral** | Experience of use (function + feel) | Responsiveness, ease, micro-interactions    |
| **Reflective** | Meaning and self-image (identity)   | Brand voice, social proof, values alignment |

### Checklist

- [ ] Color palette is limited (1 primary, 1 accent, 2-3 neutrals, semantic colors for status)
- [ ] Color is never the only indicator of meaning (accessibility: add icons, text, patterns)
- [ ] Typography creates at least 3 levels of hierarchy (heading, subheading, body)
- [ ] Brand personality comes through consistently in color, type, copy tone, and animation style
- [ ] Emotional high points are designed intentionally (success states, empty states, error recovery)

---

## 12. Trust, Credibility & Persuasion

Trust is earned in milliseconds and destroyed in a single bad experience. Stanford's Web Credibility Research found that **75% of users judge a company's credibility based on website design**. Users are hyper-sensitive to signals of trustworthiness — especially when money, data, or commitment is involved.

**What the user thinks:** "Can I trust this? What's the catch? Will they spam me?"

### Trust Signals

- [ ] Social proof is visible near decision points (testimonials, ratings, user counts, logos)
- [ ] Security indicators appear near sensitive inputs (SSL badge, lock icon near payment)
- [ ] Real faces and names are shown (team photos, customer photos > stock images)
- [ ] Pricing is transparent with no hidden fees (surprise costs are the #1 trust killer)
- [ ] Contact information is easily findable (email, chat, phone — even if rarely used)
- [ ] Privacy policy and terms are accessible but not intrusive
- [ ] Third-party trust badges appear near conversion points (BBB, Trustpilot, app store ratings)
- [ ] Generous cancellation/refund policies are highlighted (not hidden)
- [ ] Data usage is explained clearly ("We'll only email you about X")

### Reciprocity & Value-First

- [ ] Free value is offered before asking for commitment (free tier, free tool, sample content)
- [ ] "Give before you ask" — deliver the aha moment before requiring signup
- [ ] Content is genuinely helpful, not gated behind unnecessary forms

### Authority & Social Proof

- [ ] Expert endorsements and logos of known clients are visible
- [ ] User counts or activity metrics are real and specific ("12,847 users" not "thousands")
- [ ] Testimonials include name, photo, company — specificity builds trust
- [ ] Case studies show measurable results, not vague praise

---

## 13. Cognitive Biases — Design With the Grain

These biases are hardwired. You can fight them (and lose users) or design with them (and create intuitive experiences). The goal is ethical alignment — using understanding of human behavior to help users succeed, not to manipulate.

### Decision-Making Biases

| Bias                         | What Happens                                         | Design Application                                                     |
| ---------------------------- | ---------------------------------------------------- | ---------------------------------------------------------------------- |
| **Anchoring**                | First number seen influences all subsequent judgment | Show the premium tier first. Show original price before discount.      |
| **Framing**                  | How information is presented changes the decision    | "Save $120/year" > "$10/month". "95% satisfaction" > "5% complaints".  |
| **Loss Aversion**            | Losing hurts ~2x more than gaining feels good        | "Don't lose your progress" > "Save your progress"                      |
| **Default Effect**           | Users overwhelmingly stick with the default          | Set defaults to the best option for most users                         |
| **Endowment Effect**         | Users value what they already have more              | Let users customize before paying — they'll value it more              |
| **Commitment & Consistency** | Small initial actions lead to larger commitments     | Start with easy tasks in onboarding — micro-commitments build momentum |
| **Bandwagon Effect**         | People follow what others are doing                  | "Most popular" badges, trending indicators, user activity feeds        |

### Perception Biases

| Bias                    | What Happens                                     | Design Application                                                         |
| ----------------------- | ------------------------------------------------ | -------------------------------------------------------------------------- |
| **Mere Exposure**       | Familiarity breeds preference                    | Consistent branding across touchpoints. Follow platform conventions.       |
| **Selective Attention** | Users see what they expect, miss what they don't | Put critical info where users expect it. Don't bury warnings in body text. |
| **Confirmation Bias**   | Users seek info that confirms existing beliefs   | Present new features in terms of problems users already recognize          |
| **Status Quo Bias**     | Users resist change                              | Introduce changes gradually. Let users opt into new experiences.           |

### Ethical Boundary

- [ ] Biases are used to help users make _better_ decisions, not just _your preferred_ decisions
- [ ] Loss aversion messaging is truthful (real deadlines, real scarcity — never fake)
- [ ] Default selections benefit the user, not just the business
- [ ] Social proof numbers are real and verifiable
- [ ] Users can always change their mind — no irreversible commitments without explicit confirmation

---

## 14. Mobile & Touch — Thumb-Zone Reality

Mobile is not "small desktop." It's a fundamentally different context: one-handed, distracted, moving, impatient. **57% of internet traffic is mobile** and climbing. Design for the thumb, the glance, and the interruption.

### Thumb-Zone Map

```
┌────────────────────┐
│    Hard to reach    │  ← Top of screen (avoid primary actions)
│                     │
│   OK but awkward    │
│                     │
│    NATURAL ZONE     │  ← Bottom 1/3 (primary actions HERE)
│ ████████████████████│
│ ████████████████████│
└────────────────────┘
      👍 Thumb
```

### Touch Target Guidelines

WCAG sets a minimum target size. Mobile platform guidelines ask for larger targets; check the platform's own current guidance. The dovindustries rule is the checklist below.

### Checklist

- [ ] Primary actions (CTA, submit, navigate) are in the bottom 1/3 of the screen
- [ ] Touch targets are ≥ 44×44pt with ≥ 8pt spacing between targets
- [ ] No hover-dependent interactions on mobile (no tooltips that require hover)
- [ ] Critical content is above the fold (no scrolling required for primary action)
- [ ] Swipe gestures supplement but never replace visible controls
- [ ] Forms use appropriate mobile keyboards (email, phone, number)
- [ ] Bottom sheets and bottom-anchored CTAs for key actions
- [ ] Pull-to-refresh is implemented where contextually appropriate
- [ ] No horizontal scrolling on mobile (unless explicitly for carousels)
- [ ] Fat-finger errors are prevented — destructive actions require confirmation

---

## 15. Empty States, Errors & Edge Cases

Empty states, errors, and edge cases are where most products reveal their true quality. These are moments of vulnerability — the user is confused, frustrated, or starting fresh. **How you handle these moments defines your brand.**

### Empty States

| Type             | Purpose                               | Example                                                   |
| ---------------- | ------------------------------------- | --------------------------------------------------------- |
| **First-use**    | Teach the user what goes here and how | "No projects yet. Create your first one →"                |
| **No results**   | Prevent dead ends                     | "No results for 'xyz'. Try: broader terms, fewer filters" |
| **Cleared**      | Celebrate completion                  | "All caught up! ✓" (Inbox Zero state)                     |
| **Error-caused** | Explain and offer recovery            | "Couldn't load messages. Check connection → Retry"        |

### Error Handling

- [ ] Error messages are human-readable (not error codes or stack traces)
- [ ] Error messages explain WHAT went wrong AND how to fix it
- [ ] Errors appear inline, close to the source — not in distant banners
- [ ] Destructive errors (data loss, payment failure) are treated with extra care and clarity
- [ ] Form errors don't clear the form — user's input is preserved
- [ ] Network errors offer retry with preserved state
- [ ] 404 pages are helpful — search, navigation, and popular links are included

### Checklist

- [ ] Every "zero state" has been designed (not just default browser blank)
- [ ] Empty states guide the user to the next action with a clear CTA
- [ ] Error messages follow the formula: "What happened + What to do next"
- [ ] Success states are designed with delight (confetti, checkmark, encouraging copy)
- [ ] Offline states are handled gracefully (not just blank screen or error)
- [ ] Edge cases are tested: very long strings, empty strings, special characters, slow networks

---

## 16. Loading, Performance & Perceived Speed

Actual speed matters. Perceived speed matters even more. A 100ms delay reduces conversion by 7% (Akamai). But clever design can make a 2-second load feel instant.

### Perception Thresholds

| Duration  | User Perception                                                |
| --------- | -------------------------------------------------------------- |
| 0-100ms   | Instant — no feedback needed                                   |
| 100-400ms | Slight delay — show micro-feedback (button state change)       |
| 400ms-1s  | Noticeable — show loading indicator                            |
| 1-4s      | Losing attention — show progress bar or skeleton               |
| 4-10s     | Frustrating — show progress %, estimated time, and explain why |
| 10s+      | Abandoned — move to background processing with notification    |

### Techniques

| Technique               | Effect                                                           |
| ----------------------- | ---------------------------------------------------------------- |
| **Skeleton screens**    | Reduce perceived wait by showing page structure immediately      |
| **Optimistic UI**       | Act as if the action succeeded immediately, roll back on failure |
| **Progressive loading** | Show content as it arrives (images loading top-to-bottom)        |
| **Lazy loading**        | Load off-screen content only when user approaches                |
| **Prefetching**         | Load likely-next content before user requests it                 |
| **Blur-up images**      | Show tiny blurred placeholder → sharp image (Medium-style)       |

### Checklist

- [ ] Page load is under 2 seconds on 4G networks
- [ ] Interactive states appear within 100ms of user action
- [ ] Skeleton screens replace blank-screen spinners for content loading
- [ ] Optimistic UI is used for low-risk actions (likes, saves, toggles)
- [ ] Images are lazy-loaded below the fold
- [ ] Heavy operations show progress indicators, not spinners
- [ ] "Time remaining" estimates are shown for operations > 4 seconds
- [ ] Background processing with notifications replaces blocking loading for long operations

---

## 17. Accessibility — Design for All Brains

Accessibility is not a feature — it's a quality. **1 in 5 people** have some form of disability. Beyond ethics, accessible design is legally required (ADA, EAA, WCAG) and often produces better design for everyone (curb cut effect).

### WCAG Core Principles (POUR)

| Principle          | Meaning                      | Key Requirements                                                    |
| ------------------ | ---------------------------- | ------------------------------------------------------------------- |
| **Perceivable**    | Can users sense the content? | Alt text, captions, color contrast, text alternatives               |
| **Operable**       | Can users interact?          | Keyboard navigation, no traps, sufficient time, no seizure triggers |
| **Understandable** | Can users comprehend?        | Consistent navigation, readable text, predictable behavior          |
| **Robust**         | Works with assistive tech?   | Semantic HTML, ARIA roles, works with screen readers                |

### Checklist

- [ ] Color contrast ≥ 4.5:1 for body text, ≥ 3:1 for large text (WCAG AA)
- [ ] Color is never the sole indicator of meaning (add icons, text, patterns)
- [ ] All images have meaningful alt text (or `alt=""` for decorative)
- [ ] All interactive elements are keyboard-accessible (Tab, Enter, Space, Escape)
- [ ] Focus states are visible and clear (never `outline: none` without replacement)
- [ ] Semantic HTML is used (`<button>`, `<nav>`, `<main>`, `<h1>`-`<h6>` in order)
- [ ] ARIA roles are used only when semantic HTML is insufficient
- [ ] `prefers-reduced-motion` is respected — essential animations show, decorative ones hide
- [ ] `prefers-color-scheme` is supported (dark mode as a first-class experience)
- [ ] Touch targets ≥ 44×44px
- [ ] Form inputs have associated `<label>` elements
- [ ] Error messages are announced to screen readers (aria-live regions)
- [ ] No content requires horizontal scrolling at 320px viewport width
- [ ] Cognitive accessibility: plain language, consistent patterns, forgiving inputs

---

## 18. Dark Patterns — What Never to Do

Dark patterns exploit cognitive biases to trick users into actions they didn't intend. They might boost short-term metrics but destroy trust, generate support tickets, increase churn, and — increasingly — violate laws (FTC, EU Digital Services Act).

### The Hall of Shame

| Dark Pattern          | What It Does                                          | Why It's Destructive                                |
| --------------------- | ----------------------------------------------------- | --------------------------------------------------- |
| **Confirmshaming**    | "No thanks, I don't like saving money"                | Emotional manipulation. Users resent it.            |
| **Roach Motel**       | Easy to sign up, nearly impossible to cancel          | Generates rage. Creates regulatory risk.            |
| **Hidden Costs**      | Fees revealed only at checkout                        | #1 cause of cart abandonment. Trust killer.         |
| **Forced Continuity** | Free trial → auto-charge with no warning              | Generates chargebacks, support costs, bad reviews   |
| **Misdirection**      | Visual design steers users away from preferred option | Users feel tricked. Word of mouth turns negative.   |
| **Sneak into Basket** | Items added without user consent                      | Immediate trust violation. Legal risk in EU.        |
| **Bait and Switch**   | User expects one thing, gets another                  | Destroys brand credibility permanently              |
| **Disguised Ads**     | Ads designed to look like content or navigation       | Users feel deceived. Reduces trust in real content. |
| **Fake Urgency**      | "Only 2 left!" (when it's not true)                   | Short-term conversion, long-term credibility loss   |
| **Fake Social Proof** | Manufactured reviews or inflated numbers              | Legal risk. Devastating when exposed.               |

### The Ethical Alternative

- [ ] Cancellation is as easy as signup — same number of steps, same prominence
- [ ] All costs are visible before any commitment is requested
- [ ] Pre-checked boxes default to the user's interest, not the business's
- [ ] Decline options are presented with equal visual weight to accept options
- [ ] Urgency and scarcity are only communicated when real and verifiable
- [ ] Users can always undo, go back, or change their mind
- [ ] Privacy settings default to the most private option
- [ ] Testimonials and numbers are real and verifiable

---

## 19. Conversion & Behavioral Design

Good conversion design is invisible. The user doesn't feel "converted" — they feel helped. Every friction point between intent and action is a leak in your funnel.

### The Fogg Behavior Model

Behavior = **Motivation** × **Ability** × **Prompt** (all three must be present simultaneously)

| Factor         | If Missing                          | Fix                                                           |
| -------------- | ----------------------------------- | ------------------------------------------------------------- |
| **Motivation** | User doesn't care enough            | Show value clearly. Connect to user's goal. Use social proof. |
| **Ability**    | Task is too hard or long            | Reduce steps. Simplify inputs. Provide defaults.              |
| **Prompt**     | User doesn't notice the opportunity | Clear CTA. Right timing. Right placement.                     |

### Friction Audit

Walk through every flow and ask at each step:

1. Does the user know what to do next? (Clarity)
2. Does the user want to do it? (Motivation)
3. Can the user do it easily? (Ability)
4. Is the next step obviously presented? (Prompt)

If any answer is "no" — you have a leak.

### CTA Design

- [ ] CTA copy describes the _outcome_, not the _action_ ("Get Started Free" not "Submit")
- [ ] One primary CTA per screen — visually dominant
- [ ] CTA color is the highest-contrast element that doesn't appear elsewhere
- [ ] CTA is positioned after enough context to motivate but before user loses interest
- [ ] Above-the-fold CTA for simple decisions; below-content CTA for considered decisions
- [ ] CTAs repeat at logical intervals on long pages (not just top and bottom)

### Pricing & Decision Architecture

- [ ] Recommend one option clearly ("Most Popular" badge)
- [ ] Anchor the highest price first (makes mid-tier feel reasonable)
- [ ] Offer exactly 3 tiers when possible (paradox of choice at 4+)
- [ ] Show price as daily/monthly equivalent when annual is high ("Less than $2/day")
- [ ] Highlight what users GET, not what they pay
- [ ] Free tier or free trial removes risk — let users experience before committing

### Checklist

- [ ] Every conversion flow has been friction-audited with the Fogg model
- [ ] The primary CTA is unmissable — largest, most contrasted, most prominent
- [ ] Sign-up forms request minimum viable information
- [ ] Social proof appears near decision points (not buried on a separate page)
- [ ] Risk-reducers are visible near commitment (guarantee, cancel anytime, no CC required)
- [ ] Progress indicators are used for multi-step flows (Zeigarnik + goal gradient)
- [ ] Abandoned flows can be resumed (saved state, email reminders)

---

## 20. Testing, Measuring & Iterating

**Designers are not users.** Your intuition is trained, biased, and disconnected from your actual audience. Every assumption must be validated. The best product teams ship fast, test immediately, and let data override opinion.

### Testing Hierarchy (Cost vs. Insight)

| Method                   | When                                      | Participants   | Cost   |
| ------------------------ | ----------------------------------------- | -------------- | ------ |
| **5-second test**        | First impressions, value prop clarity     | 20+ online     | $      |
| **Heuristic evaluation** | Expert review against principles          | 3-5 experts    | $      |
| **Usability testing**    | Task completion, navigation, friction     | 5-8 users      | $$     |
| **A/B testing**          | Comparing specific variants               | 1000+ visitors | $$-$$$ |
| **Session recordings**   | Understanding real behavior patterns      | Passive        | $$     |
| **Heatmaps**             | Where users click, scroll, hover          | Passive        | $$     |
| **Surveys / NPS**        | Satisfaction, sentiment, feature requests | 100+ users     | $      |
| **Analytics**            | Funnels, drop-off, feature usage          | Passive        | $-$$   |

### The 5-User Rule (Nielsen)

Testing with **5 users** catches ~85% of usability problems. Don't wait for large sample sizes — test early, test often, fix the obvious stuff, test again.

### Key Metrics to Track

| Metric                           | What It Tells You                          |
| -------------------------------- | ------------------------------------------ |
| **Task completion rate**         | Can users do what they came to do?         |
| **Time on task**                 | How efficiently can they do it?            |
| **Error rate**                   | How often do users make mistakes?          |
| **Drop-off rate**                | Where do users abandon flows?              |
| **System Usability Scale (SUS)** | Overall perceived usability (scored 0-100) |
| **Net Promoter Score (NPS)**     | Would users recommend you?                 |
| **Customer Effort Score (CES)**  | How easy was this to accomplish?           |
| **First-click accuracy**         | Do users know where to go first?           |

### The Test-Ship-Measure Loop

```
  ┌─────────────┐
  │  Hypothesize │ ← "Users abandon because the form is too long"
  └──────┬──────┘
         ▼
  ┌─────────────┐
  │   Design     │ ← Create a shorter multi-step variant
  └──────┬──────┘
         ▼
  ┌─────────────┐
  │  Test (5 users) │ ← Usability test: can they complete it?
  └──────┬──────┘
         ▼
  ┌─────────────┐
  │   Ship       │ ← Deploy to a % of traffic
  └──────┬──────┘
         ▼
  ┌─────────────┐
  │   Measure    │ ← A/B test: did completion rate increase?
  └──────┬──────┘
         ▼
  ┌─────────────┐
  │   Learn      │ ← Iterate based on data, not opinion
  └──────┴──────┘
         ↻ Repeat
```

### Checklist

- [ ] Every major flow has been tested with ≥ 5 real users
- [ ] Session recordings are reviewed weekly for pattern recognition
- [ ] Conversion funnels are instrumented with drop-off tracking at every step
- [ ] A/B tests are used for high-impact decisions (not design preference debates)
- [ ] Design decisions can be traced to either user research or data — not just "I think"
- [ ] Heuristic evaluations are run against Nielsen's 10 heuristics before each major release
- [ ] Post-launch: SUS or CES scores are collected and tracked over time
- [ ] Insights from testing are documented and shared across the team

---

## Quick Reference — The 10 Commandments

1. **One action per screen.** If everything is important, nothing is.
2. **Show, don't tell.** Learning by doing > reading instructions.
3. **400ms or it's broken.** Every interaction needs visible feedback, fast.
4. **Design for scanning, not reading.** Headlines, hierarchy, whitespace.
5. **Default to the right choice.** The "do nothing" path should be correct.
6. **Progressive disclosure.** Simple now, complex when they're ready.
7. **Celebrate success.** The end of every flow deserves design attention.
8. **Respect the brain.** 3-5 items per group. Familiar patterns. Minimum choices.
9. **Test with 5 users.** Your intuition is wrong. Their behavior is the truth.
10. **Earn trust in milliseconds.** Beautiful, fast, transparent, and honest.

---

## Resources

Search for each by name; links are left out because they go stale.

- Laws of UX — Jon Yablonski's interactive reference
- Nielsen Norman Group (NN/g) — UX research
- Jakob Nielsen — 10 Usability Heuristics
- Baymard Institute — e-commerce UX research
- Don Norman — The Design of Everyday Things
- Steve Krug — Don't Make Me Think
- Nir Eyal — Hooked: How to Build Habit-Forming Products
- BJ Fogg — Tiny Habits and the Fogg Behavior Model
- Interaction Design Foundation
- WCAG (Web Content Accessibility Guidelines), from the W3C
- Web Sustainability Guidelines, from the W3C
