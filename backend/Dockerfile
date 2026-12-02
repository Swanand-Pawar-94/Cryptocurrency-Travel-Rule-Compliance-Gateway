FROM python:3.12-slim
ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1
WORKDIR /srv/gateway
COPY requirements.txt ./requirements.txt
RUN python -m pip install --no-cache-dir -r requirements.txt \
    && groupadd --system gateway \
    && useradd --system --gid gateway --no-create-home gateway
COPY --chown=gateway:gateway app ./app
COPY --chown=gateway:gateway migrations ./migrations
COPY --chown=gateway:gateway alembic.ini ./alembic.ini
USER gateway
EXPOSE 10000
CMD ["sh", "-c", "exec python -m uvicorn app.main:app --host 0.0.0.0 --port \"${PORT:-10000}\""]
