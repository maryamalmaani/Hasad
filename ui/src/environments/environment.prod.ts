// Production: the web server (nginx) forwards /api to the API container, so no CORS and no rebuild per server.
// If you host the API on a different domain, put its full URL here, e.g. 'https://api.example.com/api'.
export const environment = { apiUrl: '/api' };
