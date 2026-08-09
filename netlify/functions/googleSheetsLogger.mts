type NetlifyEvent = {
  httpMethod?: string
  body?: string | null
}

export const handler = async (event: NetlifyEvent) => {
  if (event.httpMethod === 'GET') {
    return {
      statusCode: 200,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        success: true,
        message: 'Google Sheets Logger aktif',
      }),
    }
  }

  if (event.httpMethod !== 'POST') {
    return {
      statusCode: 405,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        success: false,
        error: 'Method Not Allowed',
      }),
    }
  }

  try {
    const googleScriptUrl = process.env.GOOGLE_SCRIPT_URL

    if (!googleScriptUrl) {
      throw new Error('GOOGLE_SCRIPT_URL belum dikonfigurasi')
    }

    const incoming = JSON.parse(event.body || '{}')

    // Apps Script requires an `event` value from its allow-list.
    // Keep the original `type` for the spreadsheet, while normalising
    // deposit/withdraw into the generic MUTASI event.
    const rawEvent = String(
      incoming.event || incoming.type || 'MUTASI',
    ).trim().toUpperCase()

    const allowedEvents = new Set([
      'LOGIN',
      'TRANSFER',
      'QRIS',
      'MUTASI',
      'REGISTRASI',
    ])

    const eventType =
      rawEvent === 'DEPOSIT' || rawEvent === 'WITHDRAW'
        ? 'MUTASI'
        : allowedEvents.has(rawEvent)
          ? rawEvent
          : 'MUTASI'

    const data = {
      ...incoming,
      event: eventType,
    }

    console.log('Forwarding payload:', JSON.stringify(data))

    const response = await fetch(googleScriptUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(data),
    })

    const responseText = await response.text()

    console.log('Google Apps Script status:', response.status)
    console.log('Google Apps Script response:', responseText)

    return {
      statusCode: response.ok ? 200 : 502,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        success: response.ok,
        googleStatus: response.status,
        googleResponse: responseText,
      }),
    }
  } catch (error) {
    console.error('Google Sheets Logger error:', error)

    return {
      statusCode: 500,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        success: false,
        error: String(error),
      }),
    }
  }
}
