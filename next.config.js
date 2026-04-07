/** @type {import('next').NextConfig} */
const extraDevOrigins = (process.env.NEXT_DEV_EXTRA_ORIGINS ?? "")
  .split(",")
  .map((s) => s.trim())
  .filter(Boolean);

const nextConfig = {
  // Dev: hosts allowed to load /_next/* (HMR, chunks). Without this, LAN/mobile hits get blocked and the app breaks.
  // Optional: NEXT_DEV_EXTRA_ORIGINS=192.168.1.7,192.168.0.5 npm run dev
  allowedDevOrigins: ["127.0.0.1", "localhost", "192.168.1.22", ...extraDevOrigins],
  /** iOS/Safari probe these paths regardless of <link rel="apple-touch-icon">; we only ship SVG in /public. */
  async rewrites() {
    return [
      { source: "/apple-touch-icon.png", destination: "/airasoft-icon.svg" },
      { source: "/apple-touch-icon-precomposed.png", destination: "/airasoft-icon.svg" },
    ];
  },
  output: "standalone",
  eslint: {
    ignoreDuringBuilds: true,
  },
  serverExternalPackages: [
    "@prisma/client",
    "@prisma/adapter-pg",
    "@prisma/adapter-better-sqlite3",
    "better-sqlite3",
    "better-sqlite3-multiple-ciphers",
    "bcryptjs",
    "jose",
    "socket.io",
    "socket.io-client",
  ],
  webpack: (config, { dev }) => {
    // Disable cache to avoid "Unable to snapshot resolve dependencies" warnings
    config.cache = false;
    // Suppress critical dependency warning from @vladmandic/face-api (dynamic require)
    config.ignoreWarnings = [
      ...(config.ignoreWarnings || []),
      { message: /Critical dependency:.*require function is used in a way in which dependencies cannot be statically extracted/ },
      { message: /Critical dependency: the request of a dependency is an expression/ },
    ];
    return config;
  },
};

module.exports = nextConfig;
