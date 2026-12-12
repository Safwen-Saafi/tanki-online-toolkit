'use strict';

const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');
const { refusalBox, successBox } = require('./term.js');

const ROOT = path.join(__dirname, '..');
const MANIFEST_PATH = path.join(ROOT, 'extension', 'manifest.json');
const PACKAGE_PATH = path.join(ROOT, 'package.json');
const LOCK_PATH = path.join(ROOT, 'package-lock.json');

function usageAndExit() {
    console.error('Usage: npm run release -- <patch|minor|major|x.y.z> [--dry-run] [--notes-file <path>]');
    process.exit(1);
}

function parseArgs(argv) {
    const dryRun = argv.includes('--dry-run');
    const notesFlagIndex = argv.indexOf('--notes-file');
    const notesFile = notesFlagIndex === -1 ? null : argv[notesFlagIndex + 1];
    if (notesFlagIndex !== -1 && !notesFile) usageAndExit();

    const notesValueIndex = notesFlagIndex === -1 ? -1 : notesFlagIndex + 1;
    const bump = argv.find((a, i) => a !== '--dry-run' && a !== '--notes-file' && i !== notesValueIndex);
    if (!bump) usageAndExit();
    return { bump, dryRun, notesFile };
}

function computeNextVersion(currentVersion, bump) {
    if (/^\d+\.\d+\.\d+$/.test(bump)) {
        return bump;
    }
    const parts = currentVersion.split('.').map(Number);
    if (parts.length !== 3 || parts.some(Number.isNaN)) {
        throw new Error(`current version "${currentVersion}" is not a valid x.y.z semver`);
    }
    let [major, minor, patch] = parts;
    if (bump === 'patch') {
        patch += 1;
    } else if (bump === 'minor') {
        minor += 1;
        patch = 0;
    } else if (bump === 'major') {
        major += 1;
        minor = 0;
        patch = 0;
    } else {
        usageAndExit();
    }
    return `${major}.${minor}.${patch}`;
}

function currentBranch() {
    return execSync('git rev-parse --abbrev-ref HEAD', { cwd: ROOT }).toString().trim();
}

function isWorkingTreeClean() {
    return execSync('git status --porcelain', { cwd: ROOT }).toString().trim() === '';
}

function lastReleaseTag() {
    try {
        return execSync('git describe --tags --match "v*.*.*" --abbrev=0', { cwd: ROOT, stdio: ['ignore', 'pipe', 'ignore'] })
            .toString()
            .trim();
    } catch (e) {
        return null; // no matching tag yet - this is the first release
    }
}

function hasCommitsSinceTag(tag) {
    const tagCommit = execSync(`git rev-list -n 1 ${tag}`, { cwd: ROOT }).toString().trim();
    const headCommit = execSync('git rev-parse HEAD', { cwd: ROOT }).toString().trim();
    return tagCommit !== headCommit;
}

function runPreflightBuild() {
    execSync('npm run build', { cwd: ROOT, stdio: 'inherit' });
}

// The lockfile keeps the version twice: at its top and on its root package (packages[""]).
function writeJsonVersion(filePath, version) {
    const json = JSON.parse(fs.readFileSync(filePath, 'utf8'));
    json.version = version;
    if (json.packages && json.packages['']) json.packages[''].version = version;
    fs.writeFileSync(filePath, JSON.stringify(json, null, 2) + '\n');
}

// Says what a failed release already did and which commands undo or finish it. Nothing is undone automatically.
function reportHalfDoneRelease(progress, tagName, error) {
    const lines = [`[release] failed: ${error instanceof Error ? error.message : String(error)}`];
    if (!progress.bumped) {
        lines.push('[release] nothing was committed; the version files may be half written, check "git status".');
    } else if (!progress.committed) {
        lines.push('[release] the version files are bumped but not committed. To undo:');
        lines.push('[release]   git restore --staged --worktree extension/manifest.json package.json package-lock.json');
    } else if (!progress.tagged) {
        lines.push('[release] the release commit exists but there is no tag and nothing was pushed. To undo:');
        lines.push('[release]   git reset --hard HEAD~1   (the commit holds only the version bump)');
    } else if (!progress.branchPushed) {
        lines.push(`[release] the commit and the tag ${tagName} exist locally, nothing was pushed. To finish: git push, then git push origin ${tagName}.`);
        lines.push(`[release] To undo: git tag -d ${tagName}, then git reset --hard HEAD~1`);
    } else {
        lines.push(`[release] the branch was pushed but the tag ${tagName} was not. To finish: git push origin ${tagName}`);
    }
    for (const line of lines) console.error(line);
}

function main() {
    const { bump, dryRun, notesFile } = parseArgs(process.argv.slice(2));

    if (notesFile && !fs.existsSync(path.join(ROOT, notesFile)) && !fs.existsSync(notesFile)) {
        refusalBox([`refusing to run: notes file not found: ${notesFile}`]);
        process.exit(1);
    }

    // Guards run cheapest-first: branch, dirty tree, no-changes-since-last-tag,
    // then a full build (the expensive one) last.
    const branch = currentBranch();
    if (branch !== 'main') {
        refusalBox([`refusing to run: on branch "${branch}", not "main"`]);
        process.exit(1);
    }

    if (!isWorkingTreeClean()) {
        refusalBox(['refusing to run: working tree is not clean', 'commit or stash your changes first']);
        process.exit(1);
    }

    const previousTag = lastReleaseTag();
    if (previousTag && !hasCommitsSinceTag(previousTag)) {
        refusalBox([`refusing to run: no changes since ${previousTag}`]);
        process.exit(1);
    }

    console.log('[release] running build pre-flight check...');
    try {
        runPreflightBuild();
    } catch (e) {
        refusalBox(['refusing to run: "npm run build" failed']);
        process.exit(1);
    }

    const manifest = JSON.parse(fs.readFileSync(MANIFEST_PATH, 'utf8'));
    const currentVersion = manifest.version;
    const nextVersion = computeNextVersion(currentVersion, bump);
    const tagName = `v${nextVersion}`;
    const commitMessage = `chore: release ${tagName}`;

    console.log(`[release] current version: ${currentVersion}`);
    console.log(`[release] next version:    ${nextVersion}`);
    console.log('[release] would update:    extension/manifest.json, package.json, package-lock.json');
    console.log(`[release] would commit:    "${commitMessage}"`);
    console.log(`[release] would tag:       ${tagName}`);
    console.log('[release] would push:      main, ' + tagName);

    if (dryRun) {
        console.log('[dry-run] no changes made');
        return;
    }

    const progress = { bumped: false, committed: false, tagged: false, branchPushed: false };
    try {
        writeJsonVersion(MANIFEST_PATH, nextVersion);
        writeJsonVersion(PACKAGE_PATH, nextVersion);
        writeJsonVersion(LOCK_PATH, nextVersion);
        progress.bumped = true;

        execSync('git add extension/manifest.json package.json package-lock.json',{ cwd: ROOT, stdio: 'inherit' });
        if (notesFile) {
            const notesContent = fs.readFileSync(
                fs.existsSync(path.join(ROOT, notesFile)) ? path.join(ROOT, notesFile) : notesFile,
                'utf8'
            );
            const fullMessage = `${commitMessage}\n\n${notesContent}`;
            execSync('git commit -F -', { cwd: ROOT, stdio: ['pipe', 'inherit', 'inherit'], input: fullMessage });
        } else {
            execSync(`git commit -m "${commitMessage}"`, { cwd: ROOT, stdio: 'inherit' });
        }
        progress.committed = true;
        execSync(`git tag ${tagName}`, { cwd: ROOT, stdio: 'inherit' });
        progress.tagged = true;
        execSync('git push', { cwd: ROOT, stdio: 'inherit' });
        progress.branchPushed = true;
        execSync(`git push origin ${tagName}`, { cwd: ROOT, stdio: 'inherit' });
    } catch (e) {
        reportHalfDoneRelease(progress, tagName, e);
        process.exit(1);
    }

    successBox([
        `pushed ${tagName}`,
        `${currentVersion} -> ${nextVersion}`,
        'GitHub Actions will build and publish the release',
    ]);
}

main();
