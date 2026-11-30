FROM node:22-alpine
RUN apk add --no-cache openssl

EXPOSE 3000

WORKDIR /app

ENV NODE_ENV=production

COPY package.json package-lock.json* ./

# The build itself needs the dev dependencies — Vite and the React Router
# compiler live there — so everything is installed first. NODE_ENV=production
# makes npm skip them by default, hence the explicit --include=dev.
RUN npm ci --include=dev && npm cache clean --force

COPY . .

# Generate the Prisma client at build time as well as at boot, so a container
# with a read-only or slow filesystem still starts with a working client.
RUN npx prisma generate
RUN npm run build

# Drop the build-only packages from the image that actually ships.
RUN npm prune --omit=dev && npm cache clean --force

CMD ["npm", "run", "docker-start"]
