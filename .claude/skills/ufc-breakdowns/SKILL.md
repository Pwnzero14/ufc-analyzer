---
name: ufc-breakdowns
description: Summarize the YouTube breakdowns of a UFC card into per-fight notes for the UFC Analyzer (GLOW-UP 615). Use when the user says "summarize the breakdowns", "update the breakdown notes", adds a new breakdown video, or asks what the analysts think about this card's fights, picks or props.
---

# UFC breakdown notes

The analyzer's 🎙 Breakdowns window collects YouTube links for the upcoming card.
The laptop's extension saves each video's English captions beside the project.
This skill turns those transcripts into `breakdowns/notes.json`, which the
extension reads within about 2 minutes, or right away when the window opens.
The notes then show in three places: the 🎙 chip on each fighter's card, the
✓/✗ mark on Best Picks rows, and the window itself.

## Where things are

Everything lives in the project folder on the user's laptop (Downloads/ufc_project_v2).
From a cloud session linked to the laptop, that is `$HOME/mnt/ufc_project_v2` in
device_bash.

- `breakdowns/transcripts/<videoId>.txt`: one per video. A header comes first
  (title, channel, published date, length, card, caption kind), then the text
  as timestamped paragraphs.
- `breakdowns/card.json`: the card as the extension knows it
  (`event`, `date`, `key`, `bouts: [{f1, f2, rounds}]`). Use these exact
  spellings in the notes.
- `breakdowns/notes.json`: what you write. There's one file, for the current
  card. Writing a new one replaces the card's notes in the app. Earlier cards
  stay in the app's storage.

If the laptop isn't linked or a transcript is missing, the user can open the
video in the built-in browser pane. Read the captions the way GLOW-UP 615 does:
hook fetch/XHR for `/api/timedtext`, let any ad finish, then have
`movie_player` load the `captions` module with the English track. The caption
URL needs a token only the player makes, so fetching it directly comes back empty.

## Steps

1. Read `card.json`, then read EVERY transcript in full. Streams run 2+ hours and
   the fights are often deep in, after banter. Skip intros, ads, chat readouts
   and recaps of last week's card.
2. Fix auto-caption names against the card ("Henarto Maykano" is Renato Moicano,
   "Crop Shop" is Joe Kropschot). If the analyst covers a fight that isn't on
   the card, leave it out. If a card fight is missing from every source, mark it
   `"status": "off"` only when the user or the card confirms it's off. Otherwise
   just leave it out.
3. For each fight, take each source's pick: winner, method (KO, submission,
   decision, R1 KO…), and how sure they sounded:
   - `low`: they say it's a coin flip or not a confident pick
   - `lean`
   - `solid`: they say they're confident
   A stream with two hosts is one source. Note when the hosts disagree.
4. Merge them per fight:
   - `consensus` is the winner every covering source picked, or null on a split.
   - `agree` and `of` count those sources.
   - `read` is 2–4 sentences in your own words: how the fight is won, where they
     agree, where they split, and any facts they cite (takedown defense %,
     layoffs, short notice, weight class, line moves). Paraphrase. Never copy
     more than a few words.
5. Stat signals: what each analyst's read implies for the props the model bets.
   - Stats: `fp`, `ss`, `ss_r1`, `td`, `ft`, `ctrl`, `kd`.
   - `dir` is `over` or `under`.
   - Add a signal only when the words clearly point that way:
     - "she needs two takedowns to win" → `td` over
     - "he has five minutes of gas" → his `ss` under after R1, or `ft` under
     - "this goes to a decision" → `ft` over
     - "can't stop a takedown" → the opponent's `td` over
   - `ft` belongs to the fight, so `fighter` is null.
   - `n` is how many sources point that way. `of` is how many covered the fight.
   - When sources point opposite ways, write one signal with `dir: "split"` and
     put each side in `why`.
   - Don't invent signals from a pick alone. "He wins" is not "his SS over".
   - Keep `why` under about 15 words.
6. `line`: optional, one line on the odds or line moves they mention, with the date.
7. Write the file. Check it with `node scripts/bd-check.mjs breakdowns/notes.json`
   on the laptop. Fix anything it lists. Then tell the user the notes are in and
   give 2–4 highlights: splits, signals both sources back, and anything touching
   a bet they hold.

## Main event changed mid-week (GLOW-UP 1091)

The card key follows the main event, so a replaced headliner changes it. The
laptop carries the card's links and notes over to the new key on its own, minus
the fights not on the card anymore, and rewrites `card.json`. Next time you
write notes.json, use the new `card.json` key and leave the old main event out.
A stream that covers only the new main event goes in under the source that made
it (its `picks` use that source's id).

## Shape

```json
{
  "v": 1,
  "card": { "event": "UFC Fight Night: Moicano vs. Nolan", "date": "Oct. 31, 2026", "key": "moicano|nolan" },
  "at": "2026-10-27T06:30:00Z",
  "by": "Claude",
  "sources": [
    { "id": "lj", "name": "Lucrative James", "title": "UFC Predictions Moicano vs Nolan…", "video": "https://www.youtube.com/watch?v=Imv3w6WkLwA", "published": "2026-10-24", "mins": 49 }
  ],
  "fights": [
    {
      "f1": "Renato Moicano", "f2": "Tom Nolan",
      "consensus": null, "agree": 1, "of": 2,
      "picks": [ { "src": "lj", "pick": "Tom Nolan", "method": "KO", "conf": "low", "note": "won't bet it" } ],
      "read": "…",
      "signals": [ { "fighter": "Renato Moicano", "stat": "td", "dir": "over", "n": 2, "of": 2, "why": "body-lock trips; Nolan ~50% TDD and gives his back" } ],
      "line": "Moicano went from +117 to −118 by Oct 25"
    }
  ]
}
```

- `card.key` must match `card.json` (it's the two headliners' surnames, sorted
  and joined with `|`).
- `at` must change on every rewrite. The app only replaces notes whose `at` is new.
- Every `src` in `picks` must be a source `id`. A signal's `fighter` must be one
  of the two in that fight.

## Scout reads (GLOW-UP 629)

notes.json can also carry scouting reads: a top-level
`"scoutSource": { "id": "fs", "name": "FightingStats", "asOf": "2026-10-25" }`
and, per fight, `"scout": [ { "fighter": "<a fighter in this fight>", "stat": "ss", "dir": "under", "why": "<the number behind it>" } ]`
(`fighter` null for `ft`; `dir` only `over` or `under`). They come from the
FightingStats matchup reports kept in the private brain (`source/scouting/`),
one read per prop where the report's numbers clearly point one way.

- Unlike the analysts' signals, these DO move the model (MODEL v74): +4
  confidence on a lean that agrees, −5 on one that doesn't, never a flip.
- When you rewrite notes.json for the analysts, keep `scoutSource` and every
  fight's `scout` list exactly as they are, and still change `at`.
- Don't add scout reads from a YouTube transcript. Those stay signals.

## House rules

- The analysts' notes are display only (scout reads are the one exception, above). Never edit model code to use them. The signals get
  graded against results over several cards first, and only a measured edge
  earns them a say, following the ufc-lean-audit rules.
- Keep each analyst's words as theirs: no long quotes, and no reproducing a
  transcript.
- Say what's missing. If a source admits it hasn't studied a fighter, put that
  in the pick's `note`.
