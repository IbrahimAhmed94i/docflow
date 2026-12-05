// Loads backend/.env into process.env. Must be the first import in main.ts.
try {
  process.loadEnvFile();
} catch {
  // No .env file: rely on the real environment variables.
}
