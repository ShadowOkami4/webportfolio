// Puts the pushed state of main on the live site and checks that it arrived.
//
//   npm run deploy
//
// Needs once: the SSH key remembered by Windows (ssh-add) and /var/www/webportfolio owned by
// the server user. Uses no sudo. If nginx.conf changed, it stops before touching anything:
// then run setup-nginx.sh on the server instead (see README.md).
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const SERVER = "okami@87.106.48.87";
const DOMAIN = "shadowokami.com";
// Git brings its own ssh, which cannot see the key Windows remembers. Always use the Windows one.
const SSH = process.platform === "win32" ? `${process.env.SystemRoot}\\System32\\OpenSSH\\ssh.exe` : "ssh";
const ROOT = fileURLToPath(new URL("..", import.meta.url));

const git = (...args) => execFileSync("git", ["-c", "safe.directory=*", ...args], { cwd: ROOT, encoding: "utf8" }).trim();
const stop = (message) => { console.error(message); process.exit(1); };

// 1. Only deploy what is committed and pushed, so the live site always matches GitHub.
if (git("status", "--porcelain", "--untracked-files=no")) stop("There are uncommitted changes. Commit and push them first.");
git("fetch", "--quiet", "origin", "main");
const commit = git("rev-parse", "HEAD");
if (commit !== git("rev-parse", "origin/main")) stop("This folder and main on GitHub differ. Push or pull first.");

// 2. On the server: fetch the commit, then copy the files. The pages come last, so they never
//    point to pictures or styles that are not there yet.
const remote = `set -eu
cd ~/webportfolio
git pull --ff-only --quiet
[ "$(git rev-parse HEAD)" = "${commit}" ] || { echo "The server has a different commit."; exit 1; }
sed "s/__DOMAIN__/${DOMAIN}/g" nginx.conf | cmp -s - /etc/nginx/sites-available/webportfolio || { echo "nginx.conf changed: run setup-nginx.sh on the server."; exit 1; }
web=/var/www/webportfolio
cp -R assets/. "$web/assets/"
cp -R pages/. "$web/pages/"
cp 403.html 404.html 500.html 503.html index.html "$web/"
chmod -R u=rwX,go=rX "$web"
echo "Copied $(git log -1 --oneline)"`;
try {
    execFileSync(SSH, ["-o", "BatchMode=yes", "-o", "ConnectTimeout=10", SERVER, "bash -s"], { input: remote.replaceAll("\r\n", "\n"), stdio: ["pipe", "inherit", "inherit"] });
} catch {
    stop("The deploy did not finish. The message above says why.");
}

// 3. Compare the live homepage and every asset it names with the files here.
const plain = (text) => text.replaceAll("\r\n", "\n");
const live = async (path) => {
    const answer = await fetch(`https://${DOMAIN}/${path}`, { headers: { "Cache-Control": "no-cache" } });
    if (!answer.ok) stop(`https://${DOMAIN}/${path} answers with ${answer.status}.`);
    return Buffer.from(await answer.arrayBuffer());
};
const home = plain(readFileSync(`${ROOT}index.html`, "utf8"));
if (plain((await live("")).toString("utf8")) !== home) stop("The live homepage is not the new one.");
const assets = [...new Set([...home.matchAll(/(?:src|href)="\/?(assets\/[^"]+)"/g)].map((match) => match[1]))];
await Promise.all(assets.map(async (path) => {
    const here = readFileSync(ROOT + path.split("?")[0]);
    const there = await live(path);
    const same = /\.(css|js|svg)$/.test(path.split("?")[0]) ? plain(here.toString("utf8")) === plain(there.toString("utf8")) : here.equals(there);
    if (!same) stop(`${path} is not the new one on the live site.`);
}));
console.log(`Live: https://${DOMAIN} is at ${commit.slice(0, 7)}; homepage and ${assets.length} files match.`);
