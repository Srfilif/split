# Security / Seguridad

## Reporting a vulnerability / Reportar una vulnerabilidad

Report it privately through [GitHub Security Advisories](https://github.com/srfilif/split/security/advisories/new)
(Security tab). Do not open public issues with exploit details. You will get a reply as soon as possible.

Repórtala en privado con los [avisos de seguridad de GitHub](https://github.com/srfilif/split/security/advisories/new)
(pestaña Security). No abras issues públicos con detalles de explotación.

## Scope / Alcance

Supported: the latest version on `main`. Relevant areas: the API (sessions, OAuth2, authorization per
server), the dashboard, the bot's permission checks, and data handling.

## Secrets / Secretos

Never commit tokens, `.env` files or credentials (`.env*` is git-ignored). If a Discord token leaks, regenerate it
immediately in the developer portal. Nunca subas tokens, `.env` ni credenciales; si se filtra un token, regéneralo de inmediato.
