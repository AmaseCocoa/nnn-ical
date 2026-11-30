import type { Config } from "../config";
import type { CardData } from "shared"
import { listSchoolingUrls } from "./list-urls"
import { parseScheduleCards } from "./parse"
import { generateUid } from "../../../shared/src/ical";

type BaseFetchDetail = {
    url: string
    success: boolean
}

interface FetchSuccessDetail extends BaseFetchDetail {
    success: true
    data: string
}

interface FetchFailedDetail extends BaseFetchDetail {
    success: false
    data: {
        status: number
    }
}

type FetchDetail = FetchSuccessDetail | FetchFailedDetail;



export async function fetchNSRSecureWithCookie(data: Config & {
    path: string
}): Promise<FetchDetail> {
    const url = `https://${data.school}-secure.nnn.ed.jp${data.path}`;
    const request = await fetch(url, {
        headers: {
            'Cookie': `EESID=${data.eesid}`
        }
    })
    if (request.ok) {
        const data = await request.text()
        return {
            url,
            success: true,
            data
        }
    } else {
        console.log('------')
        console.log('url: ' + request.url)
        console.log('status: ' + request.status)
        console.log('body:' + await request.text())
        return {
            url,
            success: false,
            data: {
                status: request.status
            }
        }
    }
}

async function getTargetUrls(config: Config): Promise<string[]> {
    const scListPage = await fetchNSRSecureWithCookie({
        path: '/mypage/schooling/top',
        school: config.school,
        eesid: config.eesid
    })
    if (scListPage.success) {
        const urls = listSchoolingUrls(scListPage.data, scListPage.url)
        return urls
    }
    return []
}

async function fetchSchoolingDetail(url: string, config: Config) {
    const parsedUrl = new URL(url);
    const fullPathWithQuery = parsedUrl.pathname + parsedUrl.search;

    const schoolingDetail = await fetchNSRSecureWithCookie({
        path: fullPathWithQuery,
        school: config.school,
        eesid: config.eesid
    })
    if (schoolingDetail.success) {
        const parsed = parseScheduleCards(schoolingDetail.data);
        return parsed
    }

    return null
}

export async function fetchSchoolingData(config: Config): Promise<CardData[]> {
    const urls = await getTargetUrls(config);
    const seenUids = new Set<string>();
    const cards: CardData[] = [];

    for (const url of urls) {
        const detailCards = await fetchSchoolingDetail(url, config);
        for (const card of detailCards ?? []) {
            for (const schedule of card.schedules) {
                const uniqueItems: typeof schedule.items = [];
                for (const item of schedule.items) {
                    const uid = await generateUid(card.venue, item.startAt);
                    if (seenUids.has(uid)) continue;

                    seenUids.add(uid);
                    uniqueItems.push(item);
                }
                schedule.items = uniqueItems;
            }

            card.schedules = card.schedules.filter(({ items }) => items.length > 0);
            if (card.schedules.length > 0) cards.push(card);
        }
    }

    return cards;
}
