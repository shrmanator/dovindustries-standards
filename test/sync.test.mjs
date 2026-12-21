import assert from "node:assert/strict";
import {
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { join } from "node:path";
import { describe, test } from "node:test";
import { git, runScript, tempDir, tempProject } from "./helpers.mjs";

const SYNC = "scripts/cli.mjs";
const CHECKLIST = ".dovindustries/checklists/dovindustries-testing-checklist.md";
const START = "<!-- dovindustries-standards:start -->";
const END = "<!-- dovindustries-standards:end -->";
const HOOK_COMMAND = 'node "$CLAUDE_PROJECT_DIR/.dovindustries/hooks/lint-on-write.mjs"';

const settingsOf = (project) =>
  JSON.parse(readFileSync(join(project, ".claude/settings.json"), "utf8"));
const commands = (project) =>
  settingsOf(project).hooks.PostToolUse.flatMap((group) => group.hooks.map((hook) => hook.command));

function writeSettings(project, settings) {
  mkdirSync(join(project, ".claude"), { recursive: true });
  const text = typeof settings === "string" ? settings : JSON.stringify(settings);
  writeFileSync(join(project, ".claude/settings.json"), text);
}

function synced() {
  const project = tempProject();
  assert.equal(runScript(SYNC, [project]).status, 0);
  return project;
}

describe("sync", () => {
  test("adds the rules, checklists and hook, and registers the hook", () => {
    const project = synced();

    for (const file of [
      "AGENTS.md",
      "CLAUDE.md",
      CHECKLIST,
      ".dovindustries/checklists/dovindustries-boundaries-guide.md",
      ".dovindustries/hooks/lint-on-write.mjs",
    ]) {
      assert.ok(existsSync(join(project, file)), file);
    }
    assert.ok(!existsSync(join(project, ".claude/skills")), "adds no agent-only skill");
    assert.deepEqual(commands(project), [HOOK_COMMAND]);
  });

  test("registers the gate-before-push hook, set to block a push when it fails", () => {
    const [group, ...others] = settingsOf(synced()).hooks.PreToolUse;

    assert.deepEqual(others, []);
    assert.equal(group.matcher, "Bash");
    const [hook] = group.hooks;
    assert.equal(
      hook.command,
      'node "$CLAUDE_PROJECT_DIR/.dovindustries/hooks/gate-before-push.mjs"',
    );
    assert.equal(
      hook.onFailure,
      "block",
      "a crash or timeout must block, not let the push through",
    );
    assert.equal(hook.if, "Bash(git *)");
  });

  test("adds the shared Ruff config only to Python projects", () => {
    const python = tempProject("pyproject.toml");
    runScript(SYNC, [python]);

    assert.ok(existsSync(join(python, ".dovindustries/ruff.toml")));
    assert.ok(!existsSync(join(synced(), ".dovindustries/ruff.toml")));
  });

  test("keeps existing settings and registers the hook once", () => {
    const project = tempProject();
    const own = { matcher: "Write", hooks: [{ type: "command", command: "x" }] };
    writeSettings(project, { permissions: { allow: ["Bash(ls)"] }, hooks: { PostToolUse: [own] } });

    runScript(SYNC, [project]);
    runScript(SYNC, [project]);

    assert.deepEqual(settingsOf(project).permissions, { allow: ["Bash(ls)"] });
    assert.deepEqual(commands(project), ["x", HOOK_COMMAND]);
  });

  test("replaces an older entry for the hook instead of adding a second", () => {
    const project = tempProject();
    const old = { type: "command", command: "node .claude/hooks/dovindustries-lint-on-write.mjs" };
    writeSettings(project, { hooks: { PostToolUse: [{ matcher: "Edit|Write", hooks: [old] }] } });

    runScript(SYNC, [project]);

    assert.deepEqual(commands(project), [HOOK_COMMAND]);
  });

  test("removes managed files that left the standards and keeps the project's own", () => {
    const project = synced();
    mkdirSync(join(project, ".claude/rules"), { recursive: true });
    writeFileSync(join(project, ".claude/rules/dovindustries-coding-rules.md"), "old layout");
    const oldSkill = ".claude/skills/dovindustries-coding-standards/SKILL.md";
    mkdirSync(join(project, ".claude/skills/dovindustries-coding-standards"), { recursive: true });
    writeFileSync(join(project, oldSkill), "removed in 0.3.1");
    writeFileSync(join(project, ".dovindustries/checklists/retired.md"), "old");
    writeFileSync(join(project, ".claude/rules/project-notes.md"), "ours");

    runScript(SYNC, [project]);

    assert.ok(!existsSync(join(project, ".claude/skills/dovindustries-coding-standards")));
    assert.ok(
      existsSync(join(project, ".claude/skills")),
      "an empty folder of the project's stays",
    );
    assert.ok(!existsSync(join(project, ".claude/rules/dovindustries-coding-rules.md")));
    assert.ok(!existsSync(join(project, ".dovindustries/checklists/retired.md")));
    assert.ok(existsSync(join(project, ".claude/rules/project-notes.md")));
  });
});

describe("sync: files git ignores", () => {
  test("a tool's cache inside .dovindustries is neither out of date nor deleted", () => {
    const project = synced();
    git(project, "init", "-q");
    writeFileSync(join(project, ".gitignore"), ".ruff_cache/\n");
    mkdirSync(join(project, ".dovindustries/.ruff_cache"), { recursive: true });
    writeFileSync(join(project, ".dovindustries/.ruff_cache/CACHEDIR.TAG"), "cache");

    const check = runScript(SYNC, ["--check", project]);
    runScript(SYNC, [project]);

    assert.equal(check.status, 0, check.stderr);
    assert.ok(existsSync(join(project, ".dovindustries/.ruff_cache/CACHEDIR.TAG")));
  });
});

describe("sync: AGENTS.md and CLAUDE.md", () => {
  const read = (project, file) => readFileSync(join(project, file), "utf8");
  const section = (text) => text.slice(text.indexOf(START), text.indexOf(END) + END.length);

  test("puts the rules in a marked section of a new AGENTS.md", () => {
    const agents = read(synced(), "AGENTS.md");

    assert.match(agents, /^# AGENTS\.md\n\n<!-- dovindustries-standards:start -->/);
    assert.match(section(agents), /## dovindustries coding rules/);
    assert.match(section(agents), /### Swappable boundaries/);
  });

  test("adds the section to an existing AGENTS.md without touching the rest", () => {
    const project = tempProject();
    writeFileSync(join(project, "AGENTS.md"), "# Our project\n\nUse pnpm.\n");

    runScript(SYNC, [project]);
    runScript(SYNC, [project]);

    const agents = read(project, "AGENTS.md");
    assert.ok(agents.startsWith("# Our project\n\nUse pnpm.\n\n" + START));
    assert.equal(agents.split(START).length, 2);
  });

  test("replaces an outdated section in place, keeping text on both sides", () => {
    const project = tempProject();
    writeFileSync(join(project, "AGENTS.md"), `Before.\n\n${START}\nold rules\n${END}\n\nAfter.\n`);

    runScript(SYNC, [project]);

    const agents = read(project, "AGENTS.md");
    assert.match(agents, /^Before\.\n\n<!-- dovindustries-standards:start -->/);
    assert.match(agents, /<!-- dovindustries-standards:end -->\n\nAfter\.\n$/);
    assert.doesNotMatch(agents, /old rules/);
  });

  test("refuses broken markers and changes nothing", () => {
    for (const text of [`${START}\nno end`, `${END}\n${START}`, `${START}${END}${START}${END}`]) {
      const project = tempProject();
      writeFileSync(join(project, "AGENTS.md"), text);

      const result = runScript(SYNC, [project]);

      assert.equal(result.status, 1);
      assert.match(result.stderr, /broken dovindustries-standards markers/);
      assert.equal(read(project, "AGENTS.md"), text);
      assert.ok(!existsSync(join(project, ".dovindustries")));
    }
  });

  test("adds the @AGENTS.md line to CLAUDE.md once, keeping what is there", () => {
    assert.equal(read(synced(), "CLAUDE.md"), "@AGENTS.md\n");

    const project = tempProject();
    writeFileSync(join(project, "CLAUDE.md"), "# Claude notes\n");
    runScript(SYNC, [project]);
    runScript(SYNC, [project]);
    assert.equal(read(project, "CLAUDE.md"), "@AGENTS.md\n\n# Claude notes\n");
  });
});

describe("sync --check", () => {
  const check = (project) => runScript(SYNC, ["--check", project]);

  test("fails on a project that was never synced and says how to update", () => {
    const result = check(tempProject());

    assert.equal(result.status, 1);
    assert.match(result.stderr, /out of date: rules in AGENTS\.md/);
    assert.match(result.stderr, /missing: the "@AGENTS\.md" line in CLAUDE\.md/);
    assert.match(result.stderr, /out of date: \.dovindustries\/checklists\//);
    assert.match(result.stderr, /out of date: the hooks in \.claude\/settings\.json/);
    assert.match(
      result.stderr,
      /installed v\d+\.\d+\.\d+, run: npx --no dovindustries-standards$/m,
    );
  });

  test("passes right after a sync", () => {
    assert.equal(check(synced()).status, 0);
  });

  test("names a copied file that was edited locally", () => {
    const project = synced();
    writeFileSync(join(project, CHECKLIST), "edited");

    assert.match(
      check(project).stderr,
      /out of date: \.dovindustries\/checklists\/dovindustries-testing/,
    );
  });

  test("treats a Windows (CRLF) checkout as up to date", () => {
    const project = synced();
    for (const file of [CHECKLIST, "AGENTS.md", "CLAUDE.md"]) {
      const path = join(project, file);
      writeFileSync(path, readFileSync(path, "utf8").replaceAll("\n", "\r\n"));
    }

    assert.equal(check(project).status, 0);
  });

  test("reports managed files that left the standards", () => {
    const project = synced();
    writeFileSync(join(project, ".dovindustries/checklists/retired.md"), "old");

    const result = check(project);

    assert.equal(result.status, 1);
    assert.match(
      result.stderr,
      /no longer part of the standards: \.dovindustries\/checklists\/retired\.md/,
    );
  });

  test("changes nothing", () => {
    const project = tempProject();
    check(project);

    for (const path of [".claude", ".dovindustries", "AGENTS.md", "CLAUDE.md"]) {
      assert.ok(!existsSync(join(project, path)), path);
    }
  });
});

describe("sync refuses unsafe runs", () => {
  test("refuses a .dovindustries that links outside the project, and touches nothing there", () => {
    const outside = tempDir();
    mkdirSync(join(outside, "hooks"));
    writeFileSync(join(outside, "hooks", "someone-elses.mjs"), "keep me\n");
    writeFileSync(join(outside, "notes.txt"), "keep me too\n");
    const project = tempProject();
    // A junction on Windows, which needs no special rights; a link elsewhere.
    symlinkSync(outside, join(project, ".dovindustries"), "junction");

    for (const command of [[project], ["setup", project, "--no-install"]]) {
      const result = runScript(SYNC, command);

      assert.equal(result.status, 1, command.join(" "));
      assert.match(result.stderr, /\.dovindustries is a link to somewhere else/);
    }
    assert.deepEqual(readdirSync(outside).sort(), ["hooks", "notes.txt"]);
    assert.deepEqual(readdirSync(join(outside, "hooks")), ["someone-elses.mjs"]);
  });

  test("reports unusable settings before copying anything", () => {
    for (const settings of [
      "{ not json",
      "null",
      '{"hooks":{"PostToolUse":{}}}',
      '{"hooks":{"PostToolUse":[{"hooks":{}}]}}',
    ]) {
      const project = tempProject();
      writeSettings(project, settings);

      const result = runScript(SYNC, [project]);

      assert.equal(result.status, 1, settings);
      assert.match(
        result.stderr,
        /^dovindustries-standards: cannot (read|update) .*settings\.json/,
      );
      assert.ok(!existsSync(join(project, CHECKLIST)), settings);
      assert.ok(!existsSync(join(project, "AGENTS.md")), settings);
    }
  });

  test("rejects unknown options without writing", () => {
    const project = tempProject();

    const result = runScript(SYNC, ["--chek"], { cwd: project });

    assert.equal(result.status, 1);
    assert.match(result.stderr, /unknown option --chek/);
    assert.ok(!existsSync(join(project, ".claude")));
  });

  test("--help prints usage without writing", () => {
    const project = tempProject();

    const result = runScript(SYNC, ["--help"], { cwd: project });

    assert.equal(result.status, 0);
    assert.match(result.stdout, /^Usage: dovindustries-standards/);
    assert.ok(!existsSync(join(project, ".claude")));
  });

  test("refuses a folder that is not a project root, or the home folder", () => {
    assert.match(runScript(SYNC, [tempDir()]).stderr, /is not a project root/);

    const home = tempProject();
    // Node reads the home folder from HOME, or USERPROFILE on Windows.
    const env = { HOME: home, USERPROFILE: home };
    assert.match(runScript(SYNC, [home], { env }).stderr, /home folder/);
  });

  test("names a mistyped command as one, rather than as a missing folder", () => {
    const result = runScript(SYNC, ["updat"], { cwd: tempProject() });

    assert.equal(result.status, 1);
    assert.match(result.stderr, /unknown command "updat"\. The commands are setup, update/);
  });

  test("refuses a missing folder, two folders, or a .claude file", () => {
    assert.match(runScript(SYNC, [join(tempDir(), "missing")]).stderr, /project folder not found/);
    assert.match(
      runScript(SYNC, [tempProject(), tempProject()]).stderr,
      /expected one project folder/,
    );

    const project = tempProject();
    writeFileSync(join(project, ".claude"), "");
    assert.match(runScript(SYNC, [project]).stderr, /exists but is not a folder/);
  });
});
