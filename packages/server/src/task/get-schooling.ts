import { writeFile } from 'node:fs/promises';

import { fetchSchoolingData } from "../secure/scraper";
import { toIcs } from 'shared';

export async function fetchSchoolingTask() {
  const result = await fetchSchoolingData({
    school: 's',
    eesid: 'ff7bd9d87f0e41bca35690f86f6a3656'
  });

  const ics = await toIcs(result);

  try {
    await writeFile('./schooling.ics', ics, 'utf8');
  } catch (err) {}
}
