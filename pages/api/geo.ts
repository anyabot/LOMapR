import { getCloudflareContext } from '@opennextjs/cloudflare';
import type { NextApiRequest, NextApiResponse } from 'next';

// The visitor's country (two letters) from Cloudflare's request data, for the first-visit server default (Korea → KR).
// Nothing is stored or logged; the answer is private to the browser and never cached on the way.
export default function handler(req: NextApiRequest, res: NextApiResponse) {
  res.setHeader('Cache-Control', 'private, no-store');
  if (req.method !== 'GET') {
    res.status(405).end();
    return;
  }
  let country: string | null = null;
  try {
    const cf = getCloudflareContext().cf as { country?: string } | undefined;
    country = cf?.country ?? null;
  } catch {
    // outside the Worker (next dev): no country
  }
  if (!country) {
    const header = req.headers['cf-ipcountry'];
    country = (Array.isArray(header) ? header[0] : header) ?? null;
  }
  res.status(200).json({ country: country && /^[A-Z]{2}$/.test(country) ? country : null });
}
