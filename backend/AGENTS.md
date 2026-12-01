# Backend contribution notes

- Keep request handlers in `app/main.py` thin; move new business rules to services as the API grows.
- Never log or return identity payloads, passwords, token values after issuance, or VASP credentials.
- Configure `DATABASE_URL`, `JWT_SECRET`, and `ENCRYPTION_KEY` from deployment secrets. The built-in encryption-key derivation is for local demos only.
- Run migrations with `alembic upgrade head`; use PostgreSQL for deployment. SQLite is a local development fallback.
- Demo exchange endpoints are local adapters and do not transmit over a real network or initiate blockchain transactions.
