FROM node:18-alpine

WORKDIR /app
COPY / /app

RUN apk add --no-cache bash libc6-compat \
    && npm install -g @infisical/cli@0.36.23 \
    && chmod +x ./run.sh \
    && npm ci && npm run build;

ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1

EXPOSE 3000
ENV PORT=3000

CMD ["bash", "./run.sh"]
