# Install dependencies and setup environment
setup:
    uv sync

# Run tests
test:
    uv run mox test

# Run tests with coverage
test-cov:
    uv run mox test --coverage

# Setup frontend
setup-frontend:
    cd frontend && npm install

# Generate frontend config with contract addresses
gen-frontend-config:
    uv run python script/generate_frontend_config.py

# Run frontend development server
dev-frontend:
    cd frontend && npm run dev

# Build frontend for production
build-frontend:
    cd frontend && npm run build

# Quick start everything (run setup first)
start:
    ./start.sh

# Run the formatter
format:
    ruff check --select I --fix
    mamushi src