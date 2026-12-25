FROM python:3.13-slim
WORKDIR /srv/muxu
COPY pyproject.toml README.md ./
COPY muxu_api ./muxu_api
COPY alembic.ini ./
COPY migrations ./migrations
RUN pip install --no-cache-dir .
EXPOSE 8000
CMD ["sh", "-c", "alembic upgrade head && uvicorn muxu_api.main:app --host 0.0.0.0 --port 8000"]

