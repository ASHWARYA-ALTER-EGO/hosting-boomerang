# --- build stage -----------------------------------------------------------
# Vite reads VITE_API_URL at BUILD time and writes the value into the bundle,
# so it has to arrive here as a build argument. Supplying it only at runtime
# would produce a bundle that calls the wrong origin.
FROM node:24-alpine AS build

WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci

ARG VITE_API_URL
ENV VITE_API_URL=$VITE_API_URL

COPY . .
RUN npm run build

# --- run stage -------------------------------------------------------------
# Only the built files and the server that serves them are carried over. The
# toolchain and node_modules stay behind, which keeps the running image small
# and gives it no build tooling to attack.
FROM node:24-alpine

WORKDIR /app

COPY --from=build /app/dist ./dist
COPY serve.js ./

ENV NODE_ENV=production
EXPOSE 4173

CMD ["node", "serve.js"]
