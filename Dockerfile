# One service: build the client, then ship it inside the API image so a single
# Railway service serves both from one origin (no CORS, no build-time API URL).

FROM node:24-alpine AS client-build
WORKDIR /client
COPY client/package.json client/package-lock.json ./
RUN npm ci
COPY client ./
# Tells the client that "same origin" is the intended API address.
ENV VITE_SAME_ORIGIN=true
RUN npm run build

FROM node:24-alpine
WORKDIR /app
COPY server/package.json server/package-lock.json ./
RUN npm ci --omit=dev
COPY server/src ./src
COPY --from=client-build /client/dist ./public
ENV NODE_ENV=production
EXPOSE 4000
CMD ["node", "src/index.js"]
