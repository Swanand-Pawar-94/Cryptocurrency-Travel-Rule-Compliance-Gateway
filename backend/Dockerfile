FROM python:3.12-slim
ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    APP_ENV=production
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
CMD ["python", "-m", "app.scripts.start_server"]
