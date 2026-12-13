// Vercel's Ignored Build Step builds when the command exits nonzero.
// Until staging is verified, skip production and unknown environments.
process.exit(process.env.VERCEL_ENV === 'preview' ? 1 : 0);
