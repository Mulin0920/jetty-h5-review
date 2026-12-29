FROM node:24-bookworm-slim AS builder
WORKDIR /ui
COPY web/package.json web/pnpm-lock.yaml ./
RUN npm install --global pnpm@11.25.0 --ignore-scripts --no-fund --no-audit && pnpm install --frozen-lockfile --ignore-scripts --config.auto-install-peers=false
COPY web/ ./
RUN node build.cjs

FROM python:3.12.16-slim
WORKDIR /demo
ENV PYTHONPATH=/demo/api PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1 WEB_ROOT=/demo/dist
COPY api/requirements.txt ./
RUN pip install --only-binary=:all: --disable-pip-version-check --no-cache-dir -r requirements.txt
COPY api/ ./api/
COPY checks/ ./checks/
COPY --from=builder /ui/dist ./dist
RUN chmod -R a+rX /demo
USER 65534:65534
CMD ["python","-m","uvicorn","main:app","--host","0.0.0.0","--port","8187","--no-access-log"]

