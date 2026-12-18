SHELL := /bin/sh
.PHONY: setup run data local-data build test check
setup:
	uv sync --frozen
	npm ci
	npx playwright install chromium

data:
	uv run --frozen python -m dwellers.fetch
	uv run --frozen python -m dwellers.national
	uv run --frozen python -m dwellers.geo
	uv run --frozen python -m dwellers.assemble
	PYTHONPATH=. uv run --frozen python tests/fixtures/generate.py
	uv run --frozen python -m dwellers.docnumbers
	$(MAKE) local-data

local-data:
	uv run --frozen python -m dwellers.local
	uv run --frozen python -m dwellers.tracts

run:
	npm run dev

build:
	npm run build

test:
	uv run --frozen python -m pytest -q
	npm test
	npm run build
	@if test -f public/local/42101.json; then $(MAKE) portable; fi
	npm run smoke

check:
	npm audit
	uv run --frozen python -m dwellers.licenses

.PHONY: portable
portable:
	npx vite build --mode portable
	node scripts/portable.mjs
