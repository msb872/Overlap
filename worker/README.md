# Overlap AI Gateway (Cloudflare Workers)

This gateway enables the Persian QC assistant and image extraction while keeping the OpenAI API key off the GitHub Pages frontend.

## Automated deployment (recommended)

A GitHub Actions workflow deploys this Worker when files under `worker/` change on `main`, or when manually started. Before the first deployment, add these three **GitHub Actions repository secrets** under **Settings → Secrets and variables → Actions**:

- `CLOUDFLARE_API_TOKEN`: Cloudflare API token with permission to edit/deploy Workers for this account.
- `CLOUDFLARE_ACCOUNT_ID`: the Cloudflare account ID.
- `OPENAI_API_KEY`: an OpenAI API key with API billing enabled.

Do not put these values in source files, commits, chat messages, or the website. After saving the secrets, open the repository's **Actions** tab and run **Deploy Overlap AI Worker** once. Later changes under `worker/` deploy automatically.

The Worker URL will be `https://overlap-ai-gateway.<your-workers-subdomain>.workers.dev`. Open that URL; a healthy deployment returns JSON with `"status":"ok"`. Paste the exact URL (without a trailing slash) into **Overlap AI → اتصال امن به هوش مصنوعی آنلاین** and save it.

## Manual deployment alternative

From this directory, run `npx wrangler@4 login`, set the secret with `npx wrangler@4 secret put OPENAI_API_KEY`, then run `npx wrangler@4 deploy`.

## Routes

- `GET /`: health check.
- `POST /api/assistant`: answers questions using current QC records and the application's reference limits.
- `POST /api/extract`: extracts SL, ST, CH, BH, Te and Tb from PNG/JPEG/WEBP images.

The browser never receives the API key. Image uploads are sent only after the user presses the OCR button. The allowed browser origin is restricted to `https://msb872.github.io`. Configure Cloudflare rate limiting and OpenAI usage/billing limits before public use. Do not send confidential production records unless your organization's data policy permits it.

The assistant is advisory. It must not replace approved seam specifications, destructive/teardown testing, or the responsible quality engineer's release decision.
