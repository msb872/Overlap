# Overlap AI Gateway (Cloudflare Workers)

This optional gateway enables the online Persian QC assistant and image extraction while keeping the OpenAI API key off the GitHub Pages frontend.

## Deploy

1. Install Wrangler: `npm install -g wrangler`
2. From this folder, run `wrangler login`.
3. Set the API key as a Worker secret: `wrangler secret put OPENAI_API_KEY`.
4. Deploy: `wrangler deploy`.
5. In Overlap AI settings, paste the deployed Worker URL.

Optional Worker variables:
- `OPENAI_MODEL`: model name (default: `gpt-4.1-mini`).
- `ALLOWED_ORIGIN`: exact published site origin, e.g. `https://msb872.github.io`. Set this after deployment to restrict browser origins.

## Routes

- `POST /api/assistant`: answers questions using the current QC records and the application's reference limits.
- `POST /api/extract`: extracts SL, ST, CH, BH, Te and Tb from PNG/JPEG/WEBP images.

The browser never receives the API key. Image uploads are sent only after the user presses the OCR button. Configure billing limits and rate limiting on the hosting provider before public use. Do not send confidential production records unless your organization's data policy permits it.

The assistant is advisory. It must not replace approved seam specifications, destructive/teardown testing, or the responsible quality engineer's release decision.
