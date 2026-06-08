// RoomScene — World 1, Room 1 ("The Lost Coin").
//
// This is the vertical slice that proves the whole game's core verb: the
// two-hand attention loop. Hold the wand (SPACE) to project an attention cone;
// the magician's gaze follows where you point; press E to perform the secret
// vanish IN HIS BLIND SPOT. Vanish while he's watching you = caught.
//
// Everything is drawn with shapes (no image assets) so it runs by just opening
// index.html. Each visual is a named property — swapping in a PNG later is a
// localized change.
window.RoomScene = class extends Phaser.Scene {
  constructor() { super('Room'); }

  preload() {
    this.load.image('room1_bg', 'assets/world1-1/background.png');
    this.load.image('coin', 'assets/world1-1/coin.png');
    this.load.image('bush', 'assets/world1-1/bush.png');
    // Magician gaze + reaction frames (used if present; box fallback otherwise).
    ['center', 'left', 'right', 'caught', 'amazed'].forEach(f =>
      this.load.image('magician_' + f, 'assets/world1-1/magician_' + f + '.png'));
    // Boy: walk frames (incl. his stick), wand-aim pose, coin pose, + the wand.
    ['down_0', 'down_1', 'down_2', 'up_0', 'up_1', 'up_2',
     'side_0', 'side_1', 'side_2', 'wand', 'coin'].forEach(f =>
      this.load.image('boy_' + f, 'assets/world1-1/boy_' + f + '.png'));
    this.load.image('wand', 'assets/world1-1/wand.png');
  }

  create() {
    const W = this.scale.width;
    const H = this.scale.height;

    // --- environment ----------------------------------------------------
    this.cameras.main.setBackgroundColor('#10141c');
    this.cameras.main.fadeIn(700, 0, 0, 0);   // fade up from the intro's black
    // Painted clearing fills the canvas. The stump (upper-right) and bush
    // (lower-left) are part of the art, so the mentor and coin are positioned
    // to sit on/in them.
    this.add.image(W / 2, H / 2, 'room1_bg').setDisplaySize(W, H).setDepth(-100);
    this.physics.world.setBounds(20, 20, W - 40, H - 60);

    // --- bush (solid obstacle, lower-left; masks the painted bush) -------
    // Visual sprite + a SEPARATE invisible collider sized to just the leafy
    // base, so you bump the bottom but can pass behind the airy top.
    this.bush = this.add.image(341, 342, 'bush').setDisplaySize(230, 170).setDepth(6);
    this.bushCollider = this.add.rectangle(344, 339, 222, 138)
      .setStrokeStyle(2, 0xffd866).setFillStyle(0xffd866, 0.15)
      .setVisible(false).setDepth(2000);                  // shown only in tune mode
    this.physics.add.existing(this.bushCollider, true);   // true = static body

    // --- mentor: real gaze-frame sprite if present, else a placeholder box ---
    this.mentor = this.add.container(608, 114, [
      this.add.rectangle(0, 0, 56, 80, 0x3a7d4a).setStrokeStyle(2, 0x265233),
      this.add.circle(0, -52, 18, 0xe9c9a0)
    ]).setDepth(8);
    this.mentor.gazeAngle = 0;          // current look direction (radians)

    this.mentorSprite = null;
    this._mentorFrameKey = null;
    this.mentorReactionUntil = 0;
    if (this.textures.exists('magician_center')) {
      this.mentor.list.forEach(c => c.setVisible(false));        // hide the box
      this.mentorSprite = this.add.image(0, 0, 'magician_center').setDisplaySize(157, 190);
      this.mentor.add(this.mentorSprite);
      this._mentorFrameKey = 'magician_center';
    }
    // gaze-line origin sits higher up the tall sprite than the little box
    this.mentorHeadOffset = this.mentorSprite ? 64 : 52;
    this.mentorHeadY = this.mentor.y - this.mentorHeadOffset;

    // (The magician's L/C/R/center frame is now the "can he see you" signal, so
    // the old WebGL postFX glow is gone — it was fragile and renderer-dependent.)
    this.mentorGlow = null;

    // --- the lucky coin (hidden in the painted bush, lower-left) ---------
    // 3:2 source; keep that ratio so it isn't squished. A gentle bob makes it
    // findable against the foliage.
    this.coin = this.add.image(225, 424, 'coin').setDisplaySize(96, 64).setDepth(7);
    this.tweens.add({
      targets: this.coin, y: 418, duration: 900, yoyo: true, repeat: -1, ease: 'Sine.inOut'
    });

    // --- boy: animated sprite (walk frames already include his stick) -----
    const hasBoyArt = this.textures.exists('boy_down_0');
    this.BOY_H = 150;                         // on-screen height of walk/idle frames
    this.WANDPOSE_H = 250;                     // boy_wand (square) pose display height
    this.boy = this.physics.add.sprite(404, 210, hasBoyArt ? 'boy_down_0' : '__DEFAULT')
      .setDepth(10);
    if (hasBoyArt) {
      this.boy.setDisplaySize(this.BOY_H * 545 / 658, this.BOY_H);
      this._makeBoyAnims();
    } else {
      this.boy.setDisplaySize(48, 72);
    }
    this.boy.body.setCollideWorldBounds(true);
    this.boy.body.setSize(180, 130);           // feet-sized collider (texture px)
    this.boy.body.setOffset((545 - 180) / 2, 658 - 130 - 70);
    this.physics.add.collider(this.boy, this.bushCollider);
    this.boyFacing = { x: 0, y: 1 };
    this.boyPose = null;

    // the rotating wand, pinned to his hand during the aim pose (hidden otherwise)
    this.wandSprite = this.add.image(0, 0, this.textures.exists('wand') ? 'wand' : '__DEFAULT')
      .setOrigin(0.5, 0.95)                    // pivot at the handle (bottom end)
      .setDepth(12).setVisible(false);
    if (this.textures.exists('wand')) this.wandSprite.setDisplaySize(22, 60);
    this.wandHandOffset = { x: 31, y: -52 };    // hand position relative to boy centre
    this.wandAimCenter = -Math.PI / 2;           // wand range centred straight up
    this.wandAimHalf = Phaser.Math.DegToRad(70); // ±70° → easy to point clearly left/right

    // "LOOK!" misdirection tuning.
    this.LOOK_HOLD_MS = 1500;     // hold the correct aim this long → he LOOKS
    this.LOOK_WINDOW_MS = 2500;   // window to press E after his head turns
    this.AIM_SIDE_MIN = 0.33;     // |cos(aimAngle)| must exceed this = clearly to a side

    this.cone = this.add.graphics().setDepth(40);   // attention cone

    // --- systems --------------------------------------------------------
    this.inputMgr = new InputManager(this);
    this.dialogue = new DialogueBox(this);
    this.touch = new TouchControls(this, { joystick: true, buttons: true });   // phones

    // --- HUD ------------------------------------------------------------
    this.hint = this.add.text(W / 2, 28, '', {
      fontFamily: 'Georgia, serif', fontSize: '18px', color: '#ffffff'
    }).setOrigin(0.5).setDepth(900);

    // "LOOK!" speech bubble — pops over the boy the moment he misdirects the
    // magician. Its own object (not the bottom DialogueBox) so play never pauses.
    this.lookBubble = this.add.container(0, 0, [
      this.add.graphics()
        .fillStyle(0xfff7d6, 1).fillRoundedRect(-46, -30, 92, 48, 12)
        .fillTriangle(-10, 16, 10, 16, 0, 34),                 // little tail
      this.add.text(0, -6, 'LOOK!', {
        fontFamily: 'Georgia, serif', fontSize: '24px', fontStyle: 'bold', color: '#2a1a08'
      }).setOrigin(0.5)
    ]).setDepth(950).setVisible(false);

    // Pulsing arrow that tells the player which way to point the wand (away from
    // the magician). Shown during the hide step until he has been misdirected.
    this.aimArrow = this.add.text(0, 0, '', {
      fontFamily: 'Georgia, serif', fontSize: '34px', fontStyle: 'bold', color: '#ffe066'
    }).setOrigin(0.5).setDepth(940).setVisible(false);
    this.tweens.add({ targets: this.aimArrow, alpha: { from: 1, to: 0.4 },
      duration: 480, yoyo: true, repeat: -1 });

    // --- state ----------------------------------------------------------
    this.phase = 'find';        // find -> hide -> done
    this.wandHoldMs = 0;
    this.hideState = 'watch';   // 'watch' (eyes on boy) | 'away' (turned to the wand)
    this.aimHoldMs = 0;         // charges while aiming correctly toward the LOOK
    this.lookWindowUntil = 0;   // time (ms) the away-window closes
    this.requiredSide = -1;     // recomputed live: +1 = aim right, -1 = aim left
    GameState.inventory.coin = false;

    this._setupTuneMode();

    // --- intro ----------------------------------------------------------
    this.dialogue.show([
      'Old Magician: Ah. An apprentice. Good, good.',
      "Old Magician: I've dropped my lucky coin somewhere about. Find it for me, would you?"
    ], () => this.setHint('Find the coin   ·   WASD / arrows to move'));
  }

  setHint(t) { this.hint.setText(t); }

  // ---- Tune mode: drag/resize any object live, read off numbers (press T).
  _setupTuneMode() {
    const H = this.scale.height;
    this.tuneMode = false;
    this.tuneIndex = 0;
    this.tuneTargets = [
      { key: 'bush',     obj: this.bush,         resize: 'display' },
      { key: 'collider', obj: this.bushCollider, resize: 'rect' },
      { key: 'coin',     obj: this.coin,         resize: 'display' },
      { key: 'mentor',   obj: this.mentor,       resize: 'scale' },
      { key: 'boy',      obj: this.boy,          resize: 'boyscale' },   // spawn + size
      { key: 'wand',     obj: this.wandSprite,   resize: 'display' }     // drag = hand offset
    ];

    this.tuneText = this.add.text(12, 12, '', {
      fontFamily: 'monospace', fontSize: '15px', color: '#fff7d6',
      backgroundColor: '#000000aa', padding: { x: 8, y: 6 }
    }).setDepth(2001).setVisible(false);

    this.add.text(12, H - 22, 'T = tune layout', {
      fontFamily: 'monospace', fontSize: '12px', color: '#ffffff'
    }).setAlpha(0.35).setDepth(2001);

    const kb = this.input.keyboard;
    kb.on('keydown-T', () => this._toggleTune());
    kb.on('keydown-P', () => { if (this.tuneMode) this._printTune(); });
    ['ONE', 'TWO', 'THREE', 'FOUR', 'FIVE', 'SIX'].forEach((k, i) => {
      kb.on('keydown-' + k, () => {
        if (this.tuneMode && i < this.tuneTargets.length) { this.tuneIndex = i; this._updateTuneText(); }
      });
    });

    const step = e => (e.shiftKey ? 10 : 2);
    kb.on('keydown-UP',    e => this._resizeTarget(0, -step(e)));
    kb.on('keydown-DOWN',  e => this._resizeTarget(0,  step(e)));
    kb.on('keydown-LEFT',  e => this._resizeTarget(-step(e), 0));
    kb.on('keydown-RIGHT', e => this._resizeTarget( step(e), 0));

    // Click-drag moves the selected target (snaps to the cursor). For the wand
    // we store its offset from the boy instead, since it's pinned to his hand.
    this.input.on('pointermove', p => {
      if (!this.tuneMode || !p.isDown) return;
      const t = this.tuneTargets[this.tuneIndex];
      const px = Math.round(p.worldX), py = Math.round(p.worldY);
      if (t.key === 'wand') {
        this.wandHandOffset.x = px - Math.round(this.boy.x);
        this.wandHandOffset.y = py - Math.round(this.boy.y);
      } else {
        t.obj.x = px; t.obj.y = py;
        if (t.key === 'collider') this.bushCollider.body.updateFromGameObject();
        if (t.key === 'boy') this.boy.body.reset(px, py);
      }
      this._updateTuneText();
    });
  }

  _toggleTune() {
    this.tuneMode = !this.tuneMode;
    this.bushCollider.setVisible(this.tuneMode);
    this.tuneText.setVisible(this.tuneMode);
    this.setHint(this.tuneMode
      ? 'TUNE · drag=move · [1]bush [2]collider [3]coin [4]mentor [5]boy [6]wand · arrows=size · P=print · T=exit'
      : '');
    if (this.tuneMode) this._updateTuneText();
  }

  _resizeTarget(dw, dh) {
    if (!this.tuneMode) return;
    const t = this.tuneTargets[this.tuneIndex];
    if (t.resize === 'display') {
      t.obj.setDisplaySize(
        Math.max(20, t.obj.displayWidth + dw),
        Math.max(20, t.obj.displayHeight + dh)
      );
    } else if (t.resize === 'rect') {
      t.obj.setSize(
        Math.max(10, t.obj.width + dw),
        Math.max(10, t.obj.height + dh)
      );
      this.bushCollider.body.updateFromGameObject();
    } else if (t.resize === 'scale') {
      t.obj.setScale(Phaser.Math.Clamp(t.obj.scaleX + (dw - dh) * 0.004, 0.2, 5));
    } else if (t.resize === 'boyscale') {
      this.BOY_H = Phaser.Math.Clamp(this.BOY_H + (dw - dh), 40, 400);
      if (this.boy.texture.key !== 'boy_wand') {
        this.boy.setDisplaySize(this.BOY_H * 545 / 658, this.BOY_H);
      }
    }
    this._updateTuneText();
  }

  _updateTuneText() {
    if (!this.tuneText) return;
    this.tuneText.setText(this.tuneTargets.map((t, i) => {
      const m = (i === this.tuneIndex) ? '▶' : '  ';
      const o = t.obj;
      let info;
      if (t.key === 'wand') {
        info = `handOffset ${Math.round(this.wandHandOffset.x)}, ${Math.round(this.wandHandOffset.y)}   size ${Math.round(o.displayWidth)} x ${Math.round(o.displayHeight)}`;
      } else if (t.resize === 'boyscale') {
        info = `pos ${Math.round(o.x)}, ${Math.round(o.y)}   BOY_H ${Math.round(this.BOY_H)}`;
      } else {
        let size = '';
        if (t.resize === 'display') size = `  size ${Math.round(o.displayWidth)} x ${Math.round(o.displayHeight)}`;
        else if (t.resize === 'rect') size = `  size ${Math.round(o.width)} x ${Math.round(o.height)}`;
        else if (t.resize === 'scale') size = `  scale ${o.scaleX.toFixed(2)}`;
        info = `pos ${Math.round(o.x)}, ${Math.round(o.y)}${size}`;
      }
      return `${m} ${t.key.toUpperCase().padEnd(9)} ${info}`;
    }));
  }

  _printTune() {
    const lines = this.tuneTargets.map(t => {
      const o = t.obj;
      if (t.key === 'wand') {
        return `wand      handOffset(${Math.round(this.wandHandOffset.x)}, ${Math.round(this.wandHandOffset.y)}) size(${Math.round(o.displayWidth)}, ${Math.round(o.displayHeight)})`;
      }
      if (t.resize === 'boyscale') {
        return `boy       pos(${Math.round(o.x)}, ${Math.round(o.y)}) BOY_H(${Math.round(this.BOY_H)})`;
      }
      let size = '';
      if (t.resize === 'display') size = ` size(${Math.round(o.displayWidth)}, ${Math.round(o.displayHeight)})`;
      else if (t.resize === 'rect') size = ` size(${Math.round(o.width)}, ${Math.round(o.height)})`;
      else if (t.resize === 'scale') size = ` scale(${o.scaleX.toFixed(2)})`;
      return `${t.key.padEnd(9)} pos(${Math.round(o.x)}, ${Math.round(o.y)})${size}`;
    });
    console.log('// layout:\n' + lines.join('\n'));
  }

  update(time, dt) {
    // One intent read per frame; route it to dialogue OR gameplay.
    const intent = this.inputMgr.getIntent();
    this._updateAim();   // wand aims at the mouse, independent of movement
    this.mentorHeadY = this.mentor.y - this.mentorHeadOffset;   // track if mentor moved
    this.aimArrow.setVisible(false);   // re-shown by _updateAimArrow() when relevant

    if (this.tuneMode) {
      this.boy.body.setVelocity(0, 0);
      this.cone.clear();
      // Show the aim pose only while lining up the wand; idle otherwise.
      const aligningWand = this.tuneTargets &&
        this.tuneTargets[this.tuneIndex] && this.tuneTargets[this.tuneIndex].key === 'wand';
      this._setBoyPose(aligningWand ? 'wand' : 'idle');
      this._positionWand(aligningWand);
      this.mentor.gazeAngle = this._angleToBoy();   // gaze follows the mentor
      this._updateMentorGlow(true);
      this._updateMentorFrame(time);
      return;
    }

    if (this.dialogue.isActive) {
      this.boy.body.setVelocity(0, 0);
      this.cone.clear();
      this.dialogue.update(intent);
      this._updateMentorGlow(this.phase === 'hide' && this.hideState === 'watch');
      return;
    }

    // Brief "found the coin" beat: hold him in the coin pose before the speech.
    if (this.phase === 'found') {
      this.boy.body.setVelocity(0, 0);
      this._setBoyPose('idle');
      this._updateMentorGlow(false);
      this._updateMentorFrame(time);
      return;
    }

    this._updateMovement(intent);
    this._updatePhaseFind();
    this._updateMagicianTrick(intent, dt, time);

    const turnedAway = this.phase === 'hide' && this.hideState === 'away';
    this._updateMentorGlow(this.phase === 'hide' && this.hideState === 'watch');
    this._updateMentorFrame(time);
    this._positionLookBubble();
    this._updateAimArrow();

    // The secret move: vanish the coin only while his head is turned to the wand.
    if (this.phase === 'hide' && intent.interactPressed) {
      if (turnedAway) {
        this._success();
      } else {
        this._reactMentor('magician_caught', time + 1500);
        this.hideState = 'watch';
        this.aimHoldMs = 0;
        this._hideLookBubble();
        this.dialogue.show([
          'Old Magician: Ah-ah! My eyes were still on you.',
          'Old Magician: Send my gaze away FIRST — point the wand away, make me LOOK, then work. Again.'
        ], () => this.setHint('Hold SPACE · aim the wand away from him · when he LOOKS, press E'));
      }
    }
  }

  // Aim is the mouse direction from the boy — decoupled from movement so you
  // can stand still and sweep the magician's gaze around. (Mobile later: aim
  // via touch-drag writes into the same aimAngle/aimTarget.)
  _updateAim() {
    // Touch (hold-to-aim): while the Wand button is held, auto-point to the side
    // AWAY from the magician — no second thumb for aiming. Desktop uses the mouse.
    if (this.touch && this.touch.active && this.touch.wandHeld) {
      const reqSide = Math.sign(this.boy.x - this.mentor.x) || -1;
      this.aimAngle = this.wandAimCenter + reqSide * Phaser.Math.DegToRad(55);
      this._setAimTarget();
      return;
    }

    const p = this.input.activePointer;
    let dx = p.worldX - this.boy.x;
    let dy = p.worldY - this.boy.y;
    if (dx === 0 && dy === 0) { dx = this.boyFacing.x; dy = this.boyFacing.y; }

    // Clamp the aim to the wand's allowed arc so it can't spin all the way round.
    const raw = Math.atan2(dy, dx);
    const delta = Phaser.Math.Clamp(
      Phaser.Math.Angle.Wrap(raw - this.wandAimCenter),
      -this.wandAimHalf, this.wandAimHalf
    );
    this.aimAngle = this.wandAimCenter + delta;
    this._setAimTarget();
  }

  // Gaze target sits along the wand direction from the hand, so the magician's
  // attention tracks exactly where the wand actually points.
  _setAimTarget() {
    const hx = this.boy.x + this.wandHandOffset.x;
    const hy = this.boy.y + this.wandHandOffset.y;
    this.aimTarget = { x: hx + Math.cos(this.aimAngle) * 260, y: hy + Math.sin(this.aimAngle) * 260 };
  }

  _makeBoyAnims() {
    const mk = (key, a, b, c) => {
      if (this.anims.exists(key)) return;
      this.anims.create({
        key, frameRate: 7, repeat: -1,
        frames: [{ key: a }, { key: b }, { key: c }]
      });
    };
    mk('walk_down', 'boy_down_0', 'boy_down_1', 'boy_down_2');
    mk('walk_up',   'boy_up_0',   'boy_up_1',   'boy_up_2');
    mk('walk_side', 'boy_side_0', 'boy_side_1', 'boy_side_2');
  }

  _updateMovement(intent) {
    const speed = 220;
    this.boy.body.setVelocity(intent.moveX * speed, intent.moveY * speed);
    const moving = intent.moveX !== 0 || intent.moveY !== 0;
    if (moving) this.boyFacing = { x: intent.moveX, y: intent.moveY };
    this._updateBoyPose(intent.wandHeld, moving);
  }

  // Choose the boy's pose: aim (wand up) > walk (moving) > idle. Then pin the wand.
  _updateBoyPose(wandUp, moving) {
    if (!this.textures.exists('boy_down_0')) return;   // box fallback: nothing to do
    if (wandUp) {
      this._setBoyPose('wand');
      this._positionWand(true);
      return;
    }
    this._positionWand(false);
    if (moving) {
      const f = this.boyFacing;
      if (Math.abs(f.x) >= Math.abs(f.y)) {
        this._setBoyPose('walk_side');
        this.boy.setFlipX(f.x > 0);            // side art faces left; flip for right
      } else if (f.y < 0) {
        this._setBoyPose('walk_up'); this.boy.setFlipX(false);
      } else {
        this._setBoyPose('walk_down'); this.boy.setFlipX(false);
      }
    } else {
      this._setBoyPose('idle');
    }
  }

  // Switch pose, keeping on-screen size right (set the frame BEFORE sizing, since
  // boy_wand is a different-size canvas than the walk frames).
  _setBoyPose(pose) {
    if (this.boyPose === pose) return;
    this.boyPose = pose;
    const walkSize = () => this.boy.setDisplaySize(this.BOY_H * 545 / 658, this.BOY_H);
    if (pose === 'wand') {
      this.boy.anims.stop();
      this.boy.setFlipX(false);
      this.boy.setTexture('boy_wand');
      this.boy.setDisplaySize(this.WANDPOSE_H, this.WANDPOSE_H);
    } else if (pose === 'idle') {
      this.boy.anims.stop();
      this.boy.setTexture(GameState.inventory.coin ? 'boy_coin' : 'boy_down_0');
      walkSize();
    } else {                                   // walk_down / walk_up / walk_side
      this.boy.play(pose, true);
      walkSize();
    }
  }

  _positionWand(visible) {
    if (!this.wandSprite) return;
    this.wandSprite.setVisible(visible && this.textures.exists('wand'));
    if (!visible) return;
    this.wandSprite.x = this.boy.x + this.wandHandOffset.x;
    this.wandSprite.y = this.boy.y + this.wandHandOffset.y;
    this.wandSprite.setRotation(this.aimAngle + Math.PI / 2);   // tip points at cursor
  }

  _updatePhaseFind() {
    if (this.phase !== 'find') return;
    const d = Phaser.Math.Distance.Between(this.boy.x, this.boy.y, this.coin.x, this.coin.y);
    if (d < 56) {
      GameState.inventory.coin = true;
      this.coin.setVisible(false);
      this.phase = 'found';                  // beat: show him holding it up first...
      this.boy.body.setVelocity(0, 0);
      this.boyPose = null;                   // force a re-pose into the coin frame
      this._setBoyPose('idle');
      this.time.delayedCall(900, () => {     // ...then the magician speaks
        this.phase = 'hide';
        this.dialogue.show([
          'Old Magician: Hah! You found it. Sharp eyes.',
          'Old Magician: Now let us see if you have the gift... hide it from me.',
          'Hold SPACE to raise your wand and AIM IT AWAY from the magician. Hold steady — shout LOOK and his eyes will follow it. The moment his head turns, press E to vanish the coin.'
        ], () => this.setHint('Hold SPACE · aim the wand away from him · when he LOOKS, press E'));
      });
    }
  }

  // The whole trick, as a readable state machine:
  //   watch  -> aim the wand AWAY from him and hold ~2s -> he LOOKS (away)
  //   away   -> press E to vanish; or the window closes and he turns back.
  _updateMagicianTrick(intent, dt, time) {
    const wandUp = intent.wandHeld && this.phase !== 'done';
    this.wandHoldMs = wandUp ? this.wandHoldMs + dt : 0;

    // The wand must point to the side OPPOSITE the magician (= away from him).
    this.requiredSide = Math.sign(this.boy.x - this.mentor.x) || -1;
    const wandSide = Math.sign(Math.cos(this.aimAngle));
    const aimingCorrect = wandUp && this.phase === 'hide'
      && Math.abs(Math.cos(this.aimAngle)) > this.AIM_SIDE_MIN
      && wandSide === this.requiredSide;

    if (this.hideState === 'watch') {
      // Charge while held on the correct side; any slip resets it.
      this.aimHoldMs = aimingCorrect ? Math.min(this.aimHoldMs + dt, this.LOOK_HOLD_MS) : 0;
      if (this.aimHoldMs >= this.LOOK_HOLD_MS) {        // "LOOK!" — his eyes follow the wand
        this.hideState = 'away';
        this.lookWindowUntil = time + this.LOOK_WINDOW_MS;
        this.aimHoldMs = 0;
        this._showLookBubble();
      }
    } else {                                            // 'away': the window is open
      if (time > this.lookWindowUntil || !wandUp) {     // missed it / lowered the wand
        this.hideState = 'watch';                       // his head swings back to you
        this._hideLookBubble();
      }
    }

    this._drawCone(wandUp);

    // Placeholder-box gaze (the real sprite uses L/C/R frames in _updateMentorFrame).
    const desired = (this.phase === 'hide' && this.hideState === 'away')
      ? this.aimAngle : this._angleToBoy();
    this.mentor.gazeAngle = Phaser.Math.Angle.RotateTo(this.mentor.gazeAngle, desired, 0.18);
  }

  _angleToBoy() {
    return Math.atan2(this.boy.y - this.mentorHeadY, this.boy.x - this.mentor.x);
  }

  _showLookBubble() { this.lookBubble.setVisible(true).setScale(0.6).setAlpha(1);
    this.tweens.add({ targets: this.lookBubble, scale: 1, duration: 180, ease: 'Back.out' }); }
  _hideLookBubble() { this.lookBubble.setVisible(false); }
  _positionLookBubble() {
    if (!this.lookBubble.visible) return;
    this.lookBubble.x = this.boy.x;
    this.lookBubble.y = this.boy.y - 150;
  }

  // Tells the player which way to point — only while he still needs to misdirect.
  _updateAimArrow() {
    if (this.phase !== 'hide' || this.hideState !== 'watch') return;
    const charging = this.aimHoldMs > 0;
    this.aimArrow.setText(this.requiredSide < 0
      ? (charging ? '◀ hold it' : '◀ aim here')
      : (charging ? 'hold it ▶' : 'aim here ▶'));
    this.aimArrow.setColor(charging ? '#8cff9c' : '#ffe066');
    this.aimArrow.x = this.boy.x + this.requiredSide * 96;
    this.aimArrow.y = this.boy.y - 86;
    this.aimArrow.setVisible(true);
  }

  _drawCone(active) {
    this.cone.clear();
    if (!active) return;
    const ang = this.aimAngle;
    const ox = this.boy.x + this.wandHandOffset.x;
    const oy = this.boy.y + this.wandHandOffset.y;
    const len = 210;
    const spread = Phaser.Math.DegToRad(26);
    // Beam brightens + greens as the misdirection "charges"; full while he looks away.
    const charge = this.hideState === 'away' ? 1
      : Phaser.Math.Clamp(this.aimHoldMs / this.LOOK_HOLD_MS, 0, 1);
    const tint = Phaser.Display.Color.GetColor(
      Math.round(255 + (140 - 255) * charge),
      Math.round(233 + (255 - 233) * charge),
      Math.round(168 + (156 - 168) * charge));
    this.cone.fillStyle(tint, 0.12 + charge * 0.30);
    this.cone.beginPath();
    this.cone.moveTo(ox, oy);
    this.cone.arc(ox, oy, len, ang - spread, ang + spread, false);
    this.cone.closePath();
    this.cone.fillPath();
  }

  // Soft glow strength tracks whether he can see the boy — but only during the
  // hide step (not the intro/find/done), and not while a dialogue is up.
  _updateMentorGlow(watching) {
    if (!this.mentorGlow) return;
    const on = watching && this.phase === 'hide' && !this.dialogue.isActive;
    this.mentorGlow.outerStrength = Phaser.Math.Linear(this.mentorGlow.outerStrength, on ? 4 : 0, 0.15);
  }

  // Pick the magician's gaze frame from where he's actually looking (L/C/R),
  // unless a reaction frame (caught/amazed) is currently held.
  _updateMentorFrame(time) {
    if (!this.mentorSprite || time < this.mentorReactionUntil) return;
    let key;
    if (this.phase === 'hide') {
      // During the trick the FRAME is the truth: center = eyes on you,
      // left/right = head turned to follow the wand (can't see you).
      key = this.hideState === 'away'
        ? (this.requiredSide < 0 ? 'magician_left' : 'magician_right')
        : 'magician_center';
    } else {
      const gx = Math.cos(this.mentor.gazeAngle);
      key = 'magician_center';
      if (gx < -0.35) key = 'magician_left';
      else if (gx > 0.35) key = 'magician_right';
    }
    this._setMentorFrame(key);
  }

  _reactMentor(key, until) {
    this.mentorReactionUntil = until;
    this._setMentorFrame(key);
  }

  _setMentorFrame(key) {
    if (!this.mentorSprite || this._mentorFrameKey === key || !this.textures.exists(key)) return;
    this._mentorFrameKey = key;
    this.mentorSprite.setTexture(key).setDisplaySize(157, 190);
  }

  _success() {
    this.phase = 'done';
    this.cone.clear();
    this.wandHoldMs = 0;
    this._hideLookBubble();

    this.mentorReactionUntil = Number.POSITIVE_INFINITY;   // stay amazed
    this._setMentorFrame('magician_amazed');

    GameState.markComplete('1-1');
    Save.write(GameState);

    this.dialogue.show([
      'Old Magician: ...Wait. Where did it go?!',
      'Old Magician: Hah! You sent my eyes one way and worked the other. THAT is the whole secret.',
      'Old Magician: A wand was never magic, boy. It only tells the eyes where to go. Remember that.',
      'Old Magician: Come closer to my table. Let us see if you can WATCH as well as you can deceive.'
    ], () => {
      this.setHint('');
      this.cameras.main.fadeOut(700, 0, 0, 0);
      this.cameras.main.once('camerafadeoutcomplete', () => this.scene.start('Cups'));
    });
  }
};
