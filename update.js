// Built-in Node modules (CommonJS require)
const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const readline = require('node:readline/promises');
const { stdin: input, stdout: output } = require('node:process');
const AdmZip = require('adm-zip');

const OWNER = 'LPB_84';
const REPO = 'ptz-alv';
const BRANCH = 'update';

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

// Loads config.json as an object, or returns {} if it doesn't exist yet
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

    // Read current commit SHA from config.json (preserving auth fields)
    const config = await readConfig();
    const currentSha = typeof config.commitSha === 'string' ? config.commitSha.trim() : '';

    // Check latest commit on the branch via GitHub API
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
    const extractDir = path.join(tmpDir, 'extracted');

    try {
        // Download the latest branch ZIP into memory and extract it with adm-zip
        const zipRes = await fetch(
            `https://codeload.github.com/${OWNER}/${REPO}/zip/refs/heads/${BRANCH}`
        );
        if (!zipRes.ok) {
            throw new Error(`Download failed (HTTP ${zipRes.status})`);
        }

        const zipBuffer = Buffer.from(await zipRes.arrayBuffer());
        const zip = new AdmZip(zipBuffer);
        zip.extractAllTo(extractDir, true);;

        const [rootFolder] = await fs.readdir(extractDir);
        const sourceDir = path.join(extractDir, rootFolder);

        // 1. Copy updated files while skipping protected paths and extensions
        await fs.cp(sourceDir, APP_DIR, {
            recursive: true,
            force: true,
            filter: (src) => shouldCopy(src, sourceDir),
        });

        // 2. Prompt for the optional file before the temp directory is deleted
        await promptOptionalFileUpdate(sourceDir);

        // 3. Save the new commit SHA to config.json without clobbering existing keys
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