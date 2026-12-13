function write(level, message, meta) {
  if (process.env.NODE_ENV === "test" && level === "info") return;
  const entry = {
    time: new Date().toISOString(),
    level,
    message,
  };
  if (meta && Object.keys(meta).length) entry.meta = meta;
  const line = JSON.stringify(entry);
  if (level === "error") console.error(line);
  else console.log(line);
}

export const logger = {
  info(message, meta) {
    write("info", message, meta);
  },
  warn(message, meta) {
    write("warn", message, meta);
  },
  error(message, meta) {
    write("error", message, meta);
  },
};
