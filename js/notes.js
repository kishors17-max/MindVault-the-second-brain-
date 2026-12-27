const NotesManager = (() => {

    const $ = selector => document.querySelector(selector);

    let editingId = null;

    // ALLOWED EDITOR FORMATTING
    function cleanHTML(html) {

        const parser = new DOMParser();
        const documentCopy = parser.parseFromString(html, "text/html");

        const allowed = [
            "B", "STRONG", "I", "EM", "U",
            "P", "BR", "UL", "OL", "LI", "H3"
        ];

        function cleanNode(node) {

            [...node.childNodes].forEach(child => {

                if (child.nodeType === Node.ELEMENT_NODE) {

                    cleanNode(child);

                    if (!allowed.includes(child.tagName)) {
                        child.replaceWith(...child.childNodes);
                    } else {
                        [...child.attributes].forEach(attribute => {
                            child.removeAttribute(attribute.name);
                        });
                    }

                } else if (child.nodeType !== Node.TEXT_NODE) {
                    child.remove();
                }

            });

        }

        cleanNode(documentCopy.body);

        return documentCopy.body.innerHTML;
    }

    // TEXT PREVIEW
    function getPlainText(html) {

        const parser = new DOMParser();
        const doc = parser.parseFromString(html, "text/html");

        return doc.body.textContent || "";

    }

    // OPEN EDITOR
    function openEditor(note = null) {

        editingId = note ? note.id : null;

        $("#editorHeading").textContent =
            note ? "Edit Knowledge" : "Create New Note";

        $("#noteTitle").value = note?.title || "";
        $("#noteCategory").value = note?.category || "Programming";
        $("#noteTags").value = note?.tags?.join(", ") || "";
        $("#noteContent").innerHTML = note?.content || "";

        $("#noteModal").classList.add("active");

        setTimeout(() => $("#noteTitle").focus(), 100);

    }

    // CLOSE EDITOR
    function closeEditor() {

        $("#noteModal").classList.remove("active");
        $("#noteForm").reset();
        $("#noteContent").innerHTML = "";

        editingId = null;

    }

    // CREATE OR UPDATE
    function handleSubmit(event) {

        event.preventDefault();

        const title = $("#noteTitle").value.trim();
        const content = cleanHTML($("#noteContent").innerHTML);

        if (!title) {
            $("#noteTitle").focus();
            return;
        }

        if (!getPlainText(content).trim()) {
            showToast("Please enter some note content.");
            return;
        }

        const previous = editingId
            ? VaultStorage.getNote(editingId)
            : null;

        const now = new Date().toISOString();

        const note = {
            id: editingId || crypto.randomUUID(),
            title,
            category: $("#noteCategory").value,
            tags: $("#noteTags").value
                .split(",")
                .map(tag => tag.trim())
                .filter(Boolean)
                .slice(0, 10),
            content,
            createdAt: previous?.createdAt || now,
            updatedAt: now
        };

        if (VaultStorage.saveNote(note)) {

            closeEditor();
            render();

            if (typeof SoundEngine !== "undefined") {
                SoundEngine.success();
            }

            showToast(previous ? "Knowledge updated!" : "Note saved successfully!");

        }

    }

    // SAFE HTML DISPLAY
    function escapeHTML(value) {

        return String(value).replace(/[&<>"']/g, character => ({
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#39;"
        })[character]);

    }

    // DISPLAY NOTE CARDS
    function render() {

        const grid = $("#vaultGrid");
        if (!grid) return;

        const search = $("#noteSearch").value.toLowerCase().trim();
        const category = $("#categoryFilter").value;
        const sort = $("#sortNotes").value;

        let notes = VaultStorage.getNotes();

        notes = notes.filter(note => {

            const matchesSearch = [
                note.title,
                getPlainText(note.content),
                note.category,
                ...(note.tags || [])
            ].join(" ").toLowerCase().includes(search);

            const matchesCategory =
                category === "all" || note.category === category;

            return matchesSearch && matchesCategory;

        });

        if (sort === "newest") {
            notes.sort((a, b) =>
                new Date(b.updatedAt) - new Date(a.updatedAt));
        }

        if (sort === "oldest") {
            notes.sort((a, b) =>
                new Date(a.updatedAt) - new Date(b.updatedAt));
        }

        if (sort === "az") {
            notes.sort((a, b) =>
                a.title.localeCompare(b.title));
        }

        $("#vaultNoteCount").textContent = notes.length;

        const allNotes = VaultStorage.getNotes();

        const categories = new Set(
            allNotes.map(note => note.category)
        );

        $("#vaultCategoryCount").textContent =
            categories.size + " Categories";

        if (!notes.length) {

            grid.innerHTML = `
                <div class="vault-empty">
                    <h3>No knowledge found</h3>
                    <p>Try another search or create a new note.</p>
                    <button class="primary-button" id="emptyVaultButton">
                        + Create Note
                    </button>
                </div>
            `;

            $("#emptyVaultButton").addEventListener("click", () => openEditor());

            return;
        }

        grid.innerHTML = notes.map(note => {

            const tags = (note.tags || [])
                .map(tag => `<span class="note-tag">#${escapeHTML(tag)}</span>`)
                .join("");

            const preview = escapeHTML(
                getPlainText(note.content).slice(0, 130)
            );

            const date = new Date(note.updatedAt)
                .toLocaleDateString();

            return `
                <article class="note-card" data-id="${escapeHTML(note.id)}">

                    <div class="note-card-top">
                        <span class="note-category">
                            ${escapeHTML(note.category)}
                        </span>
                        <span>✧</span>
                    </div>

                    <h3>${escapeHTML(note.title)}</h3>

                    <p class="note-preview">${preview}</p>

                    <div class="note-tags">
                        ${tags}
                    </div>

                    <div class="note-card-footer">

                        <span>${date}</span>

                        <div class="note-actions">
                            <button data-action="edit" data-id="${escapeHTML(note.id)}">
                                Edit
                            </button>

                            <button data-action="delete" data-id="${escapeHTML(note.id)}">
                                Delete
                            </button>
                        </div>

                    </div>

                </article>
            `;

        }).join("");

        grid.querySelectorAll("[data-action='edit']").forEach(button => {

            button.addEventListener("click", () => {

                const note = VaultStorage.getNote(button.dataset.id);

                if (note) openEditor(note);

            });

        });

        grid.querySelectorAll("[data-action='delete']").forEach(button => {

            button.addEventListener("click", () => {

                const id = button.dataset.id;

                if (!confirm("Are you sure you want to delete this note?")) {
                    return;
                }

                if (VaultStorage.deleteNote(id)) {

                    render();

                    if (typeof SoundEngine !== "undefined") {
                        SoundEngine.delete();
                    }

                    showToast("Note deleted successfully.");

                }

            });

        });

        updateDashboard();

    }

    // UPDATE DASHBOARD STATISTICS
    function updateDashboard() {

        const notes = VaultStorage.getNotes();

        $("#totalNotes").textContent = notes.length;
        $("#noteCount").textContent = notes.length;

        $("#recentNotes").innerHTML = notes.length
            ? notes.slice(0, 4).map(note => `
                <div class="recent-note-row">
                    <div class="recent-note-icon">✧</div>
                    <div>
                        <strong>${escapeHTML(note.title)}</strong>
                        <small>${escapeHTML(note.category)}</small>
                    </div>
                    <span>${new Date(note.updatedAt).toLocaleDateString()}</span>
                </div>
            `).join("")
            : `
                <div class="empty-state">
                    <div class="empty-icon">✧</div>
                    <h3>Your knowledge journey starts here.</h3>
                    <p>Create your first note and build your digital brain.</p>
                    <button class="primary-button" id="emptyCreateButton">
                        Create your first note
                    </button>
                </div>
            `;

        const emptyButton = $("#emptyCreateButton");

        if (emptyButton) {
            emptyButton.addEventListener("click", () => openEditor());
        }

    }

    // SHARED HELPERS
    function showToast(message) {

        const toast = $("#toast");

        toast.textContent = message;
        toast.classList.add("show");

        clearTimeout(window.mindVaultToast);

        window.mindVaultToast = setTimeout(() => {
            toast.classList.remove("show");
        }, 2500);

    }

    // RICH TEXT TOOLBAR
    function setupToolbar() {

        document.querySelectorAll(".editor-toolbar button")
            .forEach(button => {

                button.addEventListener("click", () => {

                    const command = button.dataset.command;
                    const value = button.dataset.value || null;

                    $("#noteContent").focus();

                    document.execCommand(command, false, value);

                });

            });

    }

    // INITIALIZE
    function init() {

        $("#noteForm").addEventListener("submit", handleSubmit);

        $("#vaultNewNote").addEventListener("click", () => openEditor());

        $("#newNoteButton").addEventListener("click", () => openEditor());

        $("#emptyCreateButton").addEventListener("click", () => openEditor());

        $("#actionNote").addEventListener("click", () => openEditor());

        $("#closeNoteModal").addEventListener("click", closeEditor);

        $("#noteModal").addEventListener("click", event => {

            if (event.target.id === "noteModal") {
                closeEditor();
            }

        });

        $("#noteSearch").addEventListener("input", render);

        $("#categoryFilter").addEventListener("change", render);

        $("#sortNotes").addEventListener("change", render);

        $("#viewAllNotes").addEventListener("click", () => {
            window.showPage("notes");
        });

        $("#brainDumpButton").addEventListener("click", () => {
            openEditor();
        });

        $("#actionDump").addEventListener("click", () => {
            openEditor();
        });

        setupToolbar();

        render();

    }

    return {
        init,
        render,
        openEditor
    };

})();