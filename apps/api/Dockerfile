# Use a smaller base image
FROM node:24-alpine AS builder

# Set working directory
WORKDIR /app

# Copy only the essential files first for dependency installation
COPY package.json ./

# Install git, pnpm, and husky globally
RUN apk add --no-cache git

# Install pnpm globally
RUN corepack enable && corepack prepare pnpm@9 --activate

# Install dependencies
RUN pnpm install

COPY . .

RUN pnpm run build && pnpm prune --prod

# Use a minimal runtime image to reduce size
FROM node:24-alpine

ENV NODE_ENV=production

WORKDIR /app

# Copy only the built node_modules and application files to reduce final size and speed up startup
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/package.json ./package.json
COPY --from=builder /app/dist ./dist

# Expose port
EXPOSE 8000

# Start the application with increased speed and reduced startup time
CMD ["node", "--enable-source-maps", "--optimize_for_size", "--max_old_space_size=256", "./dist/bootstrap.js"]