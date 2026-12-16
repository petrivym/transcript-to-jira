# syntax=docker/dockerfile:1

# Vite 8 requires Node ^20.19.0 || >=22.12.0 (Node 26 satisfies >=22.12.0)
FROM node:26-alpine AS build

WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci

COPY . .

# Empty VITE_API_BASE_URL → same-origin API calls (proxied by Nginx).
ARG VITE_API_BASE_URL=
ARG VITE_TRANSCRIPT_MAX_CHARACTERS=100000
ARG VITE_TRANSCRIPT_MAX_FILE_SIZE_MB=1

ENV VITE_API_BASE_URL=$VITE_API_BASE_URL \
    VITE_TRANSCRIPT_MAX_CHARACTERS=$VITE_TRANSCRIPT_MAX_CHARACTERS \
    VITE_TRANSCRIPT_MAX_FILE_SIZE_MB=$VITE_TRANSCRIPT_MAX_FILE_SIZE_MB

RUN npm run build

FROM nginx:stable-alpine AS production

COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist /usr/share/nginx/html

EXPOSE 80

HEALTHCHECK --interval=30s --timeout=5s --start-period=5s --retries=3 \
  CMD wget -q --spider http://127.0.0.1/healthz || exit 1

CMD ["nginx", "-g", "daemon off;"]
