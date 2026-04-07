const path = require("path");
const http = require("http");
const next = require("next");
const { parseUrl } = require("next/dist/shared/lib/router/utils/parse-url");
const { attachSocketIO } = require(path.join(__dirname, "lib", "socket-io-server"));
const dev = process.env.NODE_ENV !== "production";
const hostname = process.env.HOSTNAME || "0.0.0.0";
const port = 3000;
const app = next({ dev, hostname, port });
const handle = app.getRequestHandler();
// Desktop SQLite init + offline admin seed: runs in Next `instrumentation.ts` during
// `app.prepare()` (AIRASOFT_DESKTOP=1). See `lib/prisma.ts` — `ensureDesktopDbInitialized`
// and `ensureDesktopOfflineSeed`. Do not duplicate Prisma here (dist-server bundle has no @/lib).
app.prepare().then(() => {
    const server = http.createServer((req, res) => {
        const parsedUrl = parseUrl(req.url || "/", true);
        handle(req, res, parsedUrl);
    });
    attachSocketIO(server);
    server.listen(port, () => {
        // eslint-disable-next-line no-console
        console.log(`> Ready on http://${hostname}:${port}`);
    });
});
