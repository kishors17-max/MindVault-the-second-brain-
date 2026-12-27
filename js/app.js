document.addEventListener("DOMContentLoaded", () => {

    const $ = selector => document.querySelector(selector);

    // GLOBAL TOAST
    window.showToast = function(message) {

        const toast = $("#toast");

        toast.textContent = message;
        toast.classList.add("show");

        clearTimeout(window.mindVaultToast);

        window.mindVaultToast = setTimeout(() => {
            toast.classList.remove("show");
        }, 2500);

    };

    // PAGE NAVIGATION
    window.showPage = function(page) {

        const dashboard = $(".dashboard");
        const notesPage = $("#notesPage");

        dashboard.hidden = page !== "dashboard";
        notesPage.hidden = page !== "notes";

        document.querySelectorAll(".nav-item[data-page]")
            .forEach(button => {

                button.classList.toggle(
                    "active",
                    button.dataset.page === page
                );

            });

        if (page === "notes") {
            NotesManager.render();
        }

        if (page !== "dashboard" && page !== "notes") {
            showToast(page.replace("-", " ") + " module is coming next!");
            return;
        }

        SoundEngine.click();

    };

    document.querySelectorAll(".nav-item[data-page]")
        .forEach(button => {

            button.addEventListener("click", () => {
                showPage(button.dataset.page);
            });

        });

    // DASHBOARD DATE
    function updateDate() {

        $("#currentDate").textContent =
            new Date().toLocaleDateString("en-US", {
                weekday: "long",
                month: "long",
                day: "numeric",
                year: "numeric"
            }).toUpperCase();

    }

    updateDate();

    // SOUND SWITCH
    $("#soundToggle").addEventListener("click", () => {

        const enabled = SoundEngine.toggle();

        $("#soundIcon").textContent = enabled ? "♫" : "🔇";

        if (enabled) {
            SoundEngine.success();
            showToast("Sound effects enabled");
        } else {
            showToast("Sound effects disabled");
        }

    });

    // THEME SWITCH
    $("#themeToggle").addEventListener("click", () => {

        document.body.classList.toggle("light-theme");

        const light = document.body.classList.contains("light-theme");

        localStorage.setItem("mindvault_theme", light ? "light" : "dark");

        SoundEngine.click();

        showToast(light ? "Light theme enabled" : "Dark theme enabled");

    });

    // RESTORE THEME
    if (localStorage.getItem("mindvault_theme") === "light") {
        document.body.classList.add("light-theme");
    }

    // GLOBAL BUTTON SOUNDS
    document.addEventListener("click", event => {

        const button = event.target.closest("button");

        if (!button || button.id === "soundToggle") return;

        if (button.id === "themeToggle") return;

        if (button.classList.contains("editor-toolbar")) return;

        if (button.closest(".editor-toolbar")) return;

        SoundEngine.click();

    });

    // FOCUS TIMER
    let seconds = 0;
    let interval = null;
    let running = false;

    const focusButton = $("#focusButton");

    function updateTimer() {

        const minutes = Math.floor(seconds / 60);
        const remaining = seconds % 60;

        $("#focusMinutes").textContent =
            String(minutes).padStart(2, "0") + ":" +
            String(remaining).padStart(2, "0");

    }

    focusButton.addEventListener("click", () => {

        if (!running) {

            running = true;

            focusButton.textContent = "Ⅱ Pause Focus";

            interval = setInterval(() => {

                seconds++;
                updateTimer();

            }, 1000);

            SoundEngine.success();
            showToast("Focus session started!");

        } else {

            running = false;

            clearInterval(interval);

            focusButton.textContent = "▶ Resume Focus";

            showToast("Focus session paused");

        }

    });

    // INITIALIZE NOTES
    NotesManager.init();

    updateTimer();

    console.log("MindVault successfully initialized.");

});