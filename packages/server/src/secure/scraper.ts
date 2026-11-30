type FetchDetail = {
    success: boolean
}

interface FetchSuccessDetail extends FetchDetail {
    data: string
}

interface FetchFailedDetail extends FetchDetail {
    data: {
        status: number
    }
}

async function fetchNSRSecureWithCookie(data: {
    path: string
    school: 'n' | 's' | 'r',
    EESID: string
}): Promise<FetchSuccessDetail | FetchFailedDetail> {
    const request = await fetch(`https://${data.school}-secure.nnn.ed.jp${data.path}`, {
        headers: {
            'Cookie': `EESID=${data.EESID}`
        }
    })
    if (request.ok) {
        const data = await request.text()
        return {
            success: true,
            data
        }
    } else {
        return {
            success: false,
            data: {
                status: request.status
            }
        }
    }
}
