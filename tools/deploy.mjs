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

// 2. On the server: fetch the commit, then put the changed files in place.
//    nginx remembers opened files and their size for 60 seconds (open_file_cache_valid in the
//    server's conf.d/00-performance.conf). Overwriting a file made it send the new text with the
//    old length, so pages broke off. Therefore:
//    - Each file is written next to its place and then swapped in with one rename. Until nginx
//      looks again, it keeps sending the complete old file.
//    - The pages come last, after those 60 seconds. Otherwise a new page could load an old style
//      under its new ?v= address, and browsers would keep that for a year.
const NGINX_REMEMBERS = 60;
const remote = `set -eu
cd ~/webportfolio
git pull --ff-only --quiet
[ "$(git rev-parse HEAD)" = "${commit}" ] || { echo "The server has a different commit."; exit 1; }
sed "s/__DOMAIN__/${DOMAIN}/g" nginx.conf | cmp -s - /etc/nginx/sites-available/webportfolio || { echo "nginx.conf changed: run setup-nginx.sh on the server."; exit 1; }
web=/var/www/webportfolio
tmp=""
trap '[ -z "$tmp" ] || rm -f "$tmp"' EXIT
changed=0
# put FILE...: swaps in the files that differ from the live ones and counts them in "changed"
put() {
  for file in "$@"; do
    cmp -s "$file" "$web/$file" && continue
    mkdir -p "$web/$(dirname "$file")"
    tmp="$web/$(dirname "$file")/.deploy-$$"
    cp "$file" "$tmp"
    chmod 644 "$tmp"
    mv -f "$tmp" "$web/$file"
    tmp=""
    changed=$((changed + 1))
  done
}
mapfile -d '' assets < <(find assets -type f -print0)
mapfile -d '' pages < <(find pages -type f -print0)
put "\${assets[@]}"
if [ "$changed" -gt 0 ]; then
  echo "$changed styles, scripts and pictures are in place. The pages follow in ${NGINX_REMEMBERS} seconds."
  sleep ${NGINX_REMEMBERS + 1}
fi
changed=0
put "\${pages[@]}" 403.html 404.html 500.html 503.html index.html
echo "$changed pages changed."
chmod -R u=rwX,go=rX "$web"
echo "Copied $(git log -1 --oneline)"`;
try {
    execFileSync(SSH, ["-o", "BatchMode=yes", "-o", "ConnectTimeout=10", SERVER, "bash -s"], { input: remote.replaceAll("\r\n", "\n"), stdio: ["pipe", "inherit", "inherit"] });
} catch {
    stop("The deploy did not finish. The message above says why.");
}

// 3. Compare the live homepage and every asset it names with the files here. nginx may still send
//    the old homepage for a minute, and a connection can drop, so try again for a while.
const plain = (text) => text.replaceAll("\r\n", "\n");
const live = async (path) => {
    const answer = await fetch(`https://${DOMAIN}/${path}`, { headers: { "Cache-Control": "no-cache" } });
    if (!answer.ok) throw new Error(`https://${DOMAIN}/${path} answers with ${answer.status}.`);
    return Buffer.from(await answer.arrayBuffer());
};
const home = plain(readFileSync(`${ROOT}index.html`, "utf8"));
const assets = [...new Set([...home.matchAll(/(?:src|href)="\/?(assets\/[^"]+)"/g)].map((match) => match[1]))];
const compare = async () => {
    if (plain((await live("")).toString("utf8")) !== home) throw new Error("The live homepage is not the new one.");
    await Promise.all(assets.map(async (path) => {
        const here = readFileSync(ROOT + path.split("?")[0]);
        const there = await live(path);
        const same = /\.(css|js|svg)$/.test(path.split("?")[0]) ? plain(here.toString("utf8")) === plain(there.toString("utf8")) : here.equals(there);
        if (!same) throw new Error(`${path} is not the new one on the live site.`);
    }));
};
const giveUp = Date.now() + (NGINX_REMEMBERS + 30) * 1000;
for (;;) {
    try {
        await compare();
        break;
    } catch (error) {
        if (Date.now() > giveUp) stop(`${error.message} The files are copied, but the check did not pass.`);
        console.log("Waiting for the server to show the new files ...");
        await new Promise((resolve) => setTimeout(resolve, 10000));
    }
}
console.log(`Live: https://${DOMAIN} is at ${commit.slice(0, 7)}; homepage and ${assets.length} files match.`);
