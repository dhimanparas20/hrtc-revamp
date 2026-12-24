# The browser service that reads HRTC's pages. Its own npm package so the main
# app never needs Playwright.
FROM node:22-bookworm

# Browsers into a shared path so the unprivileged runtime user can read them.
ENV PLAYWRIGHT_BROWSERS_PATH=/opt/ms-playwright
WORKDIR /srv

COPY package.json ./
RUN npm install && npx playwright install --with-deps chromium && rm -rf /var/lib/apt/lists/*

COPY validate.mjs server.mjs ./

# Needs FETCHER_SECRET at run time; no secret is ever baked in.
USER node
EXPOSE 8080
CMD ["node", "server.mjs"]
