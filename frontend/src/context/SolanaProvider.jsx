import React, { createContext, useContext, useState, useCallback } from 'react';
import { Connection, PublicKey, clusterApiUrl } from '@solana/web3.js';

const SolanaContext = createContext(null);

export const useSolana = () => useContext(SolanaContext);

// Phantom wallet adapter for Anchor
class PhantomWalletAdapter {
    constructor(phantom) {
        this.phantom = phantom;
        this.publicKey = null;
    }

    async connect() {
        const response = await this.phantom.connect();
        this.publicKey = response.publicKey;
        return this.publicKey;
    }

    async disconnect() {
        await this.phantom.disconnect();
        this.publicKey = null;
    }

    async signTransaction(tx) {
        return await this.phantom.signTransaction(tx);
    }

    async signAllTransactions(txs) {
        return await this.phantom.signAllTransactions(txs);
    }

    async signMessage(msg) {
        return await this.phantom.signMessage(msg);
    }
}

export const SolanaProvider = ({ children }) => {
    const [walletAddress, setWalletAddress] = useState(null);
    const [wallet, setWallet] = useState(null);
    const connection = new Connection(clusterApiUrl('devnet'), 'confirmed');

    const connectWallet = useCallback(async () => {
        if (!window.solana || !window.solana.isPhantom) {
            alert('Phantom wallet not found! Please install it from https://phantom.app');
            return { address: null, adapter: null };
        }
        try {
            const response = await window.solana.connect();
            const address = response.publicKey.toString();
            const adapter = new PhantomWalletAdapter(window.solana);
            adapter.publicKey = response.publicKey;
            setWallet(adapter);
            setWalletAddress(address);
            return { address, adapter };
        } catch (err) {
            console.error('Wallet connection failed:', err);
            return { address: null, adapter: null };
        }
    }, []);

    const disconnectWallet = useCallback(async () => {
        if (window.solana) {
            await window.solana.disconnect();
            setWallet(null);
            setWalletAddress(null);
        }
    }, []);

    return (
        <SolanaContext.Provider value={{ walletAddress, wallet, connection, connectWallet, disconnectWallet }}>
            {children}
        </SolanaContext.Provider>
    );
};
