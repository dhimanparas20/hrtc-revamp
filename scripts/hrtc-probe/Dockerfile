# One-purpose image: real Chromium + Node on a plain datacenter box.
# Built wherever it runs, so the playwright npm package and the browser build
# always match each other.
FROM node:22-bookworm

WORKDIR /probe

# Chromium with its system libraries, plus xvfb+xauth so the same image can also
# run headed Chrome (closest thing to a person's browser) with `MODE=headed`.
RUN npm install playwright && npx playwright install --with-deps chromium \
    && apt-get update && apt-get install -y --no-install-recommends xvfb xauth \
    && rm -rf /var/lib/apt/lists/*

COPY probe.mjs ./

# Read-only probe: pages a visitor reads, one seat map, no booking anywhere.
CMD ["sh", "-c", "if [ \"$MODE\" = headed ]; then xvfb-run -a node probe.mjs; else node probe.mjs; fi"]
