# syntax=docker/dockerfile:1

# ---- build stage ----
FROM node:24-alpine AS build
WORKDIR /app
COPY package.json package-lock.json .npmrc ./
RUN npm ci --ignore-scripts
COPY . .
RUN npm run build:prod

# ---- runtime stage (non-root, listens on 8080) ----
FROM nginxinc/nginx-unprivileged:1.31-alpine AS runtime
# API_UPSTREAM is the backend origin (no trailing slash). It is substituted
# into nginx.conf by the image's /docker-entrypoint.d envsubst step.
ENV API_UPSTREAM=https://job-tracker-g8bx.onrender.com \
    API_HOST=job-tracker-g8bx.onrender.com
COPY nginx.conf /etc/nginx/templates/default.conf.template
COPY --from=build /app/dist/job-tracker-angular/browser /usr/share/nginx/html
EXPOSE 8080
HEALTHCHECK --interval=30s --timeout=3s CMD wget -qO- http://127.0.0.1:8080/healthz || exit 1
