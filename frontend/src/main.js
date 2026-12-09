import './style.css';

const form = document.querySelector('#feedback-form');
const messageInput = document.querySelector('#message');
const count = document.querySelector('#character-count');
const status = document.querySelector('#form-status');
const submitButton = document.querySelector('#submit-button');
let pendingSubmissionId;

messageInput.addEventListener('input', () => {
  count.textContent = `${messageInput.value.length} / 3000`;
});

form.addEventListener('submit', async (event) => {
  event.preventDefault();
  if (!form.reportValidity()) return;

  const apiUrl = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/+$/, '');

  pendingSubmissionId ||= crypto.randomUUID();
  submitButton.disabled = true;
  status.textContent = 'Sending your feedback…';
  status.className = 'form-status';

  try {
    const response = await fetch(`${apiUrl}/api/feedback`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Idempotency-Key': pendingSubmissionId,
      },
      body: JSON.stringify({
        subject: form.elements.subject.value,
        contactEmail: form.elements.contactEmail.value,
        message: messageInput.value,
        website: form.elements.website.value,
      }),
    });
    const result = await response.json();
    if (!response.ok) throw new Error(result.error || 'Your feedback could not be sent.');

    form.reset();
    count.textContent = '0 / 3000';
    pendingSubmissionId = undefined;
    status.textContent = 'Thank you. Your feedback has been received for review.';
    status.className = 'form-status success';
  } catch (error) {
    status.textContent = error instanceof TypeError && error.message === 'Failed to fetch'
      ? 'Connection interrupted. Your feedback may already have been received; wait a moment before retrying.'
      : error.message || 'The service is temporarily unavailable. Please try again.';
    status.className = 'form-status error';
  } finally {
    submitButton.disabled = false;
  }
});
