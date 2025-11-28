import { ethers } from 'ethers';
import {
    Chart as ChartJS,
    ArcElement,
    Tooltip,
    Legend,
    CategoryScale,
    LinearScale,
    BarElement,
    LineElement,
    PointElement,
    Title
} from 'chart.js';

ChartJS.register(
    ArcElement,
    Tooltip,
    Legend,
    CategoryScale,
    LinearScale,
    BarElement,
    LineElement,
    PointElement,
    Title
);

// Contract ABIs (simplified for this demo)
const DSC_ENGINE_ABI = [
    "function depositCollateral(address token, uint256 amount)",
    "function redeemCollateral(address token, uint256 amount)",
    "function mintDsc(uint256 amount)",
    "function burnDsc(uint256 amount)",
    "function liquidate(address collateral, address user, uint256 debtToCover)",
    "function healthFactor(address user) view returns (uint256)",
    "function userToTokenToAmountDeposited(address user, address token) view returns (uint256)",
    "function getAccountInformation(address user) view returns (uint256, uint256)"
];

const DSC_ABI = [
    "function balanceOf(address account) view returns (uint256)",
    "function totalSupply() view returns (uint256)",
    "function approve(address spender, uint256 amount) returns (bool)"
];

const ERC20_ABI = [
    "function balanceOf(address account) view returns (uint256)",
    "function approve(address spender, uint256 amount) returns (bool)"
];

const PRICE_FEED_ABI = [
    "function latestRoundData() view returns (uint80 roundId, int256 answer, uint256 startedAt, uint256 updatedAt, uint80 answeredInRound)"
];

class DSCFrontend {
    constructor() {
        this.provider = null;
        this.signer = null;
        this.dscEngine = null;
        this.dsc = null;
        this.weth = null;
        this.wbtc = null;
        this.ethPriceFeed = null;
        this.btcPriceFeed = null;
        this.config = null;
        this.userAddress = null;
        this.transactionHistory = [];
        this.healthHistory = [];
        this.activityData = [];
        this.charts = {};

        this.init();
    }

    async init() {
        this.initTheme();
        await this.loadConfig();
        await this.connectWallet();
        this.setupDOMEventListeners();
        this.updateUI();
    }

    initTheme() {
        // Load saved theme preference or default to light
        const savedTheme = localStorage.getItem('theme') || 'light';
        this.setTheme(savedTheme);
    }

    setTheme(theme) {
        document.documentElement.setAttribute('data-theme', theme);
        localStorage.setItem('theme', theme);

        // Update toggle button icon
        const toggleBtn = document.getElementById('themeToggle');
        if (toggleBtn) {
            toggleBtn.textContent = theme === 'dark' ? '☀️' : '🌙';
            toggleBtn.title = theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode';
        }

        // Update chart colors for the new theme
        this.updateChartColors();
    }

    updateChartColors() {
        const textPrimary = getComputedStyle(document.documentElement).getPropertyValue('--text-primary').trim();
        const textSecondary = getComputedStyle(document.documentElement).getPropertyValue('--text-secondary').trim();
        const borderColor = getComputedStyle(document.documentElement).getPropertyValue('--border-color').trim();

        // Update all chart options with new colors
        Object.values(this.charts).forEach(chart => {
            if (chart && chart.options) {
                // Update title colors
                if (chart.options.plugins && chart.options.plugins.title) {
                    chart.options.plugins.title.color = textPrimary;
                }

                // Update legend colors
                if (chart.options.plugins && chart.options.plugins.legend && chart.options.plugins.legend.labels) {
                    chart.options.plugins.legend.labels.color = textPrimary;
                }

                // Update scale colors
                if (chart.options.scales) {
                    Object.values(chart.options.scales).forEach(scale => {
                        if (scale.ticks) {
                            scale.ticks.color = textSecondary;
                        }
                        if (scale.grid) {
                            scale.grid.color = borderColor;
                        }
                    });
                }

                chart.update();
            }
        });
    }

    toggleTheme() {
        const currentTheme = document.documentElement.getAttribute('data-theme') || 'light';
        const newTheme = currentTheme === 'dark' ? 'light' : 'dark';
        this.setTheme(newTheme);
    }

    async loadConfig() {
        try {
            const response = await fetch('./config.json');
            this.config = await response.json();
        } catch (error) {
            console.error('Failed to load config:', error);
            // Fallback to hardcoded addresses for development
            this.config = {
                contracts: {
                    dscEngine: "0x0165878A594ca255338adfa4d48449f69242Eb8F",
                    dsc: "0x5FbDB2315678afecb367f032d93F642f64180aa3",
                    weth: "0xDc64a140Aa3E981100a9becA4E685f962f0cF6C9",
                    wbtc: "0x5FC8d32690cc91D4c39d9d3abcBD16989F875707",
                    ethPriceFeed: "0x8A791620dd6260079BF849Dc5567aDC3F2FdC318",
                    btcPriceFeed: "0x8A791620dd6260079BF849Dc5567aDC3F2FdC318"
                },
                network: {
                    url: "http://127.0.0.1:8545",
                    chainId: 31337
                }
            };
        }
    }

    async connectWallet() {
        try {
            // For development, prioritize local Anvil connection
            if (this.config.network.url && this.config.network.url.includes('127.0.0.1')) {
                console.log('Using local Anvil provider for development');
                this.provider = new ethers.JsonRpcProvider(this.config.network.url);
                this.signer = await this.provider.getSigner(0);
                this.userAddress = await this.signer.getAddress();
            } else if (typeof window.ethereum !== 'undefined') {
                // Check if MetaMask is installed
                await window.ethereum.request({ method: 'eth_requestAccounts' });

                // Create ethers provider and signer
                this.provider = new ethers.BrowserProvider(window.ethereum);
                this.signer = await this.provider.getSigner();
                this.userAddress = await this.signer.getAddress();

                // Listen for account changes
                window.ethereum.on('accountsChanged', (accounts) => {
                    if (accounts.length > 0) {
                        this.userAddress = accounts[0];
                        this.updateUI();
                    } else {
                        this.disconnectWallet();
                    }
                });

                // Listen for chain changes
                window.ethereum.on('chainChanged', () => {
                    window.location.reload();
                });
            } else {
                // Fallback to local Anvil for development
                console.log('MetaMask not found, using local provider');
                this.provider = new ethers.JsonRpcProvider(this.config.network.url);
                this.signer = await this.provider.getSigner(0);
                this.userAddress = await this.signer.getAddress();
            }

            // Load contract addresses from config
            this.contracts = this.config.contracts;

            // Initialize contract instances
            this.dscEngine = new ethers.Contract(this.contracts.dscEngine, DSC_ENGINE_ABI, this.signer);
            this.dsc = new ethers.Contract(this.contracts.dsc, DSC_ABI, this.provider);
            this.weth = new ethers.Contract(this.contracts.weth, ERC20_ABI, this.provider);
            this.wbtc = new ethers.Contract(this.contracts.wbtc, ERC20_ABI, this.provider);
            this.ethPriceFeed = new ethers.Contract(this.contracts.ethPriceFeed, PRICE_FEED_ABI, this.provider);
            this.btcPriceFeed = new ethers.Contract(this.contracts.btcPriceFeed, PRICE_FEED_ABI, this.provider);

            // Setup contract event listeners
            this.setupContractEventListeners();

            this.showStatus('Wallet connected successfully!', 'success');
            document.getElementById('connectBtn').style.display = 'none';
            document.getElementById('disconnectBtn').style.display = 'inline-block';
            document.getElementById('actionForms').style.display = 'block';

            // Initialize charts
            this.initCharts();

        } catch (error) {
            console.error('Failed to connect wallet:', error);
            if (error.code === 4001) {
                this.showStatus('Connection rejected by user', 'error');
            } else {
                this.showStatus('Failed to connect wallet. Make sure MetaMask is installed.', 'error');
            }
        }
    }

    disconnectWallet() {
        this.provider = null;
        this.signer = null;
        this.userAddress = null;
        document.getElementById('connectBtn').style.display = 'inline-block';
        document.getElementById('disconnectBtn').style.display = 'none';
        document.getElementById('actionForms').style.display = 'none';
        document.getElementById('userAddress').textContent = 'Not connected';
        this.showStatus('Wallet disconnected', 'info');
    }

    setupDOMEventListeners() {
        document.getElementById('connectBtn').addEventListener('click', () => this.connectWallet());
        document.getElementById('disconnectBtn').addEventListener('click', () => this.disconnectWallet());
        document.getElementById('executeBtn').addEventListener('click', () => this.executeAction());
        document.getElementById('actionType').addEventListener('change', () => this.updateFormVisibility());
        document.getElementById('themeToggle').addEventListener('click', () => this.toggleTheme());
    }

    updateFormVisibility() {
        const actionType = document.getElementById('actionType').value;
        const collateralForm = document.getElementById('collateralForm');
        const liquidateForm = document.getElementById('liquidateForm');

        if (actionType === 'deposit' || actionType === 'redeem') {
            collateralForm.style.display = 'block';
            liquidateForm.style.display = 'none';
        } else if (actionType === 'liquidate') {
            collateralForm.style.display = 'none';
            liquidateForm.style.display = 'block';
        } else {
            collateralForm.style.display = 'none';
            liquidateForm.style.display = 'none';
        }
    }

    async executeAction() {
        const actionType = document.getElementById('actionType').value;
        const amount = document.getElementById('amount').value;

        if (!amount || amount <= 0) {
            this.showStatus('Please enter a valid amount', 'error');
            return;
        }

        try {
            this.showStatus('Executing transaction...', 'info');
            document.getElementById('executeBtn').disabled = true;
            document.getElementById('executeBtn').innerHTML = '<span class="loading"></span> Processing...';

            switch (actionType) {
                case 'deposit':
                    await this.depositCollateral(amount);
                    this.logTransaction('Deposit', amount + ' ' + document.getElementById('collateralType').value.toUpperCase());
                    break;
                case 'mint':
                    await this.mintDSC(amount);
                    this.logTransaction('Mint', amount + ' DSC');
                    break;
                case 'redeem':
                    await this.redeemCollateral(amount);
                    this.logTransaction('Redeem', amount + ' ' + document.getElementById('collateralType').value.toUpperCase());
                    break;
                case 'burn':
                    await this.burnDSC(amount);
                    this.logTransaction('Burn', amount + ' DSC');
                    break;
                case 'liquidate':
                    await this.liquidatePosition(amount);
                    this.logTransaction('Liquidate', amount + ' DSC');
                    break;
            }

            this.showStatus('Transaction completed successfully!', 'success');
            await this.updateUI();

        } catch (error) {
            console.error('Transaction failed:', error);
            this.showStatus(`Transaction failed: ${error.message}`, 'error');
        } finally {
            document.getElementById('executeBtn').disabled = false;
            document.getElementById('executeBtn').innerHTML = '⚡ Execute Transaction';
        }
    }

    async depositCollateral(amount) {
        const collateralType = document.getElementById('collateralType').value;
        const tokenAddress = collateralType === 'weth' ? this.contracts.weth : this.contracts.wbtc;
        const tokenContract = collateralType === 'weth' ? this.weth : this.wbtc;

        // First approve the DSC Engine to spend tokens
        const approveTx = await tokenContract.connect(this.signer).approve(this.contracts.dscEngine, ethers.parseEther(amount));
        await approveTx.wait();

        // Then deposit
        const depositTx = await this.dscEngine.depositCollateral(tokenAddress, ethers.parseEther(amount));
        await depositTx.wait();
    }

    async mintDSC(amount) {
        const mintTx = await this.dscEngine.mintDsc(ethers.parseEther(amount));
        await mintTx.wait();
    }

    async redeemCollateral(amount) {
        const collateralType = document.getElementById('collateralType').value;
        const tokenAddress = collateralType === 'weth' ? this.contracts.weth : this.contracts.wbtc;

        const redeemTx = await this.dscEngine.redeemCollateral(tokenAddress, ethers.parseEther(amount));
        await redeemTx.wait();
    }

    async burnDSC(amount) {
        // First approve DSC Engine to burn tokens
        const approveTx = await this.dsc.connect(this.signer).approve(this.contracts.dscEngine, ethers.parseEther(amount));
        await approveTx.wait();

        // Then burn
        const burnTx = await this.dscEngine.burnDsc(ethers.parseEther(amount));
        await burnTx.wait();
    }

    async liquidatePosition(amount) {
        const liquidateAddress = document.getElementById('liquidateAddress').value;
        const collateralType = document.getElementById('collateralType').value;
        const tokenAddress = collateralType === 'weth' ? this.contracts.weth : this.contracts.wbtc;

        if (!liquidateAddress || !ethers.isAddress(liquidateAddress)) {
            throw new Error('Please enter a valid address to liquidate');
        }

        // Check if the user can be liquidated (health factor < 1)
        const healthFactor = await this.dscEngine.healthFactor(liquidateAddress);
        if (Number(healthFactor) / 1e18 >= 1) {
            throw new Error('User is not eligible for liquidation (health factor >= 1)');
        }

        const liquidateTx = await this.dscEngine.liquidate(tokenAddress, liquidateAddress, ethers.parseEther(amount));
        await liquidateTx.wait();
    }

    async updateUI() {
        if (!this.provider) return;

        try {
            const userAddress = this.userAddress;
            if (userAddress) {
                document.getElementById('userAddress').textContent = `${userAddress.slice(0, 6)}...${userAddress.slice(-4)}`;
            }

            // Update protocol stats
            const totalSupply = await this.dsc.totalSupply();
            document.getElementById('totalSupply').textContent = ethers.formatEther(totalSupply) + ' DSC';

            const wethBalance = await this.weth.balanceOf(this.contracts.dscEngine);
            document.getElementById('wethDeposited').textContent = ethers.formatEther(wethBalance) + ' WETH';

            const wbtcBalance = await this.wbtc.balanceOf(this.contracts.dscEngine);
            document.getElementById('wbtcDeposited').textContent = ethers.formatEther(wbtcBalance) + ' WBTC';

            // Calculate protocol health (simplified)
            const totalCollateral = Number(wethBalance) + Number(wbtcBalance);
            const protocolHealth = totalCollateral > 0 ? (Number(totalSupply) / totalCollateral) * 100 : 0;
            document.getElementById('protocolHealth').textContent = protocolHealth.toFixed(1) + '%';

            // Update user stats
            const dscBalance = await this.dsc.balanceOf(userAddress);
            document.getElementById('dscBalance').textContent = ethers.formatEther(dscBalance) + ' DSC';

            let healthFactorValue = 0;
            try {
                const healthFactor = await this.dscEngine.healthFactor(userAddress);
                healthFactorValue = Number(healthFactor) / 1e18;
                document.getElementById('healthFactor').textContent = healthFactorValue.toFixed(2);

                // Calculate liquidation risk
                let riskLevel = 'Low';
                let riskColor = 'green';
                if (healthFactorValue < 1.2) {
                    riskLevel = 'High';
                    riskColor = 'red';
                } else if (healthFactorValue < 1.5) {
                    riskLevel = 'Medium';
                    riskColor = 'orange';
                }
                document.getElementById('liquidationRisk').textContent = riskLevel;
                document.getElementById('liquidationRisk').style.color = riskColor;
            } catch (error) {
                document.getElementById('healthFactor').textContent = 'No position';
                document.getElementById('liquidationRisk').textContent = 'N/A';
            }

            // Update collateral positions
            const userWethDeposited = await this.dscEngine.userToTokenToAmountDeposited(userAddress, this.contracts.weth);
            document.getElementById('userWethDeposited').textContent = ethers.formatEther(userWethDeposited) + ' WETH';

            const userWbtcDeposited = await this.dscEngine.userToTokenToAmountDeposited(userAddress, this.contracts.wbtc);
            document.getElementById('userWbtcDeposited').textContent = ethers.formatEther(userWbtcDeposited) + ' WBTC';

            // Calculate total collateral value using real price feeds
            const { ethPrice, btcPrice } = await this.getRealPrices();
            const wethValue = Number(userWethDeposited) * ethPrice;
            const wbtcValue = Number(userWbtcDeposited) * btcPrice;
            const totalCollateralValue = wethValue + wbtcValue;
            document.getElementById('totalCollateralValue').textContent = '$' + totalCollateralValue.toLocaleString();

            // Calculate max DSC mintable (simplified: collateral * 0.5 for 200% collateralization)
            const maxDscMintable = totalCollateralValue * 0.5;
            document.getElementById('maxDscMintable').textContent = maxDscMintable.toLocaleString() + ' DSC';

            // Calculate analytics
            const userCollateral = Number(userWethDeposited) + Number(userWbtcDeposited);
            const collateralRatio = userCollateral > 0 ? (totalCollateralValue / (Number(dscBalance) * 1)) * 100 : 0; // Simplified
            document.getElementById('collateralRatio').textContent = collateralRatio.toFixed(1) + '%';

            const utilizationRate = totalCollateral > 0 ? (Number(totalSupply) / totalCollateral) * 100 : 0;
            document.getElementById('utilizationRate').textContent = utilizationRate.toFixed(1) + '%';

            const userShare = totalCollateral > 0 ? (userCollateral / totalCollateral) * 100 : 0;
            document.getElementById('userShare').textContent = userShare.toFixed(1) + '%';

            // Update last activity (simplified - would need events in real app)
            document.getElementById('lastActivity').textContent = new Date().toLocaleTimeString();

            // Update charts with current data
            this.updateCharts(
                userWethDeposited,
                userWbtcDeposited,
                totalSupply,
                document.getElementById('healthFactor').textContent
            );

        } catch (error) {
            console.error('Failed to update UI:', error);
        }
    }

    logTransaction(action, amount, status = 'success') {
        const transaction = {
            action,
            amount,
            timestamp: new Date(),
            status
        };

        this.transactionHistory.unshift(transaction);
        if (this.transactionHistory.length > 10) {
            this.transactionHistory = this.transactionHistory.slice(0, 10);
        }

        this.updateTransactionHistory();
    }

    updateTransactionHistory() {
        const historyEl = document.getElementById('transactionHistory');

        if (this.transactionHistory.length === 0) {
            historyEl.innerHTML = '<div class="stat"><span class="stat-label">No transactions yet</span><span class="stat-value">-</span></div>';
            return;
        }

        historyEl.innerHTML = this.transactionHistory.map(tx => `
            <div class="stat">
                <span class="stat-label">${tx.action} ${tx.amount}</span>
                <span class="stat-value ${tx.status}">${tx.timestamp.toLocaleTimeString()}</span>
            </div>
        `).join('');
    }

    initCharts() {
        this.createCollateralChart();
        this.createHealthChart();
        this.createSupplyChart();
        this.createActivityChart();
    }

    createCollateralChart() {
        const ctx = document.getElementById('collateralChart').getContext('2d');
        this.charts.collateral = new ChartJS(ctx, {
            type: 'doughnut',
            data: {
                labels: ['WETH', 'WBTC'],
                datasets: [{
                    data: [0, 0],
                    backgroundColor: ['#667eea', '#7c3aed'],
                    borderWidth: 2
                }]
            },
            options: {
                responsive: true,
                plugins: {
                    legend: {
                        position: 'bottom',
                        labels: {
                            color: getComputedStyle(document.documentElement).getPropertyValue('--text-primary')
                        }
                    },
                    title: {
                        display: true,
                        text: 'Protocol Collateral Distribution',
                        color: getComputedStyle(document.documentElement).getPropertyValue('--text-primary')
                    }
                }
            }
        });
    }

    createHealthChart() {
        const ctx = document.getElementById('healthChart').getContext('2d');
        this.charts.health = new ChartJS(ctx, {
            type: 'line',
            data: {
                labels: [],
                datasets: [{
                    label: 'Health Factor',
                    data: [],
                    borderColor: '#4ade80',
                    backgroundColor: 'rgba(74, 222, 128, 0.1)',
                    tension: 0.4
                }]
            },
            options: {
                responsive: true,
                scales: {
                    x: {
                        ticks: {
                            color: getComputedStyle(document.documentElement).getPropertyValue('--text-secondary')
                        },
                        grid: {
                            color: getComputedStyle(document.documentElement).getPropertyValue('--border-color')
                        }
                    },
                    y: {
                        beginAtZero: true,
                        suggestedMax: 3,
                        ticks: {
                            color: getComputedStyle(document.documentElement).getPropertyValue('--text-secondary')
                        },
                        grid: {
                            color: getComputedStyle(document.documentElement).getPropertyValue('--border-color')
                        }
                    }
                },
                plugins: {
                    legend: {
                        labels: {
                            color: getComputedStyle(document.documentElement).getPropertyValue('--text-primary')
                        }
                    },
                    title: {
                        display: true,
                        text: 'Health Factor Over Time',
                        color: getComputedStyle(document.documentElement).getPropertyValue('--text-primary')
                    }
                }
            }
        });
    }

    createSupplyChart() {
        const ctx = document.getElementById('supplyChart').getContext('2d');
        this.charts.supply = new ChartJS(ctx, {
            type: 'bar',
            data: {
                labels: ['DSC Supply', 'Total Collateral'],
                datasets: [{
                    label: 'Amount',
                    data: [0, 0],
                    backgroundColor: ['#667eea', '#7c3aed'],
                    borderWidth: 1
                }]
            },
            options: {
                responsive: true,
                scales: {
                    x: {
                        ticks: {
                            color: getComputedStyle(document.documentElement).getPropertyValue('--text-secondary')
                        },
                        grid: {
                            color: getComputedStyle(document.documentElement).getPropertyValue('--border-color')
                        }
                    },
                    y: {
                        ticks: {
                            color: getComputedStyle(document.documentElement).getPropertyValue('--text-secondary')
                        },
                        grid: {
                            color: getComputedStyle(document.documentElement).getPropertyValue('--border-color')
                        }
                    }
                },
                plugins: {
                    legend: {
                        labels: {
                            color: getComputedStyle(document.documentElement).getPropertyValue('--text-primary')
                        }
                    },
                    title: {
                        display: true,
                        text: 'DSC Supply vs Collateral Value',
                        color: getComputedStyle(document.documentElement).getPropertyValue('--text-primary')
                    }
                }
            }
        });
    }

    createActivityChart() {
        const ctx = document.getElementById('activityChart').getContext('2d');
        this.charts.activity = new ChartJS(ctx, {
            type: 'line',
            data: {
                labels: [],
                datasets: [
                    {
                        label: 'Deposits',
                        data: [],
                        borderColor: '#4ade80',
                        backgroundColor: 'rgba(74, 222, 128, 0.1)',
                        tension: 0.4
                    },
                    {
                        label: 'Mints',
                        data: [],
                        borderColor: '#667eea',
                        backgroundColor: 'rgba(102, 126, 234, 0.1)',
                        tension: 0.4
                    },
                    {
                        label: 'Burns',
                        data: [],
                        borderColor: '#f87171',
                        backgroundColor: 'rgba(248, 113, 113, 0.1)',
                        tension: 0.4
                    }
                ]
            },
            options: {
                responsive: true,
                scales: {
                    x: {
                        ticks: {
                            color: getComputedStyle(document.documentElement).getPropertyValue('--text-secondary')
                        },
                        grid: {
                            color: getComputedStyle(document.documentElement).getPropertyValue('--border-color')
                        }
                    },
                    y: {
                        beginAtZero: true,
                        ticks: {
                            color: getComputedStyle(document.documentElement).getPropertyValue('--text-secondary')
                        },
                        grid: {
                            color: getComputedStyle(document.documentElement).getPropertyValue('--border-color')
                        }
                    }
                },
                plugins: {
                    legend: {
                        labels: {
                            color: getComputedStyle(document.documentElement).getPropertyValue('--text-primary')
                        }
                    },
                    title: {
                        display: true,
                        text: 'Protocol Activity (Last 10 Transactions)',
                        color: getComputedStyle(document.documentElement).getPropertyValue('--text-primary')
                    }
                }
            }
        });
    }

    async updateCharts(userWethDeposited, userWbtcDeposited, totalSupply, healthFactor) {
        try {
            const { ethPrice, btcPrice } = await this.getRealPrices();

            // Update collateral distribution chart (user's collateral in USD)
            const wethValue = Number(userWethDeposited) * ethPrice;
            const wbtcValue = Number(userWbtcDeposited) * btcPrice;

            if (this.charts.collateral) {
                this.charts.collateral.data.datasets[0].data = [wethValue, wbtcValue];
                this.charts.collateral.update();
            }

            // Update supply vs collateral chart
            const totalCollateralValue = wethValue + wbtcValue; // This is user's collateral, but chart shows protocol level
            // For now, we'll use user's data as representative
            if (this.charts.supply) {
                this.charts.supply.data.datasets[0].data = [Number(totalSupply), totalCollateralValue];
                this.charts.supply.update();
            }

            // Update health factor chart (add current point)
            if (this.charts.health) {
                const now = new Date().toLocaleTimeString();
                this.charts.health.data.labels.push(now);
                this.charts.health.data.datasets[0].data.push(Number(healthFactor));

                // Keep only last 20 points
                if (this.charts.health.data.labels.length > 20) {
                    this.charts.health.data.labels.shift();
                    this.charts.health.data.datasets[0].data.shift();
                }
                this.charts.health.update();
            }

            // Update activity chart based on transaction history
            if (this.charts.activity) {
                const deposits = this.transactionHistory.filter(tx => tx.action.includes('Deposit')).length;
                const mints = this.transactionHistory.filter(tx => tx.action.includes('Mint')).length;
                const burns = this.transactionHistory.filter(tx => tx.action.includes('Burn')).length;

                const now = new Date().toLocaleTimeString();
                this.charts.activity.data.labels.push(now);
                this.charts.activity.data.datasets[0].data.push(deposits);
                this.charts.activity.data.datasets[1].data.push(mints);
                this.charts.activity.data.datasets[2].data.push(burns);

                // Keep only last 10 points
                if (this.charts.activity.data.labels.length > 10) {
                    this.charts.activity.data.labels.shift();
                    this.charts.activity.data.datasets.forEach(dataset => dataset.data.shift());
                }
                this.charts.activity.update();
            }
        } catch (error) {
            console.error('Failed to update charts:', error);
        }
    }

    setupContractEventListeners() {
        // Listen for DSC transfers (mints and burns)
        this.contracts.dsc.on('Transfer', (from, to, amount) => {
            const amountFormatted = ethers.formatEther(amount);
            if (from === ethers.ZeroAddress) {
                // Mint event
                this.logTransaction(`Mint DSC`, amountFormatted);
            } else if (to === ethers.ZeroAddress) {
                // Burn event
                this.logTransaction(`Burn DSC`, amountFormatted);
            }
            // Update UI after any transfer
            setTimeout(() => this.updateUI(), 1000);
        });

        // Listen for collateral deposits
        this.contracts.dscEngine.on('CollateralDeposited', (user, amount) => {
            const amountFormatted = ethers.formatEther(amount);
            this.logTransaction(`Deposit Collateral`, amountFormatted);
            // Update UI after deposit
            setTimeout(() => this.updateUI(), 1000);
        });

        // Listen for collateral redeems
        this.contracts.dscEngine.on('CollateralRedeemed', (token, amount, from, to) => {
            const amountFormatted = ethers.formatEther(amount);
            this.logTransaction(`Redeem Collateral`, amountFormatted);
            // Update UI after redeem
            setTimeout(() => this.updateUI(), 1000);
        });
    }

    async getRealPrices() {
        try {
            const [ethRoundData, btcRoundData] = await Promise.all([
                this.ethPriceFeed.latestRoundData(),
                this.btcPriceFeed.latestRoundData()
            ]);

            // Chainlink prices are in 8 decimals
            const ethPrice = Number(ethRoundData.answer) / 1e8;
            const btcPrice = Number(btcRoundData.answer) / 1e8;

            return { ethPrice, btcPrice };
        } catch (error) {
            console.warn('Failed to get real prices, using fallback:', error);
            // Fallback prices
            return { ethPrice: 2000, btcPrice: 60000 };
        }
    }
}

// Initialize the frontend when the page loads
document.addEventListener('DOMContentLoaded', () => {
    new DSCFrontend();
});