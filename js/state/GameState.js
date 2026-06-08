// GameState — single source of truth for progress + gear.
// Kept tiny and serializable so Save.write/read can persist it verbatim.
//
// `gear` holds the CURRENT version of each outfit piece. The boy starts with a
// full kit of broken/improvised gear; each world upgrades one piece. Rendering
// the held item from this slot means the eventual stick -> wand swap is a
// one-value change, not new code.
window.GameState = {
  progress: {
    world: 1,
    room: 1,
    completedRooms: []   // e.g. '1-1'
  },

  gear: {
    wand:   'stick',     // -> 'wand'   (World 1 reward, awarded in Room 4)
    hat:    'broken',    // -> 'tophat'
    cloak:  'towel',     // -> 'cape'
    cards:  'taped',     // -> 'deck'
    gloves: 'garden',    // -> 'silk'
    rabbit: 'sock'       // -> 'rabbit'
  },

  // Transient run state (not necessarily persisted). Reset per room as needed.
  inventory: {
    coin: false
  },

  hasCompleted(roomId) {
    return this.progress.completedRooms.includes(roomId);
  },

  markComplete(roomId) {
    if (!this.progress.completedRooms.includes(roomId)) {
      this.progress.completedRooms.push(roomId);
    }
  }
};
