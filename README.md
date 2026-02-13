# Test Results Uploader (Cloudflare Worker + R2)

This app serves a webpage with:

- A file picker that accepts one or many PDF files.
- A state selector limited to `MA`, `TX`, `FL`.
- A submit button.

On submit, the Worker stores each uploaded PDF in a Cloudflare R2 bucket and returns JSON with public URLs for the uploaded files.

## Setup

1. Create an R2 bucket in Cloudflare.
2. Update `wrangler.toml` with your bucket name.
3. Set a `PUBLIC_BASE_URL` environment variable to your public R2 URL base.

Example:

```bash
npx wrangler secret put PUBLIC_BASE_URL
# value example: https://pub-<account-hash>.r2.dev
```

## Local development

```bash
npx wrangler dev
```

Then open the local worker URL (usually http://127.0.0.1:8787).

## Deploy

```bash
npx wrangler deploy
```
