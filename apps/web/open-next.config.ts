import { defineCloudflareConfig } from "@opennextjs/cloudflare";

/**
 * Default Cloudflare configuration: no R2 cache bucket is required for this app.
 * Incremental/static assets are served from the Workers assets binding.
 */
export default defineCloudflareConfig();
