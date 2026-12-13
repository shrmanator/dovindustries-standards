import assert from "node:assert/strict";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { describe, test } from "node:test";
import { runScript, tempDir, tempProject } from "./helpers.mjs";

const SYNC = "scripts/sync.mjs";
const RULES = ".claude/rules/dovindustries-coding-rules.md";
const HOOK_COMMAND = 'node "$CLAUDE_PROJECT_DIR/.claude/hooks/dovindustries-lint-on-write.mjs"';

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
  test("copies the rules, skill and hook, and registers the hook from the project root", () => {
    const project = synced();

    for (const file of [
      RULES,
      ".claude/skills/dovindustries-coding-standards/SKILL.md",
      ".claude/hooks/dovindustries-lint-on-write.mjs",
    ]) {
      assert.ok(existsSync(join(project, file)), file);
    }
    assert.deepEqual(commands(project), [HOOK_COMMAND]);
  });

  test("adds the shared Ruff config only to Python projects", () => {
    const python = tempProject("pyproject.toml");
    runScript(SYNC, [python]);

    assert.ok(existsSync(join(python, ".claude/dovindustries-ruff.toml")));
    assert.ok(!existsSync(join(synced(), ".claude/dovindustries-ruff.toml")));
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
    writeFileSync(join(project, ".claude/rules/dovindustries-retired.md"), "old");
    writeFileSync(join(project, ".claude/rules/project-notes.md"), "ours");

    runScript(SYNC, [project]);

    assert.ok(!existsSync(join(project, ".claude/rules/dovindustries-retired.md")));
    assert.ok(existsSync(join(project, ".claude/rules/project-notes.md")));
  });
});

describe("sync --check", () => {
  const check = (project) => runScript(SYNC, ["--check", project]);

  test("fails on a project that was never synced and says how to update", () => {
    const result = check(tempProject());

    assert.equal(result.status, 1);
    assert.match(result.stderr, /out of date: \.claude\/rules\/dovindustries-coding-rules\.md/);
    assert.match(result.stderr, /out of date: lint-on-write hook/);
    assert.match(
      result.stderr,
      /run: npx github:shrmanator\/dovindustries-standards#v\d+\.\d+\.\d+/,
    );
  });

  test("passes right after a sync", () => {
    assert.equal(check(synced()).status, 0);
  });

  test("names a copied file that was edited locally", () => {
    const project = synced();
    writeFileSync(join(project, RULES), "edited");

    assert.match(
      check(project).stderr,
      /out of date: \.claude\/rules\/dovindustries-coding-rules\.md/,
    );
  });

  test("treats a Windows (CRLF) checkout as up to date", () => {
    const project = synced();
    const path = join(project, RULES);
    writeFileSync(path, readFileSync(path, "utf8").replaceAll("\n", "\r\n"));

    assert.equal(check(project).status, 0);
  });

  test("reports managed files that left the standards", () => {
    const project = synced();
    writeFileSync(join(project, ".claude/rules/dovindustries-retired.md"), "old");

    const result = check(project);

    assert.equal(result.status, 1);
    assert.match(
      result.stderr,
      /no longer part of the standards: \.claude\/rules\/dovindustries-retired\.md/,
    );
  });

  test("changes nothing", () => {
    const project = tempProject();
    check(project);

    assert.ok(!existsSync(join(project, ".claude")));
  });
});

describe("sync refuses unsafe runs", () => {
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
      assert.ok(!existsSync(join(project, RULES)), settings);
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
    assert.match(runScript(SYNC, [home], { env: { HOME: home } }).stderr, /home folder/);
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
