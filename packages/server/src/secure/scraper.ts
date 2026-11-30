import type { CardData } from "shared"
import { listSchoolingUrls } from "./list-urls"
import { parseScheduleCards } from "./parse"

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

export async function fetchNSRSecureWithCookie(data: {
    path: string
    school: 'n' | 's' | 'r',
    eesid: string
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
        return {
            url,
            success: false,
            data: {
                status: request.status
            }
        }
    }
}

async function getTargetUrls(data: {
    eesid: string
}): Promise<string[]> {
    const scListPage = await fetchNSRSecureWithCookie({
        path: '/mypage/schooling/top',
        school: 's',
        eesid: ''
    })
    if (scListPage.success) {
        const urls = listSchoolingUrls(scListPage.data, scListPage.url)
        return urls
    }
    return []
}

async function fetchSchoolingDetail(url: string) {
    const schoolingDetail = await fetchNSRSecureWithCookie({
        path: url,
        school: 's',
        eesid: ''
    })
    if (schoolingDetail.success) {
        const parsed = parseScheduleCards(schoolingDetail.data);
        return parsed
    }
    return null
}

export async function fetchSchoolingData() {
    const urls = await getTargetUrls({
        eesid: ''
    });

    const scList: CardData[] = [];
    for (const url of urls) {
        const sc = await fetchSchoolingDetail(url);
        if (sc) {
            scList.push(...sc)
        }
    }

    return scList
}
