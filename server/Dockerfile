# The API. Pinned to Node 24 because package.json requires >=22 and the
# project is developed on 24; a floating 'node:latest' would let a major
# version change arrive silently in a deploy.
FROM node:24-alpine

WORKDIR /app

# Dependencies are copied and installed before the source, so a change to a
# source file does not invalidate the cached install layer.
COPY package.json package-lock.json ./
RUN npm ci --omit=dev

COPY src ./src

ENV NODE_ENV=production

# Railway assigns the port at runtime and the server reads process.env.PORT,
# so nothing is hardcoded here. EXPOSE is documentation for a human reader.
EXPOSE 4000

CMD ["node", "src/index.js"]
