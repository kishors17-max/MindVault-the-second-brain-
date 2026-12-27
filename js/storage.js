const VaultStorage = {

    KEY: "mindvault_notes_v1",

    getNotes() {
        try {
            return JSON.parse(localStorage.getItem(this.KEY)) || [];
        } catch (error) {
            console.error("Could not read notes:", error);
            return [];
        }
    },

    saveNotes(notes) {
        try {
            localStorage.setItem(this.KEY, JSON.stringify(notes));
            return true;
        } catch (error) {
            console.error("Storage error:", error);
            alert("Storage is full. Export your notes or remove some content.");
            return false;
        }
    },

    saveNote(note) {
        const notes = this.getNotes();
        const index = notes.findIndex(item => item.id === note.id);

        if (index >= 0) {
            notes[index] = note;
        } else {
            notes.unshift(note);
        }

        return this.saveNotes(notes);
    },

    deleteNote(id) {
        const notes = this.getNotes().filter(note => note.id !== id);
        return this.saveNotes(notes);
    },

    getNote(id) {
        return this.getNotes().find(note => note.id === id);
    }

};