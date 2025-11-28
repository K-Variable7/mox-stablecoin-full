#!/usr/bin/env python3
"""
Script to extract contract addresses from Mox deployment for frontend use
"""

import json
import os
from pathlib import Path


def get_contract_addresses():
    """Extract deployed contract addresses from Mox"""
    try:
        # Try to get addresses from Mox deployment database
        # This is a simplified version - in practice you'd use Mox's Python API

        # For now, return placeholder addresses that match the test setup
        addresses = {
            "dscEngine": "0x5FbDB2315678afecb367f032d93F642f64180aa3",
            "dsc": "0xe7f1725E7734CE288F8367e1Bb143E90bb3F0512",
            "weth": "0xdd13E55209Fd76AfE204dBda4007C227904f0a81",
            "wbtc": "0xE544cAd11e108775399358Bd0790bb72c9e3AD9E",
        }

        return addresses
    except Exception as e:
        print(f"Could not load addresses: {e}")
        return None


def generate_frontend_config():
    """Generate a config file for the frontend with contract addresses"""
    addresses = get_contract_addresses()
    if not addresses:
        print("No addresses found. Make sure contracts are deployed.")
        return

    config = {
        "contracts": addresses,
        "network": {
            "name": "Anvil Local",
            "url": "http://127.0.0.1:8545",
            "chainId": 31337,
        },
    }

    # Write to frontend directory
    frontend_dir = Path(__file__).parent.parent / "frontend"
    config_file = frontend_dir / "config.json"

    with open(config_file, "w") as f:
        json.dump(config, f, indent=2)

    print(f"Frontend config generated at {config_file}")
    print("Contract addresses:")
    for name, address in addresses.items():
        print(f"  {name}: {address}")


if __name__ == "__main__":
    generate_frontend_config()
