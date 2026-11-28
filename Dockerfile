FROM node:22-alpine AS build
WORKDIR /app
COPY build.mjs ./
COPY src/ src/
RUN node build.mjs

FROM nginx:1.27-alpine
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/public/ /usr/share/nginx/html/
