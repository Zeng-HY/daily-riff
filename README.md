# Daily Riff

A guitar coach for fifteen minutes a day, with a playable fretboard, made for an iPad. Plain JavaScript, no framework, one page.

**Open it on the iPad:** https://zeng-hy.github.io/daily-riff/, then Share, Add to Home Screen. After that it also opens without a connection, and progress stays on the iPad.

**Or from a PC at home:** double-click `Start Daily Riff.cmd`, then scan the square with the iPad. Recording a take needs the web address: browsers only allow the microphone over https.

## The plan

Two riffs in hand, never more.

| Time | What |
|---|---|
| 2 min | Each from memory, no tab. Stuck: look at that bar only |
| 5 min | Only what broke, slow enough for five clean in a row, then a little faster |
| 3 min | Back and forth between the two, with the band |
| 4 min | New versions of one of them, hummed first |
| 1 min | One take, no stopping. Listen back, pick one spot for tomorrow |

A riff is yours after three practice days running: first try, no tab, full speed, with the band. Then the next one starts, and the old one comes back after 3 days, a week and three weeks.

## Files

| Where | What |
|---|---|
| `src/riffs.js` | the exercises, how a day is put together, when a riff is yours |
| `src/sound.js`, `src/sound.bin` | recorded guitars, amp, drums, bass, keys, and the clock |
| `src/take.js` | records one take, plays it back, keeps nothing |
| `src/neck.js`, `src/tab.js` | the two drawings |
| `src/importer.js` | pasted tab, Guitar Pro, MusicXML |
| `src/app.js` | home, player, questions, own riffs, progress |
| `serve.py` | home server: hands out `dist/` only, keeps `progress.json` |

Build: `node build.cjs` writes `dist/`. Icons: `python test/icon.py`.

Publish: build, commit and push `main`, then hand `dist/` to the web page (Git Bash): `git push origin "$(git commit-tree HEAD:dist -p origin/gh-pages -m Publish)":refs/heads/gh-pages`

Checks, about a minute side by side: `node test/check_riffs.cjs`, `node test/mutate.cjs`, `node test/plan.cjs` (months of simulated days), `node test/import.cjs`, and with Python `test/sound.py`, `test/flow.py`, `test/tabs.py`, `test/server.py`, `test/online.py`, `test/shots.py safari=1180x746`. `import.cjs` writes the `sample.gp` that `flow.py` and `online.py` open.

All exercises are original. Do not add transcriptions of real songs to `src/`; those come in through the import and stay in the player's own progress.

## The recordings

`src/sound.bin` is made by `python tools/pack.py <folder>` from these free collections, all CC0:

| Folder | From |
|---|---|
| `fsbs/` | [FreePats, FSBS Electric Guitar Direct](https://github.com/freepats/electric-guitar-FSBS-direct), release 2022-09-11 |
| `emily/` | [Karoryfer Emilyguitar](https://github.com/sfzinstruments/karoryfer.emilyguitar) v1.001 |
| `bass/` | [Karoryfer Growlybass](https://github.com/sfzinstruments/karoryfer.growlybass) |
| `drums/` | [Virtuosity Drums](https://github.com/sfzinstruments/virtuosity_drums) by Versilian Studios and Karoryfer |

`vendor/`: alphaTab 1.8.2 (MPL-2.0) reads the tab files, Jost (OFL) is the typeface.
