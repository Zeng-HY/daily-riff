# Daily Riff

A guitar coach for fifteen minutes a day, with a playable fretboard, made for an iPad. Plain JavaScript, no framework, one page.

![Today](preview/today.png)

**Open it on the iPad:** https://zeng-hy.github.io/daily-riff/, then Share, Add to Home Screen. After that it also opens without a connection, and progress stays on the iPad.

**Or from a PC at home:** double-click `Start Daily Riff.cmd`, then scan the square with the iPad. The tuner, the listening and the recorder need the web address: browsers only allow the microphone over https.

## Song course

The **课程** button opens a second practice view alongside the original room. **今天** plans a 5, 15 or 25 minute session. **整曲** links short phrases into sections, transition drills, longer runs, a full-speed performance and a separate-day memory check. **专项** teaches techniques through excerpts. **曲库** lets the player nominate an imported complete score. Only nominate full scores here. A partial import cannot prove mastery of the missing bars.

Where a performance is available, listening and slow practice start with that performance. The player can switch to the synthesized part at the same position. The rhythm pass groups closely spaced strum attacks. The silent checks rely on the player's own judgement. Course history is local to the browser under daily-studio-1. The classic room retains its own history.

- src/planner.js handles dependencies, tempo changes and spaced review. src/studio.js presents the course. src/grips.js draws shapes in both rooms.
- Build the public app with `node build.cjs`. For a local self-contained edition, keep the private daily-riff.course.json in the sibling Daily-Riff-Course folder and run `python tools/private_course.py`. The result is Daily-Riff-Studio.html in the parent folder. Keep both the pack and the personal build private. The public build serves neither plaintext file. The personal bookmark carries access in its URL fragment. Keep the bookmark private. The browser remembers it locally. Returning players with a saved song number migrate automatically. Only encrypted course files are cached. The initial index is compressed, and performance audio is loaded by track. The older course.bin is retained for older builds. A pack picked manually in the web app lasts for that session.
- Checks use `node --test test/studio-plan.cjs`, `node test/import.cjs`, then `python -X utf8 test/studio.py` and `python -X utf8 test/studio-days.py` with the personal edition present.

## The day

One song and one set of chords in hand. Six steps, in this order:

| Step | 15 min | What |
|---|---|---|
| 1 Warm-up | 2 min | Tune the six strings, then one exercise that prepares today’s hardest move |
| 2 From memory | 2 min | The song, no tab. Stuck: tap that bar, look, carry on |
| 3 The hard spot | 4 min | Only what broke, slow enough for five clean in a row, then a little faster. Nothing broke: new bars, or more speed |
| 4 Chords | 3 min | A well-known song in the key of the record, with the name and the number above every chord |
| 5 Make it yours | 3 min | The same material with your own rhythm, ending or line |
| 6 One take | 1 min | Once, no stopping. Listen back, pick one spot for tomorrow |

Nothing moves on by itself. A set goes round until you tap Next, the button next to play goes back, and the numbers on top open any step. There is also a day of 5 and one of 25 minutes.

A riff is yours after three practice days running: first try, no tab, full speed, with the band. Then the next one starts, and the old one comes back after 3 days, a week and three weeks.

![Playing](preview/playing.png)

## The songs

A new one every four to six days, each with one rhythm, a few grips and one idea to take along. Night Bus, which is ours, takes its turn with them.

| Song | Record | Key, full speed | Changes | The idea |
|---|---|---|---|---|
| The Girl from Ipanema | Getz/Gilberto, 1964 | D♭, 65 | D♭maj7 E♭9 E♭m9 D9; Dmaj7 G7, Dm7 B♭7, E♭m7 B7, Fm7 B♭7♭5 | the thumb has the beats, the chords come in between, and each new one a moment early |
| Autumn Leaves | Cannonball Adderley, 1958 | B♭, 112 | Cm7 F7 B♭maj7 E♭maj7 Am7♭5 D7 Gm6 | the same ii V, home to major and home to minor |
| Just the Two of Us | Grover Washington Jr. and Bill Withers, 1980 | A♭, 96 | D♭maj7 C7 Fm7 Em7 E♭m7 A♭7 | one grip walking down, fret by fret |
| Blue Bossa | Joe Henderson, 1963 | C minor, 80 | Cm7 Fm7 Dm7♭5 G7, E♭m7 A♭7 D♭maj7 | a ii V I moved up a half step |
| Plastic Love, verse | Mariya Takeuchi, 1984 | F, 104 | Gm9 C7♭9 Am7 Dm7 | ii V iii vi, which never gets home |
| Fly Me to the Moon | Frank Sinatra and Count Basie, 1964 | C, 120 | Am7 Dm7 G7 Cmaj7 C7 Fmaj7 Bm7♭5 E7 | the circle of fifths in four strokes to the bar |
| Stay With Me, chorus | Miki Matsubara, 1979 | F, 108 | B♭maj7 A7♭9 Am7 Dm7/G Gm9 C13 Fmaj7 F6 | it starts on IV and falls home |
| Satin Doll | Duke Ellington, 1953 | C, 134 | Dm9 G13, Em9 A13, Am7 D9, A♭m7 D♭9, C6/9 | one pair moved around the neck, the second chord early |
| Isn’t She Lovely | Stevie Wonder, 1976 | E, 118 | C♯m9 F♯13 B11 Emaj7, Amaj7 G♯7 | a shuffle low on the neck |

Key, speed and changes are those of the record. The rhythm of the accompaniment was measured on it too, except in Autumn Leaves, Blue Bossa and Satin Doll, which have the usual stroke of their style. The grips are ours, apart from the middle part of Ipanema, which is João Gilberto’s. In the two bossas one bar here is two of the tune.

A song you have not begun opens at the record’s speed, with the band. Tap the number between − and + for your practice speed, and again to go back.

## The tuner and the listening

**Tuner:** play an open string. A dot slides along it towards the wire in the middle, and a line of text says which way to turn. Standard or a half step down.

**Listening:** if you allow it, the page follows you through the microphone. A right note lights up on the neck, a missed one gets a ring in the tab. Moves that keep going wrong come back the next day, then after 3 days, a week and three weeks. The Progress page shows the share of right notes, day by day and by kind of move.

It knows which note should come and checks whether that one sounded, so it hears pitch, not which string or finger. While it listens the app’s own guitar, bass and keys are silent; the drums stay. Turn the TV down. Sound never leaves the device, and nothing is recorded except the take you ask for, which is gone when you go on.

## Songs of your own

“All riffs” takes a Guitar Pro or MusicXML file, a pasted text tab, a song link, or a song number. The song goes straight into the daily practice, a few bars a day.

In **All riffs**, open **Find a tab by recording** to compare rhythm lessons, solo arrangements and chord books. Links lead to external editions. They do not load a score into Daily Riff. For listening practice, **Loop your own recording** accepts a local audio file. Move to the start, tap Set start, then tap Set end at the end of the phrase. The audio is not saved with progress or uploaded. The loop runs in the foreground independently of tab playback.

For imported files, the selected first bar sets one tempo and rhythmic feel for the excerpt. Choose a shorter excerpt around a tempo change. Keep explicit triplets as written. Swing overrides are for evenly spaced notes.

A **song link** carries a whole song behind the `#` of the address, a part that browsers do not send to any server. `node tools/link.cjs song.json` makes one; `RC.fromLink` in `src/importer.js` says what goes into the file.

A **song number** opens songs on every device at once. They travel with the page in `src/book.bin`, locked with twelve digits (AES-256-GCM, the key takes 600,000 rounds): type them under “All riffs”, or open the page with `#` and the digits at the end. Songs added later turn up by themselves. `node tools/book.cjs new add song.json` starts a book and prints its number, `node tools/book.cjs <digits> add song.json` adds to it; then build and publish. The number is stored nowhere in this project.

## Files

| Where | What |
|---|---|
| `src/riffs.js` | the exercises, how a day is put together, when a riff is yours |
| `src/sound.js`, `src/sound.bin` | recorded guitars, amp, drums, bass, keys, and the clock |
| `src/tuner.js` | how high a string sounds, what to do about it, and the picture |
| `src/ear.js`, `src/ear-model.js` | listens for the notes that should come; the second file is the trained part, made by `tools/ear` |
| `src/score.js` | what the listening adds up to: clean passes, broken bars, weak moves and when they come back |
| `src/take.js` | records one take, plays it back, keeps nothing |
| `src/neck.js`, `src/tab.js` | the two drawings |
| `src/importer.js`, `tools/link.cjs`, `tools/book.cjs` | pasted tab, Guitar Pro, MusicXML, song links, songs behind a number |
| `src/lessons.js` | the list of lessons behind “Find a tab by recording” |
| `src/app.js` | home, player, questions, tuner page, own songs, progress |
| `serve.py` | home server: hands out `dist/` only, keeps `progress.json` |

Build: `node build.cjs` writes `dist/`. Icons: `python test/icon.py`.

Publish: build, commit and push `main`, then hand `dist/` to the web page (Git Bash): `git push origin "$(git commit-tree HEAD:dist -p origin/gh-pages -m Publish)":refs/heads/gh-pages`

Checks, a few minutes in all:

- `node test/<name>.cjs`: `check_riffs` (can a hand play it?), `mutate` (would that check notice?), `plan` (months of simulated days), `score`, `tuner`, `link`, `book`, `import` (writes the `sample.gp` that `flow.py` and `online.py` open)
- in a browser: `python test/flow.py` clicks through everything; `test/listen.py` has a made-up player with a guitar of its own (`test/robot.js`) play into the microphone; `test/sound.py` measures every exercise; `test/tabs.py` looks for numbers that touch, at every size; `test/shots.py wide=1180x746 tall=820x1106 phone=390x844` takes pictures; `test/server.py`, `test/online.py`
- `test/ear.py`: every exercise through the listener, faster than life. It wants the whole machine, so do not run it next to the others

The Castles steps, the riffs and the warm-ups are original. The songs are accompaniments: changes and rhythm, no melody and no signature riff. Do not add note-for-note tabs of real songs to `src/` where anybody can read them; those come in through the import and stay in the player's own progress, or travel locked in `src/book.bin`.

## The recordings

`src/sound.bin` is made by `python tools/pack.py <folder>` from these free collections, all CC0. With names behind the folder (`nylon cab`) only those are made again and the rest stays as it is:

| Folder | From |
|---|---|
| `fsbs/` | [FreePats, FSBS Electric Guitar Direct](https://github.com/freepats/electric-guitar-FSBS-direct), release 2022-09-11 |
| `emily/` | [Karoryfer Emilyguitar](https://github.com/sfzinstruments/karoryfer.emilyguitar) v1.001 |
| `nylon/` | [FreePats, Spanish Classical Guitar](https://freepats.zenvoid.org/Guitar/acoustic-guitar.html), release 2019-06-18 |
| `bass/` | [Karoryfer Growlybass](https://github.com/sfzinstruments/karoryfer.growlybass) |
| `drums/` | [Virtuosity Drums](https://github.com/sfzinstruments/virtuosity_drums) by Versilian Studios and Karoryfer |

The trained part of the listening learned from the single notes in `fsbs/` and `emily/`, and from the microphone recordings of [GuitarSet](https://zenodo.org/records/3371780) ([CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)): Q. Xi, R. Bittner, J. Pauwels, X. Ye and J. P. Bello, “GuitarSet: A Dataset for Guitar Transcription”, ISMIR 2018. They were changed for it: amplified, equalised, detuned, mixed with noise and drums. No audio from it is in this project. How: `tools/ear/make.py`, `feat.cjs`, `train.py`, `pack.cjs`; `exam.cjs` measures the result.

`vendor/`: alphaTab 1.8.2 (MPL-2.0) reads the tab files, Jost (OFL) is the typeface. It has no ♭ and ♯; those two are ours, drawn by `tools/accidentals.py`.
