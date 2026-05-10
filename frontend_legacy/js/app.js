const API_BASE = 'http://127.0.0.1:8080/api';

// --- AUTHENTICATION ---
if (document.getElementById('form-login')) {
    document.getElementById('form-login').addEventListener('submit', async (e) => {
        e.preventDefault();
        const email = document.getElementById('login-email').value;
        const password = document.getElementById('login-password').value;

        try {
            const res = await fetch(`${API_BASE}/auth/login`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ email, password })
            });

            if (res.ok) {
                const data = await res.json();
                localStorage.setItem('token', data.token);
                localStorage.setItem('user', JSON.stringify(data.user));
                window.location.href = 'dashboard.html';
            } else {
                showAlert('auth-alert', 'Invalid credentials', 'danger');
            }
        } catch (error) {
            showAlert('auth-alert', 'Server error', 'danger');
        }
    });
}

if (document.getElementById('form-register')) {
    document.getElementById('form-register').addEventListener('submit', async (e) => {
        e.preventDefault();
        const payload = {
            name: document.getElementById('reg-name').value,
            email: document.getElementById('reg-email').value,
            password: document.getElementById('reg-password').value,
            role: document.getElementById('reg-role').value,
            wallet_address: null
        };

        try {
            const res = await fetch(`${API_BASE}/auth/register`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload)
            });

            if (res.ok) {
                showAlert('auth-alert', 'Registration successful! Please login.', 'success');
                setTimeout(showLogin, 2000);
            } else {
                showAlert('auth-alert', 'Registration failed', 'danger');
            }
        } catch (error) {
            showAlert('auth-alert', 'Server error', 'danger');
        }
    });
}

// --- ESCROW CREATION ---
if (document.getElementById('form-create-escrow')) {
    document.getElementById('form-create-escrow').addEventListener('submit', async (e) => {
        e.preventDefault();
        const user = JSON.parse(localStorage.getItem('user'));
        
        const payload = {
            client_id: user.id,
            freelancer_id: parseInt(document.getElementById('escrow-freelancer').value),
            amount: parseInt(parseFloat(document.getElementById('escrow-amount').value) * 1e9), // convert to lamports
            deadline_timestamp: Math.floor(new Date(document.getElementById('escrow-deadline').value).getTime() / 1000)
        };

        try {
            const res = await fetch(`${API_BASE}/escrow/create`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload)
            });

            if (res.ok) {
                showAlert('create-alert', 'Escrow Created!', 'success');
                setTimeout(() => { window.location.href = 'dashboard.html'; }, 1500);
            } else {
                showAlert('create-alert', 'Failed to create escrow', 'danger');
            }
        } catch (error) {
            showAlert('create-alert', 'Server error', 'danger');
        }
    });
}

// --- WEB3 (PHANTOM) INTEGRATION ---
let provider = null;

async function connectPhantom() {
    if ("solana" in window) {
        provider = window.solana;
        if (provider.isPhantom) {
            try {
                const resp = await provider.connect();
                console.log("Wallet Connected:", resp.publicKey.toString());
                document.getElementById('btn-connect-wallet').innerText = 'Connected: ' + resp.publicKey.toString().slice(0,6) + '...';
                return resp.publicKey;
            } catch (err) {
                console.error("Connection cancelled");
            }
        }
    } else {
        alert("Phantom Wallet not found! Please install it.");
    }
}

// Mock functions for UI demo purposes, as full Web3 TX requires actual contract deployment
async function fundEscrowMock() {
    await connectPhantom();
    alert("Simulating Phantom Transaction... Please approve in extension (Mock)");
    setTimeout(async () => {
        const payload = { escrow_id: 1, tx_hash: "mock_tx_hash_123" };
        const res = await fetch(`${API_BASE}/escrow/fund`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
        });
        if(res.ok) {
            alert("Funded via Smart Contract and Backend updated!");
            location.reload();
        }
    }, 2000);
}

if (document.getElementById('form-submit-work')) {
    document.getElementById('form-submit-work').addEventListener('submit', async (e) => {
        e.preventDefault();
        const payload = {
            escrow_id: 1, // mock
            github_link: document.getElementById('submit-link').value,
            notes: document.getElementById('submit-notes').value
        };
        const res = await fetch(`${API_BASE}/escrow/submit`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
        });
        if(res.ok) {
            alert("Work submitted!");
            location.reload();
        }
    });
}

async function completeEscrowMock() {
    await connectPhantom();
    alert("Simulating Release Funds TX...");
    setTimeout(async () => {
        const payload = { escrow_id: 1, tx_hash: "mock_tx_hash_release" };
        const res = await fetch(`${API_BASE}/escrow/complete`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
        });
        if(res.ok) {
            alert("Funds released to freelancer & platform fee deducted!");
            location.reload();
        }
    }, 2000);
}

// --- UTILS ---
function requireAuth() {
    if (!localStorage.getItem('token')) {
        window.location.href = 'index.html';
    }
}

function logout() {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    window.location.href = 'index.html';
}

function showAlert(elementId, message, type) {
    const alertEl = document.getElementById(elementId);
    alertEl.className = `alert alert-${type} mt-3`;
    alertEl.innerText = message;
    alertEl.classList.remove('d-none');
}
