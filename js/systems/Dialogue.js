// DialogueBox — a reusable bottom text box used by every room/world.
// show(lines, onDone) queues one or more lines; the player advances with E or
// SPACE (intent.confirmPressed). While isActive, the scene freezes gameplay and
// routes input here instead — so the same key that closes a line can't also
// trigger a game action on the same frame.
window.DialogueBox = class {
  constructor(scene) {
    this.scene = scene;
    this.isActive = false;
    this.queue = [];
    this.onDone = null;

    const w = scene.scale.width;
    const h = scene.scale.height;

    this.bg = scene.add.rectangle(w / 2, h - 66, w - 60, 112, 0x0a0a14, 0.88)
      .setStrokeStyle(2, 0xffffff, 0.55)
      .setDepth(1000)
      .setVisible(false);

    this.text = scene.add.text(46, h - 112, '', {
      fontFamily: 'Georgia, serif',
      fontSize: '20px',
      color: '#f4f4ff',
      wordWrap: { width: w - 92 },
      lineSpacing: 4
    }).setDepth(1001).setVisible(false);

    this.hint = scene.add.text(w - 54, h - 30, '▶', {
      fontFamily: 'Georgia, serif',
      fontSize: '18px',
      color: '#ffd866'
    }).setOrigin(0.5).setDepth(1001).setVisible(false);

    // Gentle blink on the advance arrow.
    this.scene.tweens.add({
      targets: this.hint, alpha: 0.25, duration: 600, yoyo: true, repeat: -1
    });
  }

  show(lines, onDone) {
    this.queue = Array.isArray(lines) ? lines.slice() : [lines];
    this.onDone = onDone || null;
    this.isActive = true;
    this._render();
  }

  // Called once per frame by the scene while active, with the frame's intent.
  update(intent) {
    if (!this.isActive) return;
    if (intent.confirmPressed) {
      this.queue.shift();
      if (this.queue.length === 0) {
        this._setVisible(false);
        this.isActive = false;
        const cb = this.onDone;
        this.onDone = null;
        if (cb) cb();
      } else {
        this._render();
      }
    }
  }

  _render() {
    this.text.setText(this.queue[0] || '');
    this._setVisible(true);
  }

  _setVisible(v) {
    this.bg.setVisible(v);
    this.text.setVisible(v);
    this.hint.setVisible(v);
  }
};
