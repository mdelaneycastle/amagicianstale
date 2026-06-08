// main.js — boots the game. Loaded last, so all scene/system globals exist.
window.addEventListener('load', function () {
  // Hydrate progress from a previous session, if any.
  const saved = window.Save.read();
  if (saved) {
    if (saved.progress) Object.assign(window.GameState.progress, saved.progress);
    if (saved.gear)     Object.assign(window.GameState.gear, saved.gear);
  }

  const config = {
    type: Phaser.AUTO,
    parent: 'game',
    backgroundColor: '#10141c',
    scale: {
      mode: Phaser.Scale.FIT,            // letterbox to any screen (mobile-ready)
      autoCenter: Phaser.Scale.CENTER_BOTH,
      width: 960,
      height: 540
    },
    physics: {
      default: 'arcade',
      arcade: { debug: false }
    },
    input: { activePointers: 3 },        // joystick + buttons pressed at once (touch)
    scene: [window.TitleScene, window.IntroScene, window.RoomScene, window.CupsScene]
  };

  window.game = new Phaser.Game(config);
});
