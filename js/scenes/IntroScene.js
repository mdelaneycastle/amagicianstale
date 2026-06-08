// IntroScene — plays the intro video after the title, then fades to black and
// hands off to the game (which fades in). Press SPACE / click to skip.
window.IntroScene = class extends Phaser.Scene {
  constructor() { super('Intro'); }

  preload() {
    this.load.video('intro', 'assets/world1-1/intro.mp4');
  }

  create() {
    const { width, height } = this.scale;
    this.cameras.main.setBackgroundColor('#000000');
    this.done = false;

    this.video = this.add.video(width / 2, height / 2, 'intro').setOrigin(0.5);
    // Note: don't size it here — the texture isn't ready yet. update() fits it
    // each frame once the real video dimensions are known.

    this.cameras.main.fadeIn(400, 0, 0, 0);
    this.video.play(false);                 // play once (no loop)
    this.video.on('complete', () => this._finish());

    // Skip
    const skip = this.add.text(width - 14, height - 12, 'space / click to skip', {
      fontFamily: 'Georgia, serif', fontSize: '14px', color: '#ffffff'
    }).setOrigin(1, 1).setAlpha(0.4);
    this.tweens.add({ targets: skip, alpha: 0.12, duration: 900, yoyo: true, repeat: -1 });

    this.input.keyboard.once('keydown-SPACE', () => this._finish());
    this.input.once('pointerdown', () => this._finish());

    // Safety net: if the video stalls/fails, move on anyway (clip is ~8s).
    this.time.delayedCall(11000, () => this._finish());
  }

  update() {
    const v = this.video;
    if (!v) return;
    const vw = v.width, vh = v.height;        // real source dimensions (0 until ready)
    if (vw > 0 && vh > 0) {
      // contain-fit: scale to fill the canvas without stretching or cropping
      v.setScale(Math.min(this.scale.width / vw, this.scale.height / vh));
    }
  }

  _finish() {
    if (this.done) return;
    this.done = true;
    if (this.video) this.video.stop();
    this.cameras.main.fadeOut(800, 0, 0, 0);
    this.cameras.main.once('camerafadeoutcomplete', () => this.scene.start('Room'));
  }
};
