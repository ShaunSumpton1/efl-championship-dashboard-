import { getChampionshipLiveData, getMatchDetails } from './live-data.mjs';

const JSON_HEADERS = {
  'content-type': 'application/json; charset=utf-8',
  'cache-control': 'no-store',
  'x-content-type-options': 'nosniff'
};

function jsonResponse(payload, status = 200, extraHeaders = {}) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { ...JSON_HEADERS, ...extraHeaders }
  });
}

async function handleApi(request) {
  if (request.method !== 'GET') {
    return jsonResponse({ error: 'Method not allowed' }, 405, { Allow: 'GET' });
  }

  const { pathname, searchParams } = new URL(request.url);

  if (pathname.startsWith('/api/championship/match/')) {
    let topicId;
    try {
      topicId = decodeURIComponent(pathname.slice('/api/championship/match/'.length));
    } catch {
      return jsonResponse({ error: 'Invalid match id' }, 400);
    }

    try {
      const fresh = searchParams.get('fresh') === '1';
      return jsonResponse(await getMatchDetails(topicId, { fresh }));
    } catch (error) {
      const statusCode = Number(error?.statusCode) || 502;
      if (statusCode >= 500) {
        console.error('[championship-live] Failed to load match details:', error);
      }
      return jsonResponse(
        {
          error:
            statusCode === 400
              ? 'Invalid match id'
              : statusCode === 404
                ? 'Match details are not available for this match.'
                : 'Match details are unavailable right now.'
        },
        statusCode
      );
    }
  }

  if (pathname === '/api/championship' || pathname === '/api/championship/') {
    try {
      return jsonResponse(await getChampionshipLiveData());
    } catch (error) {
      console.error('[championship-live] Failed to load BBC Sport data:', error);
      return jsonResponse({ error: 'Live data is unavailable right now.' }, 502);
    }
  }

  return jsonResponse({ error: 'Not found' }, 404);
}

export default {
  async fetch(request, env) {
    const { pathname } = new URL(request.url);
    if (pathname === '/api' || pathname.startsWith('/api/')) {
      return handleApi(request);
    }
    return env.ASSETS.fetch(request);
  }
};
