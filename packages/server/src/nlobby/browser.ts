import puppeteer from "puppeteer";

export async function getEESID(data: {
    school: string,
    nextAuthSession: string
}): Promise<{ eesid: string; expires: Temporal.ZonedDateTime | null }> {
  await using browser = await puppeteer.launch({ headless: true });
  const page = await browser.newPage();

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

  await browser.setCookie(...initialCookies);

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
