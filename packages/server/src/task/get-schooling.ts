import { writeFile } from 'node:fs/promises';

import { fetchSchoolingData } from "../secure/scraper";
import { toIcs } from 'shared';

export async function fetchSchoolingTask() {
  const result = await fetchSchoolingData({
    school: 's',
    eesid: ''
  });

  const ics = await toIcs(result);

  try {
    await writeFile('./schooling.ics', ics, 'utf8');
  } catch (err) {}
}
