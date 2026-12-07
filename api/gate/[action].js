import { handleGate } from '../_gate.js';

export default async function handler(req, res) {
  const { status, body } = await handleGate(req.query.action, { method: req.method, headers: req.headers, body: req.body });
  res.setHeader('Cache-Control', 'no-store');
  res.status(status).json(body);
}
