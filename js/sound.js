const SoundEngine = (() => {

    let enabled = true;
    let audioContext = null;

    function initialize() {
        if (!audioContext) {
            const AudioContextClass =
                window.AudioContext || window.webkitAudioContext;

            if (AudioContextClass) {
                audioContext = new AudioContextClass();
            }
        }

        if (audioContext?.state === "suspended") {
            audioContext.resume();
        }
    }

    function tone(frequency, duration, type = "sine", volume = 0.07) {
        if (!enabled) return;

        initialize();
        if (!audioContext) return;

        const oscillator = audioContext.createOscillator();
        const gain = audioContext.createGain();

        oscillator.type = type;
        oscillator.frequency.setValueAtTime(
            frequency, audioContext.currentTime
        );

        gain.gain.setValueAtTime(volume, audioContext.currentTime);
        gain.gain.exponentialRampToValueAtTime(
            0.001, audioContext.currentTime + duration
        );

        oscillator.connect(gain);
        gain.connect(audioContext.destination);

        oscillator.start();
        oscillator.stop(audioContext.currentTime + duration);
    }

    return {
        click() {
            tone(650, 0.07, "sine", 0.035);
        },

        success() {
            tone(520, 0.12);
            setTimeout(() => tone(780, 0.16), 100);
        },

        notification() {
            tone(880, 0.1);
            setTimeout(() => tone(1100, 0.12), 130);
        },

        delete() {
            tone(400, 0.12, "triangle");
            setTimeout(() => tone(240, 0.17, "triangle"), 110);
        },

        toggle() {
            enabled = !enabled;
            return enabled;
        },

        isEnabled() {
            return enabled;
        }
    };

})();