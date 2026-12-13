const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function isEmail(value) {
  return emailPattern.test(value.trim());
}

export function validateReservation(values, today) {
  const errors = {};
  if (values.name.trim().length < 2) errors.name = "Enter the name for the booking.";
  if (!isEmail(values.email)) errors.email = "Enter a valid email address.";
  const digits = values.phone.replace(/\D/g, "");
  if (digits.length < 10 || digits.length > 15) {
    errors.phone = "Enter a phone number with at least 10 digits.";
  }
  if (!values.date) errors.date = "Choose a date.";
  else if (values.date < today) errors.date = "Choose today or a future date.";
  if (!values.time) errors.time = "Choose a time.";
  else if (values.date === today) {
    const [hours, minutes] = values.time.split(":").map(Number);
    const now = new Date();
    const selected = new Date();
    selected.setHours(hours, minutes, 0, 0);
    if (selected <= now) errors.time = "Choose a later time today, or another date.";
  }
  if (!values.guests) errors.guests = "Select the number of guests.";
  if (values.notes.trim().length > 400) errors.notes = "Keep special requests under 400 characters.";
  return errors;
}

export function validateContact(values) {
  const errors = {};
  if (values.name.trim().length < 2 || values.name.trim().length > 80) errors.name = "Enter a name under 80 characters.";
  if (!isEmail(values.email)) errors.email = "Enter a valid email address.";
  if (values.subject.trim().length < 3 || values.subject.trim().length > 120) {
    errors.subject = "Add a subject between 3 and 120 characters.";
  }
  if (values.message.trim().length < 10) errors.message = "Write a message of at least a few words.";
  if (values.message.trim().length > 800) errors.message = "Keep the message under 800 characters.";
  return errors;
}

export function validateNewsletter(email) {
  if (!isEmail(email) || email.trim().length > 120) return "Enter a valid email address under 120 characters.";
  return "";
}
