import { lookup } from "node:dns/promises";
import puppeteer from "puppeteer";

async function connectBrowser(endpoint: string) {
  const url = new URL(endpoint);
  // Chromium's DevTools endpoint accepts an IP address or localhost in the Host header.
  const { address, family } = await lookup(url.hostname.replace(/^\[|\]$/g, ""));
  url.hostname = family === 6 ? `[${address}]` : address;
  return puppeteer.connect({ browserURL: url.href });
}

export async function getEESID(data: {
    school: string,
    nextAuthSession: string
}): Promise<{ eesid: string; expires: Temporal.ZonedDateTime | null }> {
  const endpoint = process.env.CHROMIUM_URL;
  await using browser = endpoint
    ? await connectBrowser(endpoint)
    : await puppeteer.launch({ headless: true });
  await using context = await browser.createBrowserContext();
  const page = await context.newPage();

  const initialCookies = [
    {
      name: '__Secure-next-auth.session-token',
      value: data.nextAuthSession,
      domain: 'nlobby.nnn.ed.jp',
      path: '/',
      httpOnly: true,
      secure: true,
    },
  ];

  await context.setCookie(...initialCookies);

  let eesid = '';
  let expiresTemporal: Temporal.ZonedDateTime | null = null;

  page.on('response', (response) => {
    const url = response.url();

    if (url.includes('/mypage/nlobby_my_page_cooperation/auth')) {
      const headers = response.headers();

      if (headers['set-cookie']) {
        const setCookieHeader = headers['set-cookie'];

        const eesidMatch = setCookieHeader.match(/eesid=([^;]+)/i);
        if (eesidMatch) {
          eesid = eesidMatch[1];
        }

        const expiresMatch = setCookieHeader.match(/Expires=([^;]+)/i);
        if (expiresMatch) {
          const epochMs = Date.parse(expiresMatch[1]);
          if (!Number.isNaN(epochMs)) {
            expiresTemporal = Temporal.Instant.fromEpochMilliseconds(epochMs)
              .toZonedDateTimeISO('Asia/Tokyo');
          }
        }
      }
    }
  });

  await page.goto(`https://${data.school}-secure.nnn.ed.jp/mypage/schooling/top`, {
    waitUntil: 'networkidle2',
  });

  return {
    eesid: eesid,
    expires: expiresTemporal,
  };
}
