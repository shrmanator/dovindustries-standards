# GitHub README Checklist

**Timeless Principles for Project Documentation**

Your README is the front door to your project. It's the first thing people see, and often the last — if it doesn't immediately answer their questions.

**You have 30 seconds to convince someone your project is worth their time.**

---

## 0) The README Philosophy

### What a README Must Do

In order of priority:

1. **Explain what this is** — in one sentence
2. **Show it in action** — screenshot, gif, or code snippet
3. **Get them running** — in under 5 minutes
4. **Answer "why should I use this?"** — the value proposition
5. **Point to more docs** — if they want to go deeper

### The 30-Second Rule

A visitor should understand within 30 seconds:

- [ ] **What** the project does
- [ ] **Who** it's for
- [ ] **Why** they should care
- [ ] **How** to get started

If they have to scroll to understand what your project is, you've lost most visitors.

### The Two Audiences

**Evaluators** — "Should I use this?"

- Want to quickly understand what it does
- Looking for credibility signals (stars, activity, sponsors)
- Need to see it working (demos, screenshots)

**Users** — "How do I use this?"

- Want to get started immediately
- Looking for installation instructions
- Need API reference and examples

Your README must serve both, in that order.

---

## 1) The Header

### Project Name & Description

```markdown
# Project Name

One-line description that explains what this does and who it's for.
```

- [ ] **Name is memorable** and easy to type
- [ ] **Description is one sentence** (two max)
- [ ] **Description answers "what is this?"** not "what does this do?"
- [ ] **No jargon** — understandable to someone new to the space

**Good examples:**

```
# Tidepool
A tiny job queue for Python

# Inkwell
A Markdown editor that runs in the terminal

# Ledgerline
Double-entry bookkeeping as a TypeScript library
```

**Bad examples:**

```
# MyProject
A highly performant, scalable, enterprise-grade solution for...

# CoolLib
This project provides functionality for doing things with stuff...
```

### Badges

```markdown
![npm version](https://badges.example.com/version.svg)
![build status](https://github.com/user/repo/actions/workflows/ci.yml/badge.svg)
![license](https://badges.example.com/license.svg)
```

- [ ] **Build status** — Is it working?
- [ ] **Version** — What's the current release?
- [ ] **License** — Can I use this?
- [ ] **Downloads/Stars** — Social proof (optional)
- [ ] **Coverage** — How well tested? (optional)

**Badge principles:**

- [ ] **Only include meaningful badges** (not badge spam)
- [ ] **Keep them on one line** if possible
- [ ] **Most important first** (build status, version)
- [ ] Badges should **link somewhere useful**

### Hero Image / Demo

```markdown
<p align="center">
  <img src="demo.gif" alt="Demo" width="600">
</p>
```

- [ ] **Show, don't tell** — A gif/screenshot is worth 1000 words
- [ ] **Demo the core feature** — What makes this valuable?
- [ ] **Keep it short** — 5-10 seconds for gifs
- [ ] **High quality** — Crisp, readable, professional
- [ ] **Appropriate size** — Not too large, loads quickly

---

## 2) The Hook

### Why This Exists

Immediately after the header, answer: **"Why should I use this?"**

```markdown
## Why Project Name?

- 🚀 **Fast** — 10x faster than alternatives
- 🔒 **Secure** — Built-in XSS protection
- 📦 **Tiny** — Only 2kb gzipped
- 🎯 **Simple** — Learn in 5 minutes
```

- [ ] **Lead with benefits**, not features
- [ ] **Be specific** — "Fast" → "10x faster than X"
- [ ] **Be honest** — Don't overclaim
- [ ] **Differentiate** — Why this over alternatives?
- [ ] **Use emojis sparingly** — They help scanning but can be overdone

### Quick Taste

Give them a taste of what using it looks like:

````markdown
## Quick Example

```javascript
import { magic } from "your-package";

const result = magic("hello");
// => 'HELLO!'
```
````

- [ ] **Minimal viable example** — Smallest code that shows value
- [ ] **Copy-pasteable** — Should actually work
- [ ] **Shows the "aha moment"** — The core value proposition
- [ ] **No boilerplate** — Skip the setup, show the payoff

---

## 3) Installation

### Getting Started

````markdown
## Installation

```bash
npm install your-package
```

or with yarn:

```bash
yarn add your-package
```
````

- [ ] **Package manager commands** — npm, yarn, pnpm, bun
- [ ] **One command if possible** — No multi-step installation
- [ ] **Prerequisites listed** — If any (Node version, etc.)
- [ ] **Multiple platforms** — If applicable (brew, apt, etc.)

### Requirements / Prerequisites

```markdown
### Requirements

- Node.js 20.9+
- A SQL database (optional, for persistence)
```

- [ ] **Version requirements** are clear
- [ ] **Optional vs required** dependencies distinguished
- [ ] **Links to installation guides** for prerequisites

### Quick Start

````markdown
## Quick Start

1. Install the package:

   ```bash
   npm install your-package
   ```

2. Create a config file:

   ```bash
   npx your-package init
   ```

3. Start the server:
   ```bash
   npx your-package start
   ```

Open http://localhost:3000 to see it running.
````

- [ ] **Numbered steps** — Clear sequence
- [ ] **Copy-pasteable commands** — Actually work
- [ ] **Under 5 minutes** — From zero to running
- [ ] **Success checkpoint** — How do they know it worked?

---

## 4) Usage & Examples

### Basic Usage

````markdown
## Usage

```javascript
import { createClient } from "your-package";

const client = createClient({
  apiKey: process.env.API_KEY,
});

const result = await client.doThing();
console.log(result);
```
````

- [ ] **Most common use case first**
- [ ] **Working code** — Not pseudocode
- [ ] **Shows imports** — Don't assume they know
- [ ] **Realistic** — Uses actual patterns (env vars, async, etc.)

### More Examples

````markdown
### Advanced Usage

<details>
<summary>Custom configuration</summary>

```javascript
const client = createClient({
  apiKey: process.env.API_KEY,
  timeout: 5000,
  retries: 3,
});
```

</details>

<details>
<summary>Error handling</summary>

```javascript
try {
  const result = await client.doThing();
} catch (error) {
  if (error instanceof RateLimitError) {
    // Handle rate limit
  }
}
```

</details>
````

- [ ] **Progressive disclosure** — Basic first, advanced in collapsibles
- [ ] **Common scenarios covered** — Error handling, configuration, etc.
- [ ] **Copy-pasteable** — Every example should work
- [ ] **Comments explain** — What's happening and why

### API Reference (Summary)

```markdown
## API

### `createClient(options)`

Creates a new client instance.

| Option    | Type     | Default  | Description              |
| --------- | -------- | -------- | ------------------------ |
| `apiKey`  | `string` | required | Your API key             |
| `timeout` | `number` | `30000`  | Request timeout in ms    |
| `retries` | `number` | `0`      | Number of retry attempts |

**Returns:** `Client`

### `client.doThing(input)`

Does the thing.

**Parameters:**

- `input` (`string`): The input to process

**Returns:** `Promise<Result>`
```

- [ ] **Function signatures** are clear
- [ ] **Parameters documented** with types and defaults
- [ ] **Return values** specified
- [ ] **Brief** — Link to full docs for details

---

## 5) Features

### Feature List

```markdown
## Features

- ✅ **Feature One** — Brief explanation
- ✅ **Feature Two** — Brief explanation
- ✅ **Feature Three** — Brief explanation
- 🚧 **Coming Soon** — Planned feature
```

- [ ] **Scannable** — Can understand features at a glance
- [ ] **Benefit-oriented** — Why the feature matters
- [ ] **Honest about status** — What's done vs planned
- [ ] **Not exhaustive** — Highlight the important ones

### Comparison Table (Optional)

```markdown
## Comparison

| Feature     | This Project | Alternative A | Alternative B |
| ----------- | :----------: | :-----------: | :-----------: |
| Fast        |      ✅      |      ❌       |      ✅       |
| TypeScript  |      ✅      |      ✅       |      ❌       |
| Bundle Size |     2kb      |     45kb      |     12kb      |
```

- [ ] **Fair comparison** — Don't misrepresent alternatives
- [ ] **Objective metrics** — Bundle size, performance, etc.
- [ ] **Clear why yours wins** — But acknowledge tradeoffs
- [ ] **Link to sources** — For claims you make

---

## 6) Configuration

### Configuration Options

````markdown
## Configuration

Create a `config.json` file in your project root:

```json
{
  "option1": "value",
  "option2": true
}
```

Or use environment variables:

```bash
MYPROJECT_OPTION1=value
MYPROJECT_OPTION2=true
```

### Options

| Option    | Env Var             | Type      | Default     | Description |
| --------- | ------------------- | --------- | ----------- | ----------- |
| `option1` | `MYPROJECT_OPTION1` | `string`  | `"default"` | Does X      |
| `option2` | `MYPROJECT_OPTION2` | `boolean` | `false`     | Enables Y   |
````

- [ ] **All options documented**
- [ ] **Defaults specified** — What happens if not set?
- [ ] **Types clear** — String, number, boolean, etc.
- [ ] **Example config file** — Copy-pasteable
- [ ] **Environment variables** — For sensitive values

---

## 7) Documentation Links

### Pointing to More

```markdown
## Documentation

- 📖 [Full Documentation](https://docs.example.com)
- 🎓 [Tutorial](https://docs.example.com/tutorial)
- 📚 [API Reference](https://docs.example.com/api)
- 💡 [Examples](https://github.com/user/repo/tree/main/examples)
- ❓ [FAQ](https://docs.example.com/faq)
```

- [ ] **README is not the full docs** — Link out for depth
- [ ] **Clear labels** — What will they find at each link?
- [ ] **Links work** — Test them
- [ ] **Organized** — Most useful first

---

## 8) Contributing

### Contribution Guidelines

````markdown
## Contributing

Contributions are welcome! Please read our [Contributing Guide](CONTRIBUTING.md) before submitting a PR.

### Quick Start for Contributors

```bash
# Clone the repo
git clone https://github.com/user/repo.git

# Install dependencies
npm install

# Run tests
npm test

# Start dev server
npm run dev
```

See [CONTRIBUTING.md](CONTRIBUTING.md) for detailed guidelines.
````

- [ ] **Welcoming tone** — Contributions are wanted
- [ ] **Link to CONTRIBUTING.md** — For detailed guidelines
- [ ] **Quick setup for contributors** — How to get dev environment running
- [ ] **Where to start** — Good first issues, areas needing help

### Code of Conduct

```markdown
## Code of Conduct

This project follows the Contributor Covenant.
Please read our [Code of Conduct](CODE_OF_CONDUCT.md) before participating.
```

- [ ] **Link to Code of Conduct** — Sets expectations
- [ ] **Brief mention** — Don't need full text in README

---

## 9) Support & Community

### Getting Help

```markdown
## Support

- 💬 [Discord](https://chat.example.com) — Chat with the community
- 🐛 [Issues](https://github.com/user/repo/issues) — Report bugs
- 💡 [Discussions](https://github.com/user/repo/discussions) — Ask questions
- 🐦 [Twitter](https://social.example.com/project) — Updates and announcements
```

- [ ] **Clear channels** — Where to go for what
- [ ] **Response expectations** — How quickly can they expect help?
- [ ] **Bug reports vs questions** — Direct to right place

### Sponsors / Funding

```markdown
## Sponsors

<a href="https://github.com/sponsors/user">
  <img src="https://badges.example.com/sponsor.svg" alt="Sponsor">
</a>

This project is supported by:

- [Sponsor Name](https://sponsor.com)

[Become a sponsor](https://github.com/sponsors/user)
```

- [ ] **Acknowledge sponsors** — Give credit
- [ ] **Link to sponsor** — Make it easy to support
- [ ] **Not too prominent** — Support, don't beg

---

## 10) Project Meta

### License

```markdown
## License

MIT © [Your Name](https://yoursite.com)

See [LICENSE](LICENSE) for details.
```

- [ ] **License clearly stated** — MIT, Apache, GPL, etc.
- [ ] **Link to LICENSE file** — Full text
- [ ] **Brief** — One line is enough

### Acknowledgments

```markdown
## Acknowledgments

- Built on [Library](https://library.com)
- Inspired by [Project](https://project.com)
- Thanks to all [contributors](https://github.com/user/repo/graphs/contributors)
```

- [ ] **Credit dependencies** — Major ones that make this possible
- [ ] **Credit inspiration** — If based on or inspired by another project
- [ ] **Thank contributors** — Link to contributors page

### Status / Roadmap

```markdown
## Status

⚠️ **Beta** — API may change before 1.0

### Roadmap

- [x] Core functionality
- [x] TypeScript support
- [ ] Plugin system
- [ ] CLI tool

See [ROADMAP.md](ROADMAP.md) for details.
```

- [ ] **Current status** — Alpha, beta, stable, deprecated?
- [ ] **What's planned** — Give visibility into direction
- [ ] **What's done** — Show progress

---

## 11) Formatting & Style

### Markdown Best Practices

- [ ] **Headers create clear hierarchy** — H1 for title, H2 for sections
- [ ] **Code blocks have language hints** — ` ```javascript `, ` ```bash `
- [ ] **Links are descriptive** — Not "click here"
- [ ] **Tables for structured data** — Options, comparisons
- [ ] **Collapsible sections** for lengthy content — `<details>`

### Visual Hierarchy

- [ ] **Most important info first** — Don't bury the lede
- [ ] **Scannable** — Headers, bullets, bold for emphasis
- [ ] **Not a wall of text** — Break up with examples, images
- [ ] **Consistent formatting** — Same style throughout
- [ ] **Appropriate length** — Comprehensive but not overwhelming

### Images & Media

- [ ] **Images are in repo** — Not external links that break
- [ ] **Alt text for accessibility** — `![Description](image.png)`
- [ ] **Reasonable file sizes** — Optimize images
- [ ] **Center important images** — `<p align="center">`
- [ ] **Gifs for demos** — Short, focused, high quality

### Table of Contents

For longer READMEs:

```markdown
## Table of Contents

- [Installation](#installation)
- [Usage](#usage)
- [Configuration](#configuration)
- [API](#api)
- [Contributing](#contributing)
- [License](#license)
```

- [ ] **Include for long READMEs** — If scrolling is required
- [ ] **Links work** — Test anchor links
- [ ] **Not too granular** — Main sections only

---

## 12) Common Mistakes

### Content Mistakes

| Mistake             | Better                                   |
| ------------------- | ---------------------------------------- |
| No description      | One clear sentence explaining what it is |
| Jargon-heavy intro  | Plain language anyone can understand     |
| No demo/screenshot  | Show it working immediately              |
| Installation buried | Installation in first few sections       |
| No examples         | Working, copy-pasteable code             |
| Examples don't work | Test every example                       |
| Outdated content    | Keep README in sync with code            |

### Structure Mistakes

| Mistake               | Better                        |
| --------------------- | ----------------------------- |
| Wall of text          | Headers, bullets, code blocks |
| Important info buried | Most important first          |
| No table of contents  | Add TOC for long READMEs      |
| Everything in README  | Link to detailed docs         |
| No clear sections     | Consistent header hierarchy   |

### Tone Mistakes

| Mistake        | Better                                      |
| -------------- | ------------------------------------------- |
| Too salesy     | Honest, let the project speak               |
| Too humble     | Confident about what it does well           |
| Too formal     | Friendly and approachable                   |
| No personality | Let your voice show                         |
| Apologetic     | "This is production-ready" or don't release |

### Maintenance Mistakes

| Mistake                 | Better                              |
| ----------------------- | ----------------------------------- |
| Broken links            | Test links regularly                |
| Outdated badges         | Keep badges current                 |
| Old screenshots         | Update when UI changes              |
| Version mismatch        | README matches current release      |
| Dead project, no notice | Add deprecation notice if abandoned |

---

## 13) README Templates

### Minimal README

````markdown
# Project Name

Brief description of what this does.

## Installation

```bash
npm install project-name
```

## Usage

```javascript
import { thing } from "project-name";

thing();
```

## License

MIT
````

### Standard README

````markdown
# Project Name

![Build Status](badge) ![Version](badge) ![License](badge)

One-line description.

<p align="center">
  <img src="demo.gif" alt="Demo" width="600">
</p>

## Features

- ✅ Feature one
- ✅ Feature two
- ✅ Feature three

## Installation

```bash
npm install project-name
```

## Quick Start

```javascript
import { createClient } from "project-name";

const client = createClient();
await client.doThing();
```

## Documentation

See [full documentation](https://docs.example.com) for more details.

## Contributing

Contributions welcome! See [CONTRIBUTING.md](CONTRIBUTING.md).

## License

MIT © [Your Name](https://yoursite.com)
````

### Comprehensive README

````markdown
# Project Name

![Build](badge) ![Version](badge) ![Downloads](badge) ![License](badge)

One-line description.

<p align="center">
  <img src="demo.gif" alt="Demo" width="600">
</p>

## Why Project Name?

- 🚀 **Fast** — Specific claim
- 🔒 **Secure** — Specific claim
- 📦 **Tiny** — Specific claim

## Table of Contents

- [Installation](#installation)
- [Quick Start](#quick-start)
- [Usage](#usage)
- [Configuration](#configuration)
- [API Reference](#api-reference)
- [Contributing](#contributing)
- [License](#license)

## Installation

### Requirements

- Node.js 20.9+

### Package Manager

```bash
npm install project-name
# or
yarn add project-name
# or
pnpm add project-name
```

## Quick Start

```bash
npx project-name init
npx project-name start
```

Open http://localhost:3000

## Usage

### Basic Example

```javascript
// Code here
```

### Advanced Usage

<details>
<summary>Configuration options</summary>

```javascript
// Code here
```

</details>

<details>
<summary>Error handling</summary>

```javascript
// Code here
```

</details>

## Configuration

| Option    | Type     | Default     | Description |
| --------- | -------- | ----------- | ----------- |
| `option1` | `string` | `"default"` | Does X      |

## API Reference

### `functionName(params)`

Description.

**Parameters:**

- `param` (`type`): Description

**Returns:** `ReturnType`

See [full API docs](https://docs.example.com/api).

## Contributing

Contributions are welcome! Please read [CONTRIBUTING.md](CONTRIBUTING.md).

### Development Setup

```bash
git clone https://github.com/user/repo.git
cd repo
npm install
npm test
```

## Support

- 💬 [Discord](https://chat.example.com)
- 🐛 [Issues](https://github.com/user/repo/issues)
- 💡 [Discussions](https://github.com/user/repo/discussions)

## Acknowledgments

- [Dependency](https://link.com) — What it does
- Thanks to all [contributors](https://github.com/user/repo/graphs/contributors)

## License

MIT © [Your Name](https://yoursite.com)
````

---

## Quick Reference: README Sections

### Required (Every README)

- [ ] **Project name** — Clear, memorable
- [ ] **Description** — One sentence
- [ ] **Installation** — How to install
- [ ] **Basic usage** — Minimal example
- [ ] **License** — What license?

### Recommended (Most READMEs)

- [ ] **Demo/screenshot** — Show it working
- [ ] **Features** — What does it do?
- [ ] **Quick start** — Zero to running
- [ ] **API/Usage examples** — How to use it
- [ ] **Contributing** — How to help
- [ ] **Support** — Where to get help

### Optional (Larger Projects)

- [ ] **Badges** — Build status, version, etc.
- [ ] **Table of contents** — For navigation
- [ ] **Configuration reference** — All options
- [ ] **Comparison** — vs alternatives
- [ ] **Roadmap** — What's planned
- [ ] **Sponsors** — Funding acknowledgment
- [ ] **Acknowledgments** — Credits

---

## The Quality Bar

Before publishing, ask:

- [ ] Can someone understand **what this is** in 10 seconds?
- [ ] Can someone **install and run** it in 5 minutes?
- [ ] Do all **examples actually work**?
- [ ] Do all **links work**?
- [ ] Would **I** want to use a project with this README?
- [ ] Is this README **up to date** with the current code?

---

## How to Use This Checklist

### For New Projects

Use the templates as starting points, customize from there.

### For Existing Projects

Audit against the checklist, prioritize what's missing.

### For Open Source

More emphasis on Contributing, Support, Community sections.

### For Internal/Private Projects

Can be lighter on badges, sponsors, comparison — focus on usage.

### For Review

Use Quick Reference to ensure nothing major is missing.
