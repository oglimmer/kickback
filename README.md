# Kickback

A brick breaker game in the browser. Bounce the ball with your paddle and clear all bricks. There are three levels and five power-ups.

**Play it:** https://oglimmer.github.io/kickback/

You can also play offline: open [Kickback.html](Kickback.html) in a browser. It is one file with all the code and art.

![Level 3](previews/level-3.png)

## Controls

| Action | Keyboard | Touch / mouse |
| --- | --- | --- |
| Move | ← → or A D | Drag |
| Launch | Space or Enter | Tap |
| Pause | P or Esc | Pause button |
| Mute | M | Sound button |

You have 3 lives. Silver bricks take 5 hits.

## Power-ups

Some bricks drop a power-up. Catch it with your paddle. Timed power-ups last 10 seconds.

| Power-up | Effect |
| --- | --- |
| Triple | Splits the ball into more balls |
| Breakthrough | The ball goes through bricks |
| Auto-fire | The paddle shoots |
| Widen | The paddle gets wider |
| Shrink | The paddle gets smaller |

## Develop

No dependencies. You need Node.js and Python 3.

```sh
npm start      # serve game/ at http://127.0.0.1:8765
npm test       # run the tests (node --test)
npm run build  # bundle game/ into Kickback.html
```

The source is in `game/`. A push to `master` runs the tests and deploys `game/` to GitHub Pages.

## License

[MIT](LICENSE)
