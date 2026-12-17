for (const range of document.querySelectorAll('.comparison-range')) {
  const stage = range.closest('.comparison-stage');

  function updateComparison() {
    const value = range.valueAsNumber;
    stage.style.setProperty('--split', `${value}%`);
    stage.style.setProperty('--before-label', value < 15 ? '0' : '1');
    stage.style.setProperty('--after-label', value > 85 ? '0' : '1');
    range.setAttribute('aria-valuetext', `${100 - value}% after`);
  }

  range.addEventListener('input', updateComparison);
  updateComparison();
}
