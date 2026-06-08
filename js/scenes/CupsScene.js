// CupsScene — World 1, Room 2 ("The Three Cups").
//
// The thematic mirror of Room 1: there you MISDIRECTED the magician's eyes;
// here you must SEE THROUGH his. He hides his coin under one of three cups,
// shuffles them slowly enough to follow, and you reveal the right one.
// Teaches: observation. Reward: "A magician sees what others miss."
//
// The magician and boy are painted into the background, so this scene only owns
// the three cups, the coin, and the two reveal videos.
window.CupsScene = class extends Phaser.Scene {
  constructor() { super('Cups'); }

  preload() {
    this.load.image('cups_bg', 'assets/world1-2/cupballbackground.png');
    this.load.image('cup',     'assets/world1-2/cup.png');
    this.load.video('cupintro', 'assets/world1-2/cupballintro.mp4');   // conjuring intro
    this.load.image('cupcoin', 'assets/world1-1/coin.png');     // reuse Room 1 coin
    this.load.video('reveal_coin',  'assets/world1-2/coinreveal.mp4');
    this.load.video('reveal_empty', 'assets/world1-2/emptycup.mp4');
  }

  create() {
    const W = this.scale.width, H = this.scale.height;

    this.cameras.main.setBackgroundColor('#0c0a12');
    this.cameras.main.fadeIn(600, 0, 0, 0);
    this.add.image(W / 2, H / 2, 'cups_bg').setDisplaySize(W, H).setDepth(-100);

    // The static table IS the conjuring video's first frame, so it stands in as
    // the "frozen first frame" while the intro text plays. The video itself is
    // created and played only after the dialogue (see _playIntroVideo).
    this._videoStage = 'frozen';   // frozen -> playing -> done
    this._ivFit = false;
    this.introVid = null;

    // --- layout (cups sit on the painted table; tune these to taste) --------
    this.CUP_W = 104;
    this.CUP_H = Math.round(this.CUP_W * 681 / 933);   // keep cup.png aspect
    this.CUP_Y = 206;                                   // table surface line
    this.SLOT_X = [366, 467, 571];                      // three resting slots
    this.LIFT = 64;                                     // how high a cup lifts

    // --- the coin (drawn under the cups, revealed when a cup lifts) ---------
    this.coin = this.add.image(this.SLOT_X[1], this.CUP_Y + 12, 'cupcoin')
      .setDisplaySize(64, 43).setDepth(9).setVisible(false);
    this.tweens.add({ targets: this.coin, y: this.CUP_Y + 6, duration: 700,
      yoyo: true, repeat: -1, ease: 'Sine.inOut' });

    // --- the three (identical) cups ----------------------------------------
    this.cups = this.SLOT_X.map((x, i) => {
      const cup = this.add.image(x, this.CUP_Y, 'cup').setDisplaySize(this.CUP_W, this.CUP_H).setDepth(10).setAlpha(0);
      cup.slot = i;                       // which resting slot it currently occupies
      cup.setInteractive({ useHandCursor: true });
      cup.on('pointerover', () => { if (this.phase === 'choose') cup.y = this.CUP_Y - 10; });
      cup.on('pointerout',  () => { if (this.phase === 'choose') cup.y = this.CUP_Y; });
      cup.on('pointerdown', () => { if (this.phase === 'choose') this._pick(cup); });
      return cup;
    });
    this.coinCup = Phaser.Math.Between(0, 2);   // which CUP hides the coin (by identity)

    // --- systems / HUD ------------------------------------------------------
    this.inputMgr = new InputManager(this);
    this.dialogue = new DialogueBox(this);
    this.touch = new TouchControls(this, {});   // tap-only: advance dialogue by tapping
    this.hint = this.add.text(W / 2, 30, '', {
      fontFamily: 'Georgia, serif', fontSize: '20px', color: '#ffe9b0',
      stroke: '#000000', strokeThickness: 4
    }).setOrigin(0.5).setDepth(900);

    this._setupCupTune();   // press T to drag the cups into place

    // --- run state ----------------------------------------------------------
    this.phase = 'intro';     // intro -> place -> shuffle -> choose -> reveal -> done
    this.round = 1;
    this.MAX_ROUNDS = 5;
    // Five speed levels: slow & few swaps (easy to follow) → fast & many swaps.
    this.SPEEDS = [
      { swaps: 3, dur: 560 },   // round 1
      { swaps: 4, dur: 470 },   // round 2
      { swaps: 5, dur: 380 },   // round 3
      { swaps: 6, dur: 310 },   // round 4
      { swaps: 7, dur: 250 }    // round 5
    ];
    this.revealVideo = null;

    this.dialogue.show([
      'Old Magician: Sharp eyes found my coin once. But seeing is not the same as watching.',
      'Old Magician: Keep your eye on the coin. Do not blink, do not look away.',
      'Old Magician: Now — let me set my cups…'
    ], () => this._playIntroVideo());
  }

  setHint(t) { this.hint.setText(t); }

  // Create + play the conjuring video over the static table (its first frame
  // matches the table, so there's no visible jump), then play it through.
  _playIntroVideo() {
    if (this.tuneMode) { this._introVideoDone(); return; }
    this._videoStage = 'playing';
    const W = this.scale.width, H = this.scale.height;
    this.introVid = this.add.video(W / 2, H / 2, 'cupintro').setDepth(-90);
    if (this.introVid.setMute) this.introVid.setMute(true);
    this.introVid.once('complete', () => this._introVideoDone());
    this.introVid.play(false);
    this._videoSafety = this.time.delayedCall(9500, () => this._introVideoDone());  // net
  }

  // Last frame held: fade the video out to the clean table while the cups appear.
  _introVideoDone() {
    if (this._videoStage === 'done') return;
    this._videoStage = 'done';
    if (this._videoSafety) { this._videoSafety.remove(false); this._videoSafety = null; }
    this.tweens.add({ targets: this.introVid, alpha: 0, duration: 900,
      onComplete: () => { if (this.introVid) this.introVid.stop(); } });
    this.cups.forEach(c => this.tweens.add({ targets: c, alpha: 1, duration: 700 }));
    this.time.delayedCall(900, () => this._placeAndReveal());
  }

  // ---- Tune mode: press T to drag cups into place, read off the numbers. ----
  _setupCupTune() {
    this.tuneMode = false;
    this.tuneText = this.add.text(12, 12, '', {
      fontFamily: 'monospace', fontSize: '14px', color: '#fff7d6',
      backgroundColor: '#000000bb', padding: { x: 8, y: 6 }
    }).setDepth(2001).setVisible(false);
    this.add.text(12, this.scale.height - 22, 'T = tune cups', {
      fontFamily: 'monospace', fontSize: '12px', color: '#ffffff'
    }).setAlpha(0.35).setDepth(2001);

    // Drag a cup: horizontal sets that slot's X, vertical sets the shared table Y.
    this.cups.forEach(c => this.input.setDraggable(c));
    this.input.on('drag', (p, obj, dx, dy) => {
      if (!this.tuneMode || this.cups.indexOf(obj) === -1) return;
      obj.x = Math.round(dx);
      this.CUP_Y = Math.round(dy);
      this.SLOT_X[obj.slot] = obj.x;
      this.cups.forEach(c => { c.y = this.CUP_Y; });
      this._updateTuneText();
    });

    const kb = this.input.keyboard;
    kb.on('keydown-T', () => this._toggleCupTune());
    kb.on('keydown-P', () => { if (this.tuneMode) this._printCupTune(); });
    const resize = d => {
      if (!this.tuneMode) return;
      this.CUP_W = Phaser.Math.Clamp(this.CUP_W + d, 40, 400);
      this.CUP_H = Math.round(this.CUP_W * 681 / 933);
      this.cups.forEach(c => c.setDisplaySize(this.CUP_W, this.CUP_H));
      this._updateTuneText();
    };
    kb.on('keydown-UP',   e => resize(e.shiftKey ? 10 : 2));
    kb.on('keydown-DOWN', e => resize(e.shiftKey ? -10 : -2));
  }

  _toggleCupTune() {
    this.tuneMode = !this.tuneMode;
    if (this.tuneMode) {
      // Freeze the round and snap every cup to its slot so they're easy to grab.
      this.time.removeAllEvents();
      this.tweens.killTweensOf(this.cups);
      this.dialogue.isActive = false;
      this.dialogue._setVisible(false);
      this.coin.setVisible(false);
      this.cups.forEach((c, i) => {
        c.slot = i; c.x = this.SLOT_X[i]; c.y = this.CUP_Y; c.setAlpha(1);
        c.setDisplaySize(this.CUP_W, this.CUP_H);
      });
      this.setHint('');
      this.tuneText.setVisible(true);
      this._updateTuneText();
    } else {
      this.tuneText.setVisible(false);
      this.scene.restart();   // resume a fresh round with the new layout
    }
  }

  _updateTuneText() {
    this.tuneText.setText(
      'TUNE CUPS · drag = move (X per cup, Y shared)\n' +
      'Up/Down = size (hold shift = x5) · P = print · T = play\n' +
      `SLOT_X = [${this.SLOT_X.map(Math.round).join(', ')}]\n` +
      `CUP_Y = ${Math.round(this.CUP_Y)}   CUP_W = ${Math.round(this.CUP_W)}`
    );
  }

  _printCupTune() {
    console.log(`// cups layout:\n` +
      `this.CUP_W = ${Math.round(this.CUP_W)};\n` +
      `this.CUP_Y = ${Math.round(this.CUP_Y)};\n` +
      `this.SLOT_X = [${this.SLOT_X.map(Math.round).join(', ')}];`);
  }

  // Show where the coin starts: lift the holding cup, hold, lower, then shuffle.
  _placeAndReveal() {
    if (this.tuneMode) return;
    this.phase = 'place';
    this.coinCup = Phaser.Math.Between(0, 2);   // fresh hiding cup each round
    this.setHint(`Round ${this.round} of ${this.MAX_ROUNDS}  ·  keep your eye on the coin…`);
    const cup = this.cups[this.coinCup];
    this.coin.setPosition(this.SLOT_X[cup.slot], this.CUP_Y + 12).setVisible(true);

    this.tweens.add({
      targets: cup, y: this.CUP_Y - this.LIFT, duration: 380, ease: 'Sine.out',
      onComplete: () => this.time.delayedCall(750, () => {
        this.tweens.add({
          targets: cup, y: this.CUP_Y, duration: 300, ease: 'Sine.in',
          onComplete: () => {
            this.coin.setVisible(false);
            this.time.delayedCall(350, () => this._startShuffle());
          }
        });
      })
    });
  }

  _startShuffle() {
    if (this.tuneMode) return;
    this.phase = 'shuffle';
    this.setHint(`Round ${this.round} of ${this.MAX_ROUNDS}  ·  watch carefully…`);
    const lvl = this.SPEEDS[Math.min(this.round, this.MAX_ROUNDS) - 1];
    this.swapDur = lvl.dur;
    this._queue = [];
    for (let i = 0; i < lvl.swaps; i++) {
      let a = Phaser.Math.Between(0, 2), b = Phaser.Math.Between(0, 2);
      while (b === a) b = Phaser.Math.Between(0, 2);
      this._queue.push([a, b]);
    }
    this._nextSwap();
  }

  _nextSwap() {
    if (!this._queue.length) { this._beginChoose(); return; }
    const [a, b] = this._queue.shift();
    const cupA = this.cups.find(c => c.slot === a);
    const cupB = this.cups.find(c => c.slot === b);
    this._swap(cupA, cupB, this.swapDur, () => this._nextSwap());
  }

  // Swap two cups between their slots: one arcs over the top so the crossing
  // reads clearly. The coin travels with its cup automatically (tracked by
  // identity), so no bookkeeping is needed here.
  _swap(a, b, dur, onDone) {
    const targetAx = this.SLOT_X[b.slot];
    const targetBx = this.SLOT_X[a.slot];
    [a.slot, b.slot] = [b.slot, a.slot];

    a.setDepth(20);                                  // the over-the-top cup, in front
    this.tweens.add({ targets: a, x: targetAx, duration: dur, ease: 'Sine.inOut' });
    this.tweens.add({ targets: a, y: this.CUP_Y - 40, duration: dur / 2, yoyo: true, ease: 'Sine.inOut' });
    this.tweens.add({
      targets: b, x: targetBx, duration: dur, ease: 'Sine.inOut',
      onComplete: () => { a.setDepth(10); if (onDone) onDone(); }
    });
  }

  _beginChoose() {
    this.phase = 'choose';
    this.setHint('Which cup hides the coin?  ·  click one');
  }

  _pick(cup) {
    this.phase = 'reveal';
    this.setHint('');
    cup.y = this.CUP_Y;
    const correct = (cup === this.cups[this.coinCup]);
    if (!correct) { this._playReveal(false, () => this._lose()); return; }
    // Right cup: quick in-scene peek mid-run, full cutaway video on the last round.
    if (this.round >= this.MAX_ROUNDS) this._playReveal(true, () => this._complete());
    else this._quickReveal(cup, () => this._advance());
  }

  // Snappy "yes, it's here" between rounds: lift the chosen cup, show the coin.
  _quickReveal(cup, onDone) {
    this.coin.setPosition(cup.x, this.CUP_Y + 12).setVisible(true);
    this.tweens.add({
      targets: cup, y: this.CUP_Y - this.LIFT, duration: 280, ease: 'Sine.out',
      onComplete: () => this.time.delayedCall(600, () => {
        this.tweens.add({
          targets: cup, y: this.CUP_Y, duration: 240, ease: 'Sine.in',
          onComplete: () => { this.coin.setVisible(false); onDone(); }
        });
      })
    });
  }

  // Dim the room and play the dramatic cutaway (coin tip-up or empty tip-up).
  _playReveal(correct, onDone) {
    const W = this.scale.width, H = this.scale.height;
    this.dim = this.add.rectangle(W / 2, H / 2, W, H, 0x000000, 0.8).setDepth(1500);
    const v = this.add.video(W / 2, H / 2, correct ? 'reveal_coin' : 'reveal_empty')
      .setOrigin(0.5).setDepth(1501);
    this.revealVideo = v;
    v.play(false);

    let finished = false;
    const finish = () => {
      if (finished) return;
      finished = true;
      if (this.revealVideo) { this.revealVideo.stop(); this.revealVideo.destroy(); this.revealVideo = null; }
      if (this.dim) { this.dim.destroy(); this.dim = null; }
      onDone();
    };
    v.on('complete', finish);
    this.time.delayedCall(8000, finish);   // safety net if 'complete' never fires
  }

  // Correct, but more rounds remain — speed up and continue.
  _advance() {
    this.round += 1;
    const taunts = ['', 'Good. Now faster.', 'Sharper. Keep up.',
      'Hah — quicker still.', 'Last one. Do not blink.'];
    this.dialogue.show([
      `Old Magician: ${taunts[this.round - 1] || 'Again.'}  (Round ${this.round} of ${this.MAX_ROUNDS})`
    ], () => this._placeAndReveal());
  }

  // Cleared the final, fastest round.
  _complete() {
    this.phase = 'done';
    GameState.markComplete('1-2');
    Save.write(GameState);
    this.dialogue.show([
      'Old Magician: Hah! Five rounds and you never lost it.',
      'Old Magician: A magician sees what others miss. Remember that as well.',
      '— Room 2 complete. —'
    ], () => this.setHint('Room 2 complete ✓   (progress saved)'));
  }

  // Wrong cup — retry the SAME round (no progress lost, same speed).
  _lose() {
    this.dialogue.show([
      'Old Magician: Empty. Your eyes wandered, didn\'t they?',
      'Old Magician: Watch closer. This round again.'
    ], () => this._placeAndReveal());
  }

  update() {
    const intent = this.inputMgr.getIntent();
    if (this.dialogue.isActive) this.dialogue.update(intent);

    // Fit videos from their REAL dimensions each frame (Phaser reports them only
    // once the clip is decoding; setDisplaySize too early scales against a stale
    // size and zooms the video in). 16:9 intro fills the canvas exactly.
    const iv = this.introVid;
    if (iv && iv.width > 0 && iv.height > 0) {
      iv.setScale(Math.min(this.scale.width / iv.width, this.scale.height / iv.height));
    }
    const v = this.revealVideo;
    if (v && v.width > 0 && v.height > 0) {
      v.setScale(Math.min(this.scale.width / v.width, this.scale.height / v.height));
    }
  }
};
