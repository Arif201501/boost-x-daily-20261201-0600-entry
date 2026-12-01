// Offline validator for the boost-x-daily-20261201-0600 entry.
//
// The entry itself is a set of posts on X: up to four quotes (or direct
// replies) from one public account, each answering a different post by
// @makefunai at or above the floor post 2127044154693984262. This program
// posts nothing and never touches the network. It only reads the two
// hand-in lists in this repository and reports whether they are shaped
// the way make.fun expects, so a malformed list is caught before it is
// handed in.
//
//   POSTS.json  — {"posts": ["https://x.com/<handle>/status/<id>", ...]}
//   QUOTES.json — {"quotes": [{"post": "<our post url>",
//                              "answers": "<@makefunai pool post url>"}, ...]}
//
// The score is not computed here: make.fun reads every listed post through
// FxTwitter and adds likes + 2 * reposts + 2 * quotes. What this program
// proves offline:
//
//   * both files parse and have the shapes above
//   * the list holds 1 to 4 posts (an empty list is the placeholder state:
//     reported as a problem, but the run still exits 0)
//   * every address is an https status URL on x.com / twitter.com, with a
//     numeric id and no query string or fragment
//   * every post in POSTS.json is by the same handle, and none is by
//     @makefunai
//   * no status id is listed twice
//   * every QUOTES.json row names a post from POSTS.json and an @makefunai
//     pool post whose id is at or above the floor post
//   * no pool post is answered twice
//
// Anything only make.fun can verify live (the post is still public, it was
// posted inside the window, its own text carries make.fun or @makefunai
// plus the play code) is listed in the report as live-only, never claimed
// here.
//
// Run:  mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
// The grader runs: node main.ts with /output as the output directory.

import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const BOUNTY = "boost-x-daily-20261201-0600";
const FLOOR_POST_ID = "2127044154693984262";
const PLAY_CODE = "makefun-skylark-flapjack-kitten";
const MAX_POSTS = 4;

const repoDir = dirname(fileURLToPath(import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? "/output";

const X_HOSTS = new Set([
  "x.com",
  "www.x.com",
  "mobile.x.com",
  "twitter.com",
  "www.twitter.com",
  "mobile.twitter.com",
]);

type StatusLink = {
  url: string;
  handle: string | null;
  id: string | null;
  problems: string[];
};

type QuoteRow = {
  post: StatusLink;
  answers: StatusLink;
  problems: string[];
};

type Report = {
  bounty: string;
  floorPostId: string;
  playCode: string;
  postCount: number;
  quoteCount: number;
  handles: string[];
  valid: boolean;
  problems: string[];
  posts: StatusLink[];
  quotes: QuoteRow[];
  checkedOffline: string[];
  checkedLiveByMakefun: string[];
};

const CHECKED_OFFLINE: string[] = [
  'POSTS.json parses as {"posts": [...]} with 1 to 4 entries',
  'QUOTES.json parses as {"quotes": [{"post", "answers"}]}',
  "each address is an https x.com / twitter.com status URL with a numeric id",
  "each address has no query string or fragment",
  "all posts are by the same X handle",
  "no post is by @makefunai",
  "no status id appears twice",
  "each quote row names a post from POSTS.json",
  "no post is quoted more than once",
  "every post has exactly one quote row",
  "each quote answers an @makefunai post at or above the floor post",
  "no pool post is answered twice",
];

const CHECKED_LIVE: string[] = [
  "each post is public (not deleted, account not protected)",
  "each post was posted inside the bounty window (opening to deadline)",
  "each post's own text carries make.fun (link or written out) or @makefunai",
  `each post's own text carries the play code ${PLAY_CODE}`,
  `each post quotes, or replies directly to, a different @makefunai pool post (id >= ${FLOOR_POST_ID})`,
  "score: sum over posts of likes + 2 * reposts + 2 * quotes, read by make.fun via FxTwitter",
];

function normaliseId(id: string): string {
  return id.replace(/^0+/, "") || "0";
}

// X status ids run to 19 digits, past the safe-integer limit, so compare
// them as digit strings: longer wins, then lexicographic.
function compareIds(a: string, b: string): number {
  const na = normaliseId(a);
  const nb = normaliseId(b);
  if (na.length !== nb.length) return na.length < nb.length ? -1 : 1;
  if (na === nb) return 0;
  return na < nb ? -1 : 1;
}

function parseStatusLink(raw: unknown, what: string): StatusLink {
  const link: StatusLink = {
    url: typeof raw === "string" ? raw : "",
    handle: null,
    id: null,
    problems: [],
  };
  if (typeof raw !== "string" || raw === "") {
    link.problems.push(`${what} is not a non-empty string`);
    return link;
  }
  let parsed: URL;
  try {
    parsed = new URL(raw);
  } catch {
    link.problems.push(`${what} is not a parseable URL`);
    return link;
  }
  if (parsed.protocol !== "https:") link.problems.push(`${what} scheme is not https`);
  if (!X_HOSTS.has(parsed.hostname.toLowerCase())) {
    link.problems.push(`${what} host is not x.com or twitter.com`);
  }
  if (parsed.search !== "" || parsed.hash !== "") {
    link.problems.push(`${what} carries a query string or fragment`);
  }
  const parts = parsed.pathname.split("/").filter((piece) => piece !== "");
  if (parts.length !== 3 || parts[1] !== "status") {
    link.problems.push(`${what} path is not /<handle>/status/<id>`);
    return link;
  }
  const [handle, , id] = parts;
  if (/^[A-Za-z0-9_]{1,15}$/.test(handle)) {
    link.handle = handle;
  } else {
    link.problems.push(`${what} handle is not a valid X handle`);
  }
  if (/^[0-9]+$/.test(id)) {
    link.id = id;
  } else {
    link.problems.push(`${what} status id is not numeric`);
  }
  return link;
}

function readJsonArray(filename: string, key: string): { items: unknown[] | null; problems: string[] } {
  const path = join(repoDir, filename);
  if (!existsSync(path)) {
    return { items: null, problems: [`${filename} not found beside main.ts`] };
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(readFileSync(path, "utf8"));
  } catch {
    return { items: null, problems: [`${filename} does not parse as JSON`] };
  }
  if (typeof parsed !== "object" || parsed === null) {
    return { items: null, problems: [`${filename} is not a JSON object`] };
  }
  const list = (parsed as Record<string, unknown>)[key];
  if (!Array.isArray(list)) {
    return { items: null, problems: [`${filename} is not {"${key}": [...]}`] };
  }
  return { items: list, problems: [] };
}

function buildReport(): Report {
  const problems: string[] = [];
  const posts: StatusLink[] = [];
  const quotes: QuoteRow[] = [];

  const postsFile = readJsonArray("POSTS.json", "posts");
  problems.push(...postsFile.problems);
  if (postsFile.items !== null) {
    if (postsFile.items.length === 0) problems.push("POSTS.json names no posts");
    if (postsFile.items.length > MAX_POSTS) {
      problems.push(`POSTS.json names ${postsFile.items.length} posts, at most ${MAX_POSTS} allowed`);
    }
    for (const raw of postsFile.items) posts.push(parseStatusLink(raw, "post"));
  }

  const quotesFile = readJsonArray("QUOTES.json", "quotes");
  problems.push(...quotesFile.problems);
  if (quotesFile.items !== null) {
    for (const raw of quotesFile.items) {
      const row: QuoteRow = {
        post: parseStatusLink((raw as Record<string, unknown>)?.post, "quote post"),
        answers: parseStatusLink((raw as Record<string, unknown>)?.answers, "quote answers"),
        problems: [],
      };
      if (typeof raw !== "object" || raw === null) {
        row.problems.push("quote row is not an object with post and answers");
      }
      quotes.push(row);
    }
  }

  const handles = [...new Set(
    posts
      .map((post) => (post.handle === null ? null : post.handle.toLowerCase()))
      .filter((handle): handle is string => handle !== null),
  )].sort();
  if (handles.length > 1) {
    problems.push(`posts are by ${handles.length} different handles: ${handles.join(", ")}`);
  }

  const postIdCounts = new Map<string, number>();
  for (const post of posts) {
    if (post.id !== null) {
      const id = normaliseId(post.id);
      postIdCounts.set(id, (postIdCounts.get(id) ?? 0) + 1);
    }
  }
  for (const post of posts) {
    if (post.handle !== null && post.handle.toLowerCase() === "makefunai") {
      post.problems.push("post is @makefunai's own, not an entrant post");
    }
    if (post.id !== null && (postIdCounts.get(normaliseId(post.id)) ?? 0) > 1) {
      post.problems.push(`status id ${post.id} appears twice`);
    }
  }

  const postIds = new Set(
    posts
      .map((post) => (post.id === null ? null : normaliseId(post.id)))
      .filter((id): id is string => id !== null),
  );
  const poolIdCounts = new Map<string, number>();
  for (const row of quotes) {
    if (row.answers.id !== null) {
      const id = normaliseId(row.answers.id);
      poolIdCounts.set(id, (poolIdCounts.get(id) ?? 0) + 1);
    }
  }
  const quotePostCounts = new Map<string, number>();
  for (const row of quotes) {
    if (row.post.id !== null) {
      const id = normaliseId(row.post.id);
      quotePostCounts.set(id, (quotePostCounts.get(id) ?? 0) + 1);
    }
  }
  for (const row of quotes) {
    if (row.post.id !== null && !postIds.has(normaliseId(row.post.id))) {
      row.problems.push("quote post is not one of the posts in POSTS.json");
    }
    if (row.post.id !== null && (quotePostCounts.get(normaliseId(row.post.id)) ?? 0) > 1) {
      row.problems.push(`post ${row.post.id} is quoted more than once`);
    }
    if (row.answers.handle !== null && row.answers.handle.toLowerCase() !== "makefunai") {
      row.problems.push("quote answers a post that is not by @makefunai");
    }
    if (row.answers.id !== null) {
      if (compareIds(row.answers.id, FLOOR_POST_ID) < 0) {
        row.problems.push(`quote answers pool post ${row.answers.id}, below the floor post ${FLOOR_POST_ID}`);
      }
      if ((poolIdCounts.get(normaliseId(row.answers.id)) ?? 0) > 1) {
        row.problems.push(`pool post ${row.answers.id} is answered more than once`);
      }
    }
  }

  const quotePostIds = new Set(
    quotes
      .map((row) => (row.post.id === null ? null : normaliseId(row.post.id)))
      .filter((id): id is string => id !== null),
  );
  for (const post of posts) {
    if (post.id !== null && !quotePostIds.has(normaliseId(post.id))) {
      problems.push(`post ${post.id} has no quote row in QUOTES.json`);
    }
  }

  if (
    postsFile.items !== null &&
    quotesFile.items !== null &&
    postsFile.items.length !== quotesFile.items.length
  ) {
    problems.push(
      `POSTS.json names ${postsFile.items.length} posts but QUOTES.json names ${quotesFile.items.length} quotes; each post needs exactly one quote row`,
    );
  }

  for (const post of posts) problems.push(...post.problems);
  for (const row of quotes) problems.push(...row.problems, ...row.post.problems, ...row.answers.problems);

  const valid =
    problems.length === 0 &&
    posts.length >= 1 &&
    posts.length <= MAX_POSTS &&
    quotes.length === posts.length;

  return {
    bounty: BOUNTY,
    floorPostId: FLOOR_POST_ID,
    playCode: PLAY_CODE,
    postCount: posts.length,
    quoteCount: quotes.length,
    handles,
    valid,
    problems,
    posts,
    quotes,
    checkedOffline: CHECKED_OFFLINE,
    checkedLiveByMakefun: CHECKED_LIVE,
  };
}

const report = buildReport();

const textLines: string[] = [
  `bounty: ${report.bounty}`,
  `floor post: ${report.floorPostId}`,
  `play code: ${report.playCode}`,
  `posts: ${report.postCount}`,
  `quotes: ${report.quoteCount}`,
  `handles: ${report.handles.length === 0 ? "(none)" : report.handles.join(", ")}`,
  `valid (offline checks): ${report.valid ? "yes" : "no"}`,
  ...report.problems.map((problem) => `problem: ${problem}`),
  ...report.posts.map(
    (post, index) =>
      `post ${index + 1}: ${post.url} handle=${post.handle ?? "(none)"} id=${post.id ?? "(none)"} valid=${post.problems.length === 0 ? "yes" : "no"}`,
  ),
  ...report.quotes.map(
    (row, index) =>
      `quote ${index + 1}: ${row.post.url} answers ${row.answers.url} valid=${row.problems.length === 0 && row.post.problems.length === 0 && row.answers.problems.length === 0 ? "yes" : "no"}`,
  ),
  "checked offline:",
  ...report.checkedOffline.map((item) => `  - ${item}`),
  "checked live by make.fun:",
  ...report.checkedLiveByMakefun.map((item) => `  - ${item}`),
];

try {
  mkdirSync(outputDir, { recursive: true });
  writeFileSync(join(outputDir, "report.json"), `${JSON.stringify(report, null, 2)}\n`, "utf8");
  writeFileSync(join(outputDir, "report.txt"), `${textLines.join("\n")}\n`, "utf8");
} catch (err) {
  console.error(
    `main.ts: cannot write report to ${outputDir}: ${err instanceof Error ? err.message : String(err)}`,
  );
  process.exitCode = 1;
}

for (const line of textLines) console.log(line);
console.log(`report written: ${join(outputDir, "report.json")}`);
console.log(`report written: ${join(outputDir, "report.txt")}`);
