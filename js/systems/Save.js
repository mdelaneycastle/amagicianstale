// Save — localStorage persistence. Wired from day one so closing the tab never
// wipes a collection game's progress. Only the durable bits (progress + gear)
// are stored; transient run state is rebuilt per room.
window.Save = {
  KEY: 'wandmaker_save_v1',

  write(state) {
    try {
      const data = { progress: state.progress, gear: state.gear };
      localStorage.setItem(this.KEY, JSON.stringify(data));
      return true;
    } catch (e) {
      console.warn('Save failed:', e);
      return false;
    }
  },

  read() {
    try {
      const raw = localStorage.getItem(this.KEY);
      return raw ? JSON.parse(raw) : null;
    } catch (e) {
      console.warn('Save read failed:', e);
      return null;
    }
  },

  clear() {
    try { localStorage.removeItem(this.KEY); } catch (e) { /* ignore */ }
  }
};
