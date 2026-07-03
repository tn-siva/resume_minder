import { chromium, type Browser } from 'playwright';

// Launch one headless Chromium and reuse it across requests.
let browserPromise: Promise<Browser> | null = null;

async function getBrowser(): Promise<Browser> {
  if (!browserPromise) {
    browserPromise = chromium.launch().catch((e) => {
      browserPromise = null; // allow a retry on the next request
      console.error(`[pdf] Chromium launch failed: ${e?.message ?? e}`);
      if (/executable doesn't exist|playwright install/i.test(String(e?.message))) {
        console.error('[pdf] hint: run `npx playwright install chromium`');
      }
      throw e;
    });
  }
  return browserPromise;
}

export async function htmlToPdf(html: string): Promise<Buffer> {
  const browser = await getBrowser();
  const page = await browser.newPage();
  try {
    // HTML is fully self-contained (inline CSS, system fonts) — 'load' is enough.
    await page.setContent(html, { waitUntil: 'load' });
    return await page.pdf({ printBackground: true, preferCSSPageSize: true });
  } finally {
    await page.close();
  }
}

export async function closeBrowser(): Promise<void> {
  const p = browserPromise;
  browserPromise = null;
  if (p) {
    const b = await p.catch(() => null);
    if (b) await b.close();
  }
}
