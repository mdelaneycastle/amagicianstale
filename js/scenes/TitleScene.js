// TitleScene — minimal entry screen. Establishes the Title -> Room scene-flow
// pattern that world-select / hub / later rooms will clone.
window.TitleScene = class extends Phaser.Scene {
  constructor() { super('Title'); }

  create() {
    const { width, height } = this.scale;
    this.cameras.main.setBackgroundColor('#10141c');

    this.add.text(width / 2, height / 2 - 70, "The Wandmaker's Woods", {
      fontFamily: 'Georgia, serif', fontSize: '46px', color: '#ffd866'
    }).setOrigin(0.5);

    this.add.text(width / 2, height / 2 - 14, 'World 1 · The Wand', {
      fontFamily: 'Georgia, serif', fontSize: '22px', color: '#cfd0e6'
    }).setOrigin(0.5);

    const prompt = this.add.text(width / 2, height / 2 + 80,
      'press SPACE or click to begin', {
        fontFamily: 'Georgia, serif', fontSize: '20px', color: '#ffffff'
      }).setOrigin(0.5);
    this.tweens.add({ targets: prompt, alpha: 0.2, duration: 800, yoyo: true, repeat: -1 });

    const start = () => this.scene.start('Intro');
    this.input.keyboard.once('keydown-SPACE', start);
    this.input.once('pointerdown', start);
  }
};
