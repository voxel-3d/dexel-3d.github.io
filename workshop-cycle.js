const frame = document.querySelector('.hero-printer');
const video = frame?.querySelector('video');
const toggle = frame?.querySelector('.hero-printer-toggle');

if (video && toggle) {
  function syncButton() {
    const label = video.paused ? 'Воспроизвести видео' : 'Приостановить видео';
    toggle.setAttribute('aria-label', label);
    toggle.title = label;
    toggle.toggleAttribute('data-paused', video.paused);
  }

  toggle.addEventListener('click', () => {
    if (video.paused) video.play().catch(syncButton);
    else video.pause();
  });
  video.addEventListener('play', syncButton);
  video.addEventListener('pause', syncButton);

  function enableButton() {
    syncButton();
    toggle.hidden = false;
  }

  if (video.readyState >= HTMLMediaElement.HAVE_METADATA) enableButton();
  else video.addEventListener('loadedmetadata', enableButton, { once:true });
  video.addEventListener('error', () => { toggle.hidden = true; });

  // Starting playback explicitly keeps Chromium from suspending its
  // visibility-managed muted autoplay when the hero leaves the viewport.
  video.play().catch(syncButton);
}
