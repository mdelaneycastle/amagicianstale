// TouchControls — on-screen controls for phones, drawn fixed to the screen and
// feeding the SAME neutral intent the keyboard does (see InputManager). Builds
// nothing on non-touch devices, so desktop keyboard/mouse is untouched.
//
// Per scene, opts pick which controls to show:
//   { joystick:true, buttons:true }  → Room 1 (move + wand-hold + cast)
//   { }                              → Cups (tap-only: dialogue advances on tap)
//
// State read by InputManager.getIntent():
//   move {x,y}   continuous move vector (-1..1, len<=1)
//   wandHeld     bool — wand button held
//   castEdge     edge — cast tapped this frame (cleared by flushEdges)
//   tapEdge      edge — screen tapped anywhere (advances dialogue)
window.TouchControls = class {
  constructor(scene, opts = {}) {
    this.scene = scene;
    this.active = !!(scene.sys.game.device.input.touch || navigator.maxTouchPoints > 0);
    this.move = { x: 0, y: 0 };
    this.wandHeld = false;
    this.castEdge = false;
    this.tapEdge = false;
    this._stickId = null;
    this._wandId = null;
    this._objs = [];
    if (!this.active) return;

    const W = scene.scale.width, H = scene.scale.height, D = 2000;

    // Any tap → an edge for advancing dialogue (works in every scene).
    scene.input.on('pointerdown', () => { this.tapEdge = true; });

    if (opts.joystick) this._buildJoystick(W, H, D);
    if (opts.buttons) this._buildButtons(W, H, D);

    // Hide controls (and go neutral) while dialogue is up so they don't sit on
    // top of the text box. tapEdge still advances it.
    scene.events.on('update', this._tick, this);
    scene.events.once('shutdown', () => scene.events.off('update', this._tick, this));
  }

  _buildJoystick(W, H, D) {
    const s = this.scene;
    const bx = 118, by = H - 110, R = 70;
    this._stick = { x: bx, y: by, R };
    this.jBase = s.add.circle(bx, by, R, 0xffffff, 0.10)
      .setStrokeStyle(3, 0xffffff, 0.35).setScrollFactor(0).setDepth(D);
    this.jThumb = s.add.circle(bx, by, 34, 0xffffff, 0.30)
      .setStrokeStyle(2, 0xffffff, 0.6).setScrollFactor(0).setDepth(D + 1);
    this._objs.push(this.jBase, this.jThumb);

    s.input.on('pointerdown', (p) => {
      if (this._stickId === null && p.x < W * 0.5) { this._stickId = p.id; this._moveStick(p); }
    });
    s.input.on('pointermove', (p) => { if (p.id === this._stickId) this._moveStick(p); });
    const release = (p) => { if (p.id === this._stickId) this._releaseStick(); };
    s.input.on('pointerup', release);
    s.input.on('pointerupoutside', release);
  }

  _moveStick(p) {
    const b = this._stick;
    const a = Math.atan2(p.y - b.y, p.x - b.x);
    const len = Math.min(Math.hypot(p.x - b.x, p.y - b.y), b.R);
    this.jThumb.setPosition(b.x + Math.cos(a) * len, b.y + Math.sin(a) * len);
    const m = len > 6 ? len / b.R : 0;
    this.move.x = Math.cos(a) * m;
    this.move.y = Math.sin(a) * m;
  }

  _releaseStick() {
    this._stickId = null;
    this.move.x = 0; this.move.y = 0;
    if (this.jThumb) this.jThumb.setPosition(this._stick.x, this._stick.y);
  }

  _buildButtons(W, H, D) {
    const s = this.scene;
    // Wand (hold to raise + auto-aim away)
    const wx = W - 152, wy = H - 104, wr = 52;
    this.wandBtn = s.add.circle(wx, wy, wr, 0x6a4cff, 0.28)
      .setStrokeStyle(3, 0xb9a8ff, 0.7).setScrollFactor(0).setDepth(D).setInteractive();
    this.wandLbl = s.add.text(wx, wy, '✦', { fontFamily: 'Georgia, serif', fontSize: '34px', color: '#ffffff' })
      .setOrigin(0.5).setScrollFactor(0).setDepth(D + 1);
    const wandOn = (p) => { this.wandHeld = true; this._wandId = p.id; this.wandBtn.setFillStyle(0x6a4cff, 0.55); };
    const wandOff = () => { this.wandHeld = false; this._wandId = null; this.wandBtn.setFillStyle(0x6a4cff, 0.28); };
    this.wandBtn.on('pointerdown', wandOn);
    this.wandBtn.on('pointerup', wandOff);
    this.wandBtn.on('pointerout', wandOff);
    s.input.on('pointerup', (p) => { if (p.id === this._wandId) wandOff(); });
    s.input.on('pointerupoutside', (p) => { if (p.id === this._wandId) wandOff(); });

    // Cast (edge)
    const cx = W - 66, cy = H - 156, cr = 44;
    this.castBtn = s.add.circle(cx, cy, cr, 0xffcf4d, 0.30)
      .setStrokeStyle(3, 0xffe9a8, 0.85).setScrollFactor(0).setDepth(D).setInteractive();
    this.castLbl = s.add.text(cx, cy, 'Cast', { fontFamily: 'Georgia, serif', fontSize: '18px', color: '#3a2a08' })
      .setOrigin(0.5).setScrollFactor(0).setDepth(D + 1);
    this.castBtn.on('pointerdown', () => {
      this.castEdge = true;
      this.castBtn.setFillStyle(0xffcf4d, 0.65);
      s.time.delayedCall(120, () => this.castBtn && this.castBtn.setFillStyle(0xffcf4d, 0.30));
    });

    this._objs.push(this.wandBtn, this.wandLbl, this.castBtn, this.castLbl);
  }

  _tick() {
    const hide = this.scene.dialogue && this.scene.dialogue.isActive;
    this._objs.forEach(o => o.setVisible(!hide));
    if (hide) { this.move.x = 0; this.move.y = 0; this.wandHeld = false; this._releaseStick(); }
  }

  // Called once per frame by InputManager after it reads the edges.
  flushEdges() { this.castEdge = false; this.tapEdge = false; }
};
