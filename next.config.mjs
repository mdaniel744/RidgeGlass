export default {
  ...(process.env.PORTABLE_BUILD === "1" ? { output: "standalone" } : {}),
  outputFileTracingRoot: process.cwd(),
  poweredByHeader: false,
  devIndicators: false,
  experimental: { cpus: 3 },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Referrer-Policy", value: "same-origin" },
          {
            key: "Content-Security-Policy",
            value:
              "frame-ancestors 'none'; object-src 'none'; base-uri 'self'; form-action 'self'; connect-src 'self' ws://127.0.0.1:*",
          },
        ],
      },
    ];
  },
};
