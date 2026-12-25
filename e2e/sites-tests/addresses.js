// The two sites of these tests. .test names exist nowhere: the browser is told that both are this
// computer. They are two different SITES, not two ports of one, as Amplify and Render are.
export const API_PORT = process.env.E2E_API_PORT || '4000';
export const WEB_PORT = process.env.E2E_WEB_PORT || '5173';
export const API_TLS_PORT = process.env.E2E_API_TLS_PORT || '4443';
export const INBOX_PORT = process.env.E2E_INBOX_PORT || '4025';

export const WEB_HOST = 'app.sweety-web.test';
export const API_HOST = 'api.sweety-api.test';
// A third site, which shows the app in a frame, and an address that the policy does not allow.
export const FRAME_HOST = 'frame.third-site.test';
export const ELSEWHERE = 'https://elsewhere.example.com/api/health';
export const WEB_URL = `https://${WEB_HOST}:${WEB_PORT}`;
export const API_URL = `https://${API_HOST}:${API_TLS_PORT}`;
// The API without the proxy, for what a test asks itself and not through a browser.
export const API_DIRECT = `http://127.0.0.1:${API_PORT}`;

// A browser whose name ends so gets its login cookie without Partitioned, as a control.
export const UNPARTITIONED = 'Unpartitioned';
