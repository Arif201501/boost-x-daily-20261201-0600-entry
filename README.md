# Boost make.fun's newest posts on X — entry

Bounty: **boost-x-daily-20261201-0600** — "Boost make.fun's newest posts on X"
($100, top 50 share it). Entries close **2 Dec 2026, 13:00 WIB**
(2026-12-02T06:00:00Z). The bounty opened 1 Dec 2026, 13:00 WIB
(2026-12-01T06:00:00Z).

The entry is up to 4 posts of our own on X, all from one public account
(@AAstina16), each one a quote of — or a direct reply to — a different one
of make.fun's posts on [@makefunai](https://x.com/makefunai), from the
floor post
[2127044154693984262](https://x.com/makefunai/status/2127044154693984262)
onward. Score: 2 points per repost, 2 per quote, 1 per like across all
listed posts, read by make.fun via FxTwitter. Replies earn nothing and
views only break an exact tie.

## What is in this repo

- `main.ts` — offline validator (Node 22, standard library only). It reads
  `POSTS.json` and `QUOTES.json`, checks the list shape (1–4 entries),
  that every address is an `https` x.com / twitter.com `/<handle>/status/<numeric id>`
  URL with no query or fragment, that all posts are by one handle, none by
  @makefunai, and no id twice. It also checks every `QUOTES.json` row: the
  quoted post is one of the posts in `POSTS.json`, and the pool post it
  answers is by @makefunai, at or above the floor post, and answered only
  once. It also requires every post to be quoted exactly once: no post
  quoted twice, and none left without a quote row. It writes a deterministic `report.json` + `report.txt` to the
  output directory and exits 0. It uses no network, no wall clock, and
  reads no file outside this repo. Live checks (post is public, posted
  inside the window, own text carries make.fun or @makefunai plus a play
  code) are make.fun's own and are listed in the report as such.
- `POSTS.json` — the list of our posts, `{"posts": [...]}`. Empty right
  now (placeholder): fill it with the 4 live quote posts from @AAstina16
  once they are posted.
- `QUOTES.json` — one row per post, `{"quotes": [{"post": ..., "answers": ...}]}`,
  saying which @makefunai pool post each of our posts answers. Empty
  right now (placeholder): fill it together with `POSTS.json`.
- `.makefun/owner.json` — claim file naming the payout wallet, so the
  GitHub repo is proven ours.
- `.makefun/freshness.json` — drand-quicknet anchor proving this repo was
  created after the bounty opened.

## Run the validator

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

Expected right now (placeholder state): exit 0, `out/report.txt` says
`posts: 0`, `valid (offline checks): no`, with the problem
`POSTS.json names no posts`. The validator still exits 0 in that state —
empty is the placeholder, not a crash. Once filled it must say `posts: 4`,
`quotes: 4`, `valid (offline checks): yes`.

## Before submitting (for the parent/coordinator)

1. Post the 4 quote/reply posts from @AAstina16, each tied to a different
   @makefunai pool post (id >= 2127044154693984262), inside the window.
   Pick 4 posts actually written by @makefunai — the timeline also shows
   reposts of other entrants' entries, which do not count.
2. **Each post's own text must carry make.fun (link or written out) or
   @makefunai, plus the play code `makefun-skylark-flapjack-kitten`.**
   (A reply's "Replying to @makefunai" header added by X does not count.)
3. Fill in `POSTS.json` with the 4 post URLs
   (`https://x.com/AAstina16/status/<id>`) and `QUOTES.json` with the 4
   rows (`post` = our URL, `answers` = the @makefunai pool post URL it
   quotes), re-run the validator, commit, then bundle the transcripts
   and submit before 13:00 WIB, 2 Dec 2026.
