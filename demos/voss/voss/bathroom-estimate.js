const bathForm = document.querySelector('#bath-form');
const bathSteps = Array.from(bathForm.querySelectorAll('.bath-step'));
const bathMeter = document.querySelector('.bath-meter');
const bathProgress = document.querySelector('#bath-progress');
const bathProgressLabel = document.querySelector('#bath-progress-label');
const bathComplete = document.querySelector('#bath-complete');
const bathName = document.querySelector('#bath-name');
const bathPhone = document.querySelector('#bath-phone');
const bathEmail = document.querySelector('#bath-email');
let bathStep = 0;
let bathProject = '';

function showBathStep(index, focusHeading = true) {
  bathStep = index;
  bathSteps.forEach((step, stepIndex) => {
    step.hidden = step.disabled = stepIndex !== index;
  });
  bathProgress.value = index + 1;
  bathProgressLabel.textContent = `Step ${index + 1} of ${bathSteps.length}`;
  if (focusHeading) bathSteps[index].querySelector('h2').focus();
}

bathSteps[0].addEventListener('click', (event) => {
  const choice = event.target.closest('.bath-option');
  if (!choice) return;
  bathProject = choice.value;
  showBathStep(1);
});

for (const back of bathForm.querySelectorAll('[data-back]')) {
  back.addEventListener('click', () => showBathStep(bathStep - 1));
}

bathForm.addEventListener('input', () => {
  bathName.setCustomValidity('');
  bathPhone.setCustomValidity('');
});

bathForm.addEventListener('submit', (event) => {
  event.preventDefault();
  if (bathStep === 1) {
    showBathStep(2);
    return;
  }
  if (bathStep !== 2) return;

  bathName.setCustomValidity(bathName.value.trim() ? '' : 'Enter your name.');
  const hasContact = bathPhone.value.trim() || bathEmail.value.trim();
  bathPhone.setCustomValidity(hasContact ? '' : 'Enter a phone number or an email address.');
  if (bathPhone.value.trim()) {
    const digits = bathPhone.value.replace(/\D/g, '');
    const validPhone = /^[+\d .()-]+$/.test(bathPhone.value) && digits.length >= 7 && digits.length <= 15;
    bathPhone.setCustomValidity(validPhone ? '' : 'Enter a valid phone number.');
  }
  if (!bathForm.reportValidity()) return;

  document.querySelector('#bath-summary-project').textContent = bathProject;
  document.querySelector('#bath-summary-zip').textContent = document.querySelector('#bath-zip').value;
  document.querySelector('#bath-summary-timeline').textContent = document.querySelector('#bath-timeline').value;
  bathForm.reset();
  bathForm.hidden = bathMeter.hidden = true;
  bathComplete.hidden = false;
  bathComplete.querySelector('h2').focus();
});

bathComplete.querySelector('.bath-restart').addEventListener('click', () => {
  bathProject = '';
  bathComplete.hidden = true;
  bathForm.hidden = bathMeter.hidden = false;
  showBathStep(0);
});

showBathStep(0, false);
