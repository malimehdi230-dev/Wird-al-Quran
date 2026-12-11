const backend = process.env.WIRD_API_ORIGIN?.trim();

if (!backend) {
  throw new Error(
    "Set WIRD_API_ORIGIN to the production URL of the Wird al-Quran API project.",
  );
}

const url = new URL(backend);
if (
  url.protocol !== "https:" ||
  url.pathname !== "/" ||
  url.search ||
  url.hash ||
  url.username ||
  url.password
) {
  throw new Error(
    "WIRD_API_ORIGIN must be an HTTPS origin such as https://wird-al-quran-api.vercel.app.",
  );
}

export const config = {
  framework: "vite",
  buildCommand: "pnpm run build",
  outputDirectory: "dist/public",
  rewrites: [
    {
      source: "/api/:path*",
      destination: `${url.origin}/api/:path*`,
    },
  ],
};
