# Stage 1: Build React App
# Always on the machine running the build (BUILDPLATFORM): the output is plain
# static files, the same for every architecture. Building it again under ARM64
# emulation (QEMU) for the server took an hour once the npm cache was invalidated.
FROM --platform=$BUILDPLATFORM node:20-alpine AS build
WORKDIR /app
COPY package*.json .npmrc ./
RUN npm ci
COPY . .
# Release tag or sha-<commit>, passed by CI; shown in the top bar's tooltip
ARG APP_VERSION=dev
ENV VITE_APP_VERSION=${APP_VERSION}
RUN npm run build

# Stage 2: Serve with Nginx (also proxies /api and /ws to the api service)
FROM nginx:1.27-alpine
COPY docker/nginx.conf /etc/nginx/conf.d/default.conf
COPY docker/security-headers.conf /etc/nginx/snippets/security-headers.conf
COPY --from=build /app/dist /usr/share/nginx/html
EXPOSE 80
CMD ["nginx", "-g", "daemon off;"]
