import { buildContactReceivedEmail, buildOrderReceivedEmail, buildReservationReceivedEmail } from "./emailTemplates.js";
import { logger } from "./logger.js";

function record(template) {
  logger.info("email.not_sent", { subject: template.subject, reason: "No email provider is configured" });
  return { delivered: false, reason: "Email delivery is not configured" };
}

export function prepareReservationEmail(reservation) {
  return record(buildReservationReceivedEmail(reservation));
}

export function prepareOrderEmail(order) {
  return record(buildOrderReceivedEmail(order));
}

export function prepareContactEmail(message) {
  return record(buildContactReceivedEmail(message));
}
