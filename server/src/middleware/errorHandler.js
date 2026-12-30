export function errorHandler(err, req, res, next) {
  if (err.name === 'ZodError') return res.status(400).json({ error: 'Validation failed', details: err.flatten() });
  if (err.code === 11000) return res.status(409).json({ error: 'Duplicate record' });
  if (err.name === 'CastError') return res.status(400).json({ error: 'Invalid id' });
  if (err.status) return res.status(err.status).json({ error: err.message });
  console.error(err);
  res.status(500).json({ error: 'Internal server error' });
}
