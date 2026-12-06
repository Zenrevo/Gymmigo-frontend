import { afterEach, describe, expect, test, vi } from 'vitest';

vi.mock('../../../utils/api', () => ({
  default: { post: vi.fn() },
  API_URL: 'http://api.test',
  authRequestHeaders: () => ({}),
  getApiErrorMessage: () => 'x',
  refreshSession: vi.fn(),
  REFRESH_NETWORK_ERROR: 'network',
}));
import api from '../../../utils/api';
import { sendChat } from '../../../api/ai';
import { plainTitle } from '../../../lib/migo/markdownBlocks';
import { migoChangedLogs } from '../today';

const sse = (frames: object[]) =>
  new Response(new ReadableStream({ start(c) { frames.forEach(f => c.enqueue(new TextEncoder().encode(`data: ${JSON.stringify(f)}\n\n`))); c.close(); } }), { status: 200 });

afterEach(() => vi.unstubAllGlobals());

describe('Migo logging in chat (web)', () => {
  test('refresh only when Migo changed logs', () => {
    expect(migoChangedLogs(['logs'])).toBe(true);
    expect(migoChangedLogs([])).toBe(false);
    expect(migoChangedLogs(undefined)).toBe(false);
  });

  test('the stream reports what Migo changed', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => sse([{ type: 'content', content: 'Logged: swim for 30 min.' }, { type: 'changed', changed: ['logs'] }, { type: 'done', done: true }])));
    const res = await sendChat([{ role: 'user', content: 'log a 30 min swim' }]);
    expect(res.text).toContain('Logged');
    expect(res.changed).toEqual(['logs']);
  });

  test('the non-streaming fallback keeps changed too', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response('', { status: 500 })));
    vi.mocked(api.post).mockResolvedValueOnce({ data: { success: true, data: { message: 'Logged', changed: ['logs'] } } });
    expect((await sendChat([{ role: 'user', content: 'log it' }])).changed).toEqual(['logs']);
  });

  test('a Markdown table header is never a plan title', () => {
    expect(plainTitle('| Meal | Items | Kcal | Protein |')).toBeNull();
  });
});
