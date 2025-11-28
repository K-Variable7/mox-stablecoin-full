#!/bin/bash
# Quick start script for the entire DSC project

echo "🚀 Starting Decentralized Stable Coin Development Environment"
echo ""

# Check if uv is installed
if ! command -v uv &> /dev/null; then
    echo "❌ uv is not installed. Please install uv first:"
    echo "   curl -LsSf https://astral.sh/uv/install.sh | sh"
    exit 1
fi

# Check if node is installed
if ! command -v node &> /dev/null; then
    echo "❌ Node.js is not installed. Please install Node.js 16+ first."
    exit 1
fi

echo "📦 Installing Python dependencies..."
uv sync

echo ""
echo "🎨 Setting up frontend..."
just setup-frontend

echo ""
echo "📄 Generating frontend config..."
just gen-frontend-config

echo ""
echo "✅ Setup complete!"
echo ""
echo "To start developing:"
echo "1. Terminal 1: mox run anvil"
echo "2. Terminal 2: mox deploy"
echo "3. Terminal 3: just dev-frontend"
echo ""
echo "Then open http://localhost:3000 in your browser"