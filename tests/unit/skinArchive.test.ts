import { describe, it, expect, beforeEach, vi } from 'vitest';

let versions: unknown;
let urls: string[];

vi.mock('@altterisk/game-hub/archive', () => ({
  cacheArchive: vi.fn(),
  loadArchive: async (_name: string, urlsFor: () => Promise<string[]>) => {
    urls = await urlsFor();
    return new Map();
  },
}));

const load = async (base: string, skin: string) => {
  vi.stubEnv('NEXT_PUBLIC_SKIN_ARCHIVE_BASE', base);
  await (await import('@/lib/skinArchive')).loadSkinArchive(skin);
  return urls;
};

beforeEach(() => {
  versions = { a_ns1: '0123456789' };
  vi.stubEnv('NEXT_PUBLIC_DATA_SOURCE', '');
  vi.stubEnv('NEXT_PUBLIC_R2_PUBLIC_URL', 'https://r2.test');
  vi.stubGlobal('fetch', vi.fn(async () => (versions
    ? { ok: true, status: 200, json: async () => versions }
    : { ok: false, status: 404, json: async () => null })));
  vi.resetModules();
});

describe('loadSkinArchive', () => {
  it('puts the archive version in the URL', async () => {
    expect(await load('https://r2.test/skins/', 'a_ns1')).toEqual(['https://r2.test/skins/a_ns1.tar.br?v=0123456789']);
  });

  it('uses the plain URL for an archive the version list does not have', async () => {
    expect(await load('https://r2.test/skins', 'b_ns1')).toEqual(['https://r2.test/skins/b_ns1.tar.br']);
  });

  it('uses the plain URL when the version list cannot be read', async () => {
    versions = null;
    expect(await load('https://r2.test/skins', 'a_ns1')).toEqual(['https://r2.test/skins/a_ns1.tar.br']);
  });

  it('does not ask for versions when archives come from the local server', async () => {
    expect(await load('/api/local-skin', 'a_ns1')).toEqual(['/api/local-skin/a_ns1.tar.br']);
    expect(fetch).not.toHaveBeenCalled();
  });
});
