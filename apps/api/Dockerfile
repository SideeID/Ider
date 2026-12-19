FROM oven/bun:1.4-slim AS build
WORKDIR /src
COPY . .
RUN bun install --frozen-lockfile --filter ider-api \
  && bun build apps/api/src/main.ts --target bun --outfile /out/main.js

FROM oven/bun:1.4-slim
WORKDIR /app
ENV NODE_ENV=production
COPY --from=build /out/main.js ./main.js
RUN mkdir -p /data && chown bun:bun /data
USER bun
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s \
  CMD bun -e "fetch('http://127.0.0.1:3000/api/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
CMD ["bun", "main.js"]
