import { blobStore, handleSettings } from '../_settings.js';

export default async function handler(req, res) {
  const { status, body } = await handleSettings(req.query.action, { method: req.method, headers: req.headers, body: req.body }, blobStore());
  res.setHeader('Cache-Control', 'no-store');
  res.status(status).json(body);
}
