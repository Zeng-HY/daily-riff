# Daily Riff

An eight-week daily riff coach with a playable fretboard, made for an iPad. Plain JavaScript, no framework, one page.

**Open it on the iPad:** https://zeng-hy.github.io/daily-riff/, then Share, Add to Home Screen. After that it also opens without a connection, and progress stays on the iPad.

**Or from a PC at home:** double-click `Start Daily Riff.cmd`, then scan the square with the iPad.

| Where | What |
|---|---|
| `src/riffs.js` | exercises, the eight weeks, how a day is put together, how ratings change the speed |
| `src/sound.js` | plucked string, amp, drums, bass, keys, and the clock |
| `src/neck.js`, `src/tab.js` | the two drawings |
| `src/importer.js` | pasted tab, Guitar Pro, MusicXML |
| `src/app.js` | home, player, cards, own riffs, progress |
| `serve.py` | home server: hands out `dist/` only, keeps `progress.json` |

Build: `node build.cjs` writes `dist/`. Icons: `python test/icon.py`.

Publish: build, commit and push `main`, then hand `dist/` to the web page (Git Bash): `git push origin "$(git commit-tree HEAD:dist -p origin/gh-pages -m Publish)":refs/heads/gh-pages`

Checks, about 40 seconds side by side: `node test/check_riffs.cjs`, `node test/mutate.cjs`, `node test/import.cjs`, and with Python `test/sound.py`, `test/flow.py`, `test/tabs.py`, `test/server.py`, `test/online.py`, `test/shots.py safari=1180x746`. `import.cjs` writes the `sample.gp` that `flow.py` and `online.py` open.

All exercises are original. Do not add transcriptions of real songs to `src/`; those come in through the import and stay in the player's own progress.

`vendor/`: alphaTab 1.8.2 (MPL-2.0) reads the tab files, Jost (OFL) is the typeface.
