function layout(title, paragraphs) {
  const body = paragraphs.map((paragraph) => `<p>${paragraph}</p>`).join("");
  return `<!doctype html><html><body style="font-family:Georgia,serif;color:#1c1917"><h1>${title}</h1>${body}</body></html>`;
}

export function buildReservationReceivedEmail(reservation) {
  const subject = `Reservation request ${reservation.referenceId}`;
  const paragraphs = [
    `Hello ${reservation.customerName},`,
    `We have received your table request for ${reservation.numberOfGuests} on ${reservation.reservationDate.toISOString().slice(0, 10)} at ${reservation.reservationTime}.`,
    "This request is pending. A table is not held until the restaurant confirms it.",
    `Reference: ${reservation.referenceId}`,
  ];
  return { subject, text: paragraphs.join("\n"), html: layout(subject, paragraphs) };
}

export function buildOrderReceivedEmail(order) {
  const subject = `Order ${order.orderNumber} received`;
  const paragraphs = [
    `Hello ${order.customerName},`,
    `Your ${order.orderType} order ${order.orderNumber} is ${order.orderStatus}.`,
    `Payment status: ${order.paymentStatus}.`,
    `Total: INR ${order.totalAmount.toFixed(2)}.`,
  ];
  return { subject, text: paragraphs.join("\n"), html: layout(subject, paragraphs) };
}

export function buildContactReceivedEmail(message) {
  const subject = `Message received: ${message.subject}`;
  const paragraphs = [
    `Hello ${message.name},`,
    "We have saved your message and the restaurant will read it from the admin desk.",
  ];
  return { subject, text: paragraphs.join("\n"), html: layout(subject, paragraphs) };
}
