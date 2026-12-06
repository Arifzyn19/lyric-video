# Web Nuxt (output server Node, bukan statis — ada proxy Nitro + SSE).
FROM node:22-bookworm AS build
WORKDIR /app
COPY apps/web/package.json ./apps/web/package.json
RUN cd apps/web && npm install
COPY apps/web ./apps/web
RUN cd apps/web && npm run build

FROM node:22-bookworm
ENV NODE_ENV=production
WORKDIR /app
COPY --from=build /app/apps/web/.output ./.output
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --retries=3 \
  CMD node -e "fetch('http://localhost:3000/').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
CMD ["node", ".output/server/index.mjs"]