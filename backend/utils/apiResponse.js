export function sendSuccess(res, message, data, status = 200) {
  const body = { success: true, message };
  if (data !== undefined) body.data = data;
  return res.status(status).json(body);
}
