const helloWorld = document.getElementById('helloWorld');
const status = document.getElementById('status');
let isPlaying = false;

helloWorld.addEventListener('click', () => {
    if (!isPlaying) {
        try {
            window.Android.play();
            isPlaying = true;
            helloWorld.classList.add('playing');
            helloWorld.textContent = 'Playing...';
            status.textContent = 'Playing major scale';

            setTimeout(() => {
                isPlaying = false;
                helloWorld.classList.remove('playing');
                helloWorld.textContent = 'Click to Play';
                status.textContent = 'Ready';
            }, 4500);
        } catch (e) {
            status.textContent = 'Error: ' + e;
        }
    }
});

status.textContent = 'Ready to play';
