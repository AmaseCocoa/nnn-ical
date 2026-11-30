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

export async function fetchSchoolingData(config: Config) {
    const urls = await getTargetUrls({
        school: config.school,
        eesid: config.eesid
    });

    const scMap: Map<string, CardData> = new Map();
    for (const url of urls) {
        const sc = await fetchSchoolingDetail(url, config);
        if (sc) {
            
        }
    }

    return scList
}
