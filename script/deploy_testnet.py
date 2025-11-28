#!/usr/bin/env python3
"""
Testnet Deployment Script for Decentralized Stable Coin
Deploys DSC and DSC Engine contracts to Sepolia testnet
"""

import os
from moccasin.boa_tools import VyperContract
from moccasin.config import get_active_network

from script.deploy_dsc import deploy_dsc
from script.deploy_dsc_engine import deploy_dsc_engine


def deploy_to_testnet():
    """Deploy both DSC and DSC Engine to testnet"""
    print("🚀 Starting testnet deployment...")

    # Deploy DSC first
    print("📄 Deploying Decentralized Stable Coin...")
    dsc = deploy_dsc()
    print(f"✅ DSC deployed at: {dsc.address}")

    # Deploy DSC Engine
    print("⚙️  Deploying DSC Engine...")
    dsc_engine = deploy_dsc_engine(dsc)
    print(f"✅ DSC Engine deployed at: {dsc_engine.address}")

    # Save deployment info
    deployment_info = f"""
# Testnet Deployment Complete! 🎉

## Contract Addresses
- **DSC (Decentralized Stable Coin)**: `{dsc.address}`
- **DSC Engine**: `{dsc_engine.address}`

## Network
- **Network**: Sepolia Testnet
- **Chain ID**: 11155111
- **Explorer**: https://eth-sepolia.blockscout.com

## Next Steps
1. Update your frontend config with these addresses
2. Fund test accounts with Sepolia ETH
3. Test the protocol functionality
4. Verify contracts on the explorer

## Getting Test ETH
- Sepolia Faucet: https://sepoliafaucet.com/
- Alternative: https://faucet.quicknode.com/ethereum/sepolia

## Frontend Configuration
Update `frontend/config.js` with:
```javascript
const config = {{
    network: {{
        name: 'Sepolia',
        chainId: 11155111,
        url: 'https://ethereum-sepolia.publicnode.com'
    }},
    contracts: {{
        dscEngine: '{dsc_engine.address}',
        dsc: '{dsc.address}',
        weth: '0xf00DAD97284D0c6F06dc4Db3c32454D4292c6813',
        wbtc: '0xBBeB516fb02a01611cBBE0453Fe3c580D7281011',
        ethPriceFeed: '0xfEefF7c3fB57d18C5C6Cdd71e45D2D0b4F9377bF',
        btcPriceFeed: '0x95Bc57e794aeb02E4a16eff406147f3ce2531F83'
    }}
}};
```
"""

    # Save to file
    with open("DEPLOYMENT_INFO.md", "w") as f:
        f.write(deployment_info)

    print("\n" + "=" * 60)
    print("DEPLOYMENT COMPLETE! 🎉")
    print("=" * 60)
    print(f"DSC: {dsc.address}")
    print(f"DSC Engine: {dsc_engine.address}")
    print("\n📋 Full deployment info saved to DEPLOYMENT_INFO.md")
    print("\n🔗 Sepolia Explorer: https://eth-sepolia.blockscout.com")

    return dsc, dsc_engine


def moccasin_main():
    """Main deployment function for Moccasin"""
    active_network = get_active_network()
    print(f"🌐 Deploying to: {active_network.name}")
    print(f"🔗 RPC URL: {active_network.url}")

    if active_network.name != "sepolia":
        print("⚠️  Warning: Not deploying to Sepolia testnet!")
        print(f"   Current network: {active_network.name}")
        confirm = input("Continue anyway? (y/N): ").lower().strip()
        if confirm != "y":
            print("Deployment cancelled.")
            return

    return deploy_to_testnet()


if __name__ == "__main__":
    deploy_to_testnet()
