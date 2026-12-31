const methods = { mobile: 'MobileComp', si: 'SI-MobileComp' };
const captureMethod = document.getElementById('method-choice');
const captureCards = document.querySelectorAll('[data-capture]');
captureMethod.addEventListener('change', () => {
  const method = captureMethod.value;
  captureCards.forEach(card => {
    const capture = card.querySelector('.compensated');
    const description = 'Result ' + card.dataset.result + ', ' + methods[method] + ' camera capture';
    if (capture.classList.contains('capture-sprite')) {
      const sourceX = method === 'mobile' ? 696 : 370;
      capture.style.setProperty('--crop-x', (-sourceX / 321 * 100) + '%');
      capture.setAttribute('aria-label', description);
    } else {
      capture.src = 'assets/' + card.dataset.capture + '-' + method + '.jpg';
      capture.alt = description;
    }
  });
  document.getElementById('capture-method-label').textContent = methods[method];
  document.getElementById('capture-status').textContent = 'All six comparisons now show ' + methods[method] + '.';
});
document.querySelectorAll('.capture-split').forEach(slider => {
  slider.addEventListener('input', () => {
    slider.closest('.wipe').style.setProperty('--split', slider.value + '%');
    slider.setAttribute('aria-valuetext', slider.value + ' percent uncompensated');
  });
});

const contents = document.getElementById('contents');
contents.querySelector('nav').addEventListener('click', () => { contents.open = false; });
document.addEventListener('pointerdown', event => {
  if (!contents.contains(event.target)) contents.open = false;
});
contents.addEventListener('keydown', event => {
  if (event.key === 'Escape') {
    contents.open = false;
    contents.querySelector('summary').focus();
  }
});

// Respect the visitor's system motion preference.
const systemMotion = matchMedia('(prefers-reduced-motion: reduce)');
const video = document.getElementById('hero-video');
let reducedMotion = systemMotion.matches;
let userPaused = false;
let inView = false;
let automaticPause = false;

video.addEventListener('play', () => { userPaused = false; });
video.addEventListener('pause', () => {
  if (!automaticPause) userPaused = true;
  automaticPause = false;
});
function pauseAutomatically() {
  if (!video.paused) { automaticPause = true; video.pause(); }
}
function updateAutoPlayback() {
  if (!inView || document.hidden || reducedMotion) pauseAutomatically();
  else if (!userPaused) video.play().catch(() => { /* Native controls remain available if autoplay is blocked. */ });
}
function applyMotionPreference() {
  document.body.classList.toggle('reduced-motion', reducedMotion);
  updateAutoPlayback();
}
systemMotion.addEventListener('change', event => {
  reducedMotion = event.matches;
  applyMotionPreference();
});
applyMotionPreference();
const videoObserver = new IntersectionObserver(entries => {
  inView = entries[0].isIntersecting;
  updateAutoPlayback();
}, { threshold: .15 });
videoObserver.observe(video);
document.addEventListener('visibilitychange', updateAutoPlayback);

// Reveal only once; content remains visible when JavaScript is unavailable.
const revealObserver = new IntersectionObserver(entries => {
  entries.forEach(entry => {
    if (entry.isIntersecting) {
      entry.target.classList.remove('pending-reveal');
      revealObserver.unobserve(entry.target);
    }
  });
}, { threshold: .06 });
document.querySelectorAll('.reveal').forEach(element => {
  if (element.getBoundingClientRect().top > innerHeight && !reducedMotion) {
    element.classList.add('pending-reveal');
    revealObserver.observe(element);
  }
});

const uiLightbox = document.getElementById('ui-lightbox');
const uiImage = document.getElementById('ui-lightbox-image');
document.querySelectorAll('[data-ui-image]').forEach(button => {
  button.addEventListener('click', () => {
    uiImage.src = button.dataset.uiImage;
    uiImage.alt = button.querySelector('img').alt;
    document.getElementById('ui-lightbox-title').textContent = button.dataset.uiTitle;
    uiLightbox.showModal();
  });
});
document.getElementById('ui-lightbox-close').addEventListener('click', () => uiLightbox.close());
uiLightbox.addEventListener('click', event => {
  if (event.target === uiLightbox) {
    const bounds = uiLightbox.getBoundingClientRect();
    if (event.clientX < bounds.left || event.clientX > bounds.right || event.clientY < bounds.top || event.clientY > bounds.bottom) uiLightbox.close();
  }
});

// Keep the original plots readable without JavaScript. Add one target per
// paired row on desktop and one per bar when the plots are stacked.
function enableRunComparison() {
  const plots = document.querySelector('.efficiency-plots');
  const dialog = document.getElementById('run-comparison');
  if (!dialog?.showModal || !plots) return;

  const trigger = plots.querySelector('.compare-trigger');
  const a = dialog.querySelector('#run-a');
  const b = dialog.querySelector('#run-b');
  const container = dialog.querySelector('.comparison-metrics');
  const template = document.getElementById('comparison-metric');
  const runs = new Map();
  const metrics = [
    ['watts', 'Device power', value => value.toFixed(2) + ' W'],
    ['mj', 'Energy per frame', value => value >= 1000
      ? (value / 1000).toFixed(2) + ' J' : value.toFixed(1) + ' mJ'],
    ['fps', 'Frame rate', value => value.toFixed(value < 1 ? 4 : 2) + ' FPS']
  ].map(([key, title, format]) => {
    const metric = template.content.firstElementChild.cloneNode(true);
    metric.querySelector('h3').textContent = title;
    container.append(metric);
    return { key, format, rows: metric.querySelectorAll('.metric-row'), change: metric.querySelector('.metric-change') };
  });

  function changeLabel(from, to) {
    const ratio = to / from;
    // Large increases are easier to read as multiples. Keep small nonzero
    // frame rates distinct from a complete (100%) drop.
    if (ratio >= 10) return ratio.toLocaleString('en-US', { maximumFractionDigits: 1 }) + '×';
    const percent = (ratio - 1) * 100;
    return (percent > 0 ? '+' : '−') + Math.abs(percent).toFixed(ratio < .01 ? 2 : 1) + '%';
  }

  function updateComparison() {
    const pair = [runs.get(a.value), runs.get(b.value)];
    for (const [select, other] of [[a, b], [b, a]]) {
      for (const option of select.options) option.disabled = option.value === other.value;
    }
    for (const { key, format, rows, change } of metrics) {
      const values = pair.map(run => Number(run[key]));
      change.textContent = changeLabel(values[0], values[1]);
      rows.forEach((row, index) => {
        row.querySelector('strong').textContent = format(values[index]);
        row.style.setProperty('--amount', (values[index] / Math.max(...values)) * 100 + '%');
      });
    }
  }

  function openComparison(id) {
    if (id) {
      a.value = id;
      const counterpart = id.endsWith('-30') ? id.slice(0, -3) : id + '-30';
      b.value = runs.has(counterpart) ? counterpart : 'mobile';
    }
    updateComparison();
    dialog.showModal();
    dialog.scrollTop = 0;
  }

  const bars = plots.querySelectorAll('[data-run]');
  function highlight(id) {
    bars.forEach(bar => bar.classList.toggle('is-active', bar.dataset.run === id));
  }

  for (const power of plots.querySelectorAll('.power-plot [data-run]')) {
    const data = power.dataset;
    const energy = plots.querySelector('.energy-plot [data-run="' + data.run + '"]');
    const label = power.querySelector('.method-name');
    const mode = label.querySelector('small');
    const name = label.firstChild.textContent.trim() + (mode ? ' · ' + mode.textContent : '');
    runs.set(data.run, data);
    for (const select of [a, b]) select.add(new Option(name, data.run));

    const rate = document.createElement('span');
    rate.className = 'hover-fps';
    rate.textContent = (mode ? ' · ' : '') + data.fps + ' FPS';
    rate.setAttribute('aria-hidden', 'true');
    (mode || label).append(rate);

    for (const bar of [power, energy]) {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'run-action';
      button.setAttribute('aria-label', 'Compare ' + name + ', ' + data.fps + ' FPS');
      button.setAttribute('aria-haspopup', 'dialog');
      button.setAttribute('aria-controls', dialog.id);
      button.addEventListener('pointerenter', () => highlight(data.run));
      button.addEventListener('pointerleave', () => {
        if (!dialog.open && !button.matches(':focus-visible')) highlight(null);
      });
      button.addEventListener('focus', () => highlight(data.run));
      button.addEventListener('blur', () => { if (!dialog.open) highlight(null); });
      button.addEventListener('click', () => openComparison(data.run));
      bar.append(button);
    }
  }

  a.value = 'mobile';
  b.value = 'mobile-30';
  a.addEventListener('change', updateComparison);
  b.addEventListener('change', updateComparison);
  dialog.querySelector('.comparison-swap').addEventListener('click', () => {
    [a.value, b.value] = [b.value, a.value];
    updateComparison();
  });
  dialog.querySelector('.comparison-close').addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', event => { if (event.target === dialog) dialog.close(); });
  dialog.addEventListener('close', () => {
    const active = plots.querySelector('.run-action:is(:focus-visible, :hover)');
    highlight(active?.parentElement.dataset.run);
  });
  trigger.addEventListener('click', () => openComparison());
  trigger.hidden = false;
}

enableRunComparison();
