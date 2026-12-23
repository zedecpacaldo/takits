/** @type {import('next').NextConfig} */
const nextConfig = {
  output: 'export',
  trailingSlash: false,
  images: {
    unoptimized: true,
  },
  generateBuildId: async () => {
    return 'wedding-rsvp-build';
  },
};

module.exports = nextConfig;
