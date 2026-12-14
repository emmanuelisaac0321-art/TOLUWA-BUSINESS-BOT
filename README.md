# TOLUWA BUSINESS BOT

Independent WhatsApp business bot for TOLUWALASE / LAGOS LIFE VIRTUAL CURRENCY.

## Commands
- `.active` — posts the business availability announcement.
- `.appreciate` — sends one random customer appreciation message.
- `.saleprice` — sends the supplied official sale-price image with a caption.

## Render settings
- Runtime: Node
- Build command: `npm install`
- Start command: `npm start`
- Environment variables:
  - `PAIRING_NUMBER` = Nigerian number in international format, digits only (234...)
  - `OWNER_NUMBER` = same format (reserved for future owner-only commands)

The `session/` folder stores WhatsApp credentials and must not be committed to GitHub. On Render, use a persistent disk mounted at `/opt/render/project/src/session` if the service plan supports it; otherwise a restart/redeploy may require pairing again because the free filesystem is ephemeral.
