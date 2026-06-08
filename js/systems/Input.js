// InputManager — abstracts raw keys behind a neutral "intent" object so game
// logic never references a specific key. Touch controls (joystick + buttons)
// can later write into the SAME intent shape without changing any scene code.
//
// Intent fields:
//   moveX, moveY      : normalized direction (-1..1), length <= 1
//   wandHeld          : is the wand button held (continuous)        [SPACE]
//   interactPressed   : edge — the "secret move" / vanish this frame [E]
//   confirmPressed    : edge — advance dialogue / confirm            [E or SPACE]
//
// getIntent() MUST be called exactly once per frame (it consumes JustDown
// edges). The scene calls it at the top of update() and passes the result to
// whichever system is active (dialogue or gameplay) so edges are never
// double-consumed.
window.InputManager = class {
  constructor(scene) {
    this.scene = scene;                 // so getIntent can read scene.touch (if any)
    const kb = scene.input.keyboard;
    this.keys = kb.addKeys({
      up: 'W', down: 'S', left: 'A', right: 'D',
      wand: 'SPACE', interact: 'E'
    });
    this.cursors = kb.createCursorKeys();
  }

  getIntent() {
    const k = this.keys, c = this.cursors;
    const t = this.scene.touch;         // TouchControls, or undefined on no-touch scenes

    let mx = 0, my = 0;
    if (k.left.isDown  || c.left.isDown)  mx -= 1;
    if (k.right.isDown || c.right.isDown) mx += 1;
    if (k.up.isDown    || c.up.isDown)    my -= 1;
    if (k.down.isDown  || c.down.isDown)  my += 1;
    const len = Math.hypot(mx, my);
    if (len > 0) { mx /= len; my /= len; }
    // Keyboard wins; touch joystick fills in when no keys are held.
    if (mx === 0 && my === 0 && t && t.active) { mx = t.move.x; my = t.move.y; }

    const interactEdge = Phaser.Input.Keyboard.JustDown(k.interact);
    const spaceEdge    = Phaser.Input.Keyboard.JustDown(k.wand);

    const intent = {
      moveX: mx,
      moveY: my,
      wandHeld: k.wand.isDown || !!(t && t.wandHeld),
      interactPressed: interactEdge || !!(t && t.castEdge),
      confirmPressed: interactEdge || spaceEdge || !!(t && (t.tapEdge || t.castEdge))
    };
    if (t) t.flushEdges();              // single per-frame consumer clears the edges
    return intent;
  }
};
