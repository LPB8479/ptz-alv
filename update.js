import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import extract from 'extract-zip';

const OWNER = 'LPB_84';
const REPO = 'ptz-alv';
const BRANCH = 'main';

// App root folder and local config path
const APP_DIR = process.cwd();
const CONFIG_FILE = path.join(APP_DIR, 'config.json');

// File the user gets to choose whether to overwrite during an update
const OPTIONAL_FILE = 'public/cameras.json';

// Relative paths (using forward slashes) to ignore during copy.
// Works for top-level files/folders AND nested files/folders.
const SKIP_PATHS = new Set([
    'node_modules',
    'config.json',
    'public/hotkeys.json',
    'public/custom-hotkeys.json',
    'public/custom-presets.json',
    OPTIONAL_FILE,
]);

function shouldCopy(src, sourceDir) {
    const rel = path.relative(sourceDir, src);
    if (!rel) return true;

    const relPosix = rel.split(path.sep).join('/');
    const ext = path.extname(relPosix).toLowerCase();

    for (const entry of SKIP_PATHS) {
        // Extension match (e.g., '.db' matches 'data/users.db' or 'cache.db')
        if (entry.startsWith('.') && !entry.includes('/', 1) && ext === entry.toLowerCase()) {
            return false;
        }

        // Exact file/folder match or nested inside a skipped folder
        if (relPosix === entry || relPosix.startsWith(`${entry}/`)) {
            return false;
        }
    }

    return true;
}

async function readConfig() {
    try {
        const raw = await fs.readFile(CONFIG_FILE, 'utf8');
        const parsed = JSON.parse(raw);
        return parsed && typeof parsed === 'object' ? parsed : {};
    } catch (err) {
        if (err && typeof err === 'object' && err.code === 'ENOENT') {
            return {};
        }
        throw err;
    }
}

async function fileExists(filePath) {
    try {
        await fs.access(filePath);
        return true;
    } catch {
        return false;
    }
}

// Asks the user if they want to overwrite OPTIONAL_FILE when the downloaded version differs
async function promptOptionalFileUpdate(sourceDir) {
    const relSegments = OPTIONAL_FILE.split('/');
    const incomingFile = path.join(sourceDir, ...relSegments);
    const localFile = path.join(APP_DIR, ...relSegments);

    // Only prompt if the file actually exists in the new GitHub version
    if (!(await fileExists(incomingFile))) {
        return;
    }

    // If the user doesn't have the file locally yet, copy it in without asking
    if (!(await fileExists(localFile))) {
        await fs.mkdir(path.dirname(localFile), { recursive: true });
        await fs.copyFile(incomingFile, localFile);
        console.log(`Added new file: ${OPTIONAL_FILE}`);
        return;
    }

    // Compare contents so we don't bother the user if the file hasn't changed
    const [incomingBuf, localBuf] = await Promise.all([
        fs.readFile(incomingFile),
        fs.readFile(localFile),
    ]);
    if (incomingBuf.equals(localBuf)) {
        return;
    }

    const rl = readline.createInterface({ input, output });
    try {
        const answer = await rl.question(
            `\n"${OPTIONAL_FILE}" has changes in this update. Overwrite your local copy? Doing so will add new presets but reset your custom cam order.(Y/N): `
        );
        const normalized = answer.trim().toLowerCase();

        if (normalized === 'y' || normalized === 'yes') {
            await fs.copyFile(incomingFile, localFile);
            console.log(`Updated ${OPTIONAL_FILE}.`);
        } else {
            console.log(`Kept your local ${OPTIONAL_FILE}.`);
        }
    } finally {
        // Always close readline so the Node process can exit cleanly
        rl.close();
    }
}

async function run() {
    console.log('Checking GitHub for updates...');

    const config = await readConfig();
    const currentSha = typeof config.commitSha === 'string' ? config.commitSha.trim() : '';

    const metaRes = await fetch(
        `https://api.github.com/repos/${OWNER}/${REPO}/commits/${BRANCH}`,
        { headers: { 'User-Agent': `${REPO}-updater` } }
    );
    if (!metaRes.ok) {
        throw new Error(`GitHub check failed (HTTP ${metaRes.status})`);
    }

    const { sha: latestSha } = await metaRes.json();
    if (currentSha === latestSha) {
        console.log(`Already up to date (${latestSha.slice(0, 7)}).`);
        return;
    }

    console.log(`New version found (${latestSha.slice(0, 7)}). Downloading...`);

    const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), `${REPO}-`));
    const zipPath = path.join(tmpDir, 'update.zip');
    const extractDir = path.join(tmpDir, 'extracted');

    try {
        const zipRes = await fetch(
            `https://codeload.github.com/${OWNER}/${REPO}/zip/refs/heads/${BRANCH}`
        );
        if (!zipRes.ok) {
            throw new Error(`Download failed (HTTP ${zipRes.status})`);
        }

        await fs.writeFile(zipPath, Buffer.from(await zipRes.arrayBuffer()));
        await extract(zipPath, { dir: extractDir });

        const [rootFolder] = await fs.readdir(extractDir);
        const sourceDir = path.join(extractDir, rootFolder);

        // 1. Copy all non-skipped files first
        await fs.cp(sourceDir, APP_DIR, {
            recursive: true,
            force: true,
            filter: (src) => shouldCopy(src, sourceDir),
        });

        // 2. Prompt for the optional file before the temp directory is deleted
        await promptOptionalFileUpdate(sourceDir);

        // 3. Save the new commit SHA to config.json
        const latestConfig = await readConfig();
        latestConfig.commitSha = latestSha;
        await fs.writeFile(CONFIG_FILE, `${JSON.stringify(latestConfig, null, 2)}\n`, 'utf8');

        console.log(`Updated to ${latestSha.slice(0, 7)}.`);
    } finally {
        await fs.rm(tmpDir, { recursive: true, force: true }).catch(() => { });
    }
}

run().catch((err) => {
    console.error('Update failed:', err instanceof Error ? err.message : err);
    process.exitCode = 1;
});