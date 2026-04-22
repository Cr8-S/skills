# Stage 1: Build the React app
FROM node:20-alpine AS builder
WORKDIR /app
COPY package.json ./
RUN npm install
COPY . .
RUN npm run build

# Stage 2: Export built files — nginx service mounts this volume
FROM alpine:3.20
COPY --from=builder /app/dist /dist
CMD ["sh", "-c", "cp -r /dist/. /output/ && echo 'Frontend build copied'"]
