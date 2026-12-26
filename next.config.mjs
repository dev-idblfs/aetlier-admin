/** @type {import('next').NextConfig} */
const nextConfig = {
  // Enable optimized client-side navigation and prefetching
  experimental: {
    // scrollRestoration only — optimizeCss needs optional `critters` dep
    // Do NOT add @solar-icons/react to optimizePackageImports: icons live under
    // category subpaths (e.g. csr/search/Magnifer), so Next's rewrite breaks.
    scrollRestoration: true,
  },

  // Optimize images for faster loading
  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "**",
      },
    ],
  },

  // Disable x-powered-by header for security
  poweredByHeader: false,

  // Enable React strict mode for better development
  reactStrictMode: true,

  // Optimize builds
  compiler: {
    removeConsole: process.env.NODE_ENV === "production",
  },

  // Finance pages moved to the root (/invoices, /expenses, …) and the finance
  // dashboard merged into "/". Keep old links and bookmarks working.
  async redirects() {
    return [
      // Aetlier's admin moved to aetlier.peqla.com. Temporary (307), so it can be undone.
      {
        source: "/:path*",
        has: [{ type: "host", value: "admin.aetlier.com" }],
        destination: "https://aetlier.peqla.com/:path*",
        permanent: false,
      },
      { source: "/finance", destination: "/", permanent: true },
      { source: "/finance/:path*", destination: "/:path*", permanent: true },
      // The calendar page is now a view of Appointments.
      { source: "/calendar", destination: "/appointments", permanent: false },
    ];
  },

  async headers() {
    return [
      {
        source: "/(.*)",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "DENY" },
          {
            key: "Referrer-Policy",
            value: "strict-origin-when-cross-origin",
          },
          {
            key: "Strict-Transport-Security",
            value: "max-age=31536000; includeSubDomains",
          },
          {
            key: "Permissions-Policy",
            value: "camera=(self), microphone=(self), geolocation=()",
          },
          {
            key: "Content-Security-Policy",
            value: [
              "default-src 'self'",
              // Google Identity Services for admin Google sign-in
              "script-src 'self' 'unsafe-inline' 'unsafe-eval' https://accounts.google.com https://apis.google.com https://connect.facebook.net",
              "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com https://accounts.google.com",
              "img-src 'self' data: blob: https:",
              "font-src 'self' data: https://fonts.gstatic.com",
              "connect-src 'self' https: wss: http://localhost:* http://127.0.0.1:* ws://localhost:* ws://127.0.0.1:*",
              "media-src 'self' blob:",
              "frame-src 'self' https://accounts.google.com https://www.facebook.com https://web.facebook.com",
              "frame-ancestors 'none'",
              "base-uri 'self'",
              "form-action 'self'",
            ].join("; "),
          },
        ],
      },
    ];
  },
};

export default nextConfig;
