import React, { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import api from '../api/axios';
import { useAuth } from '../context/AuthContext';
import { useSolana } from '../context/SolanaProvider';
import { ArrowLeft, Wallet, CheckCircle, GitPullRequest, ExternalLink, Clock, Zap, AlertCircle } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  PublicKey,
  SystemProgram,
  Transaction,
  LAMPORTS_PER_SOL,
} from '@solana/web3.js';
import { Program, AnchorProvider } from '@coral-xyz/anchor';
import idl from '../utils/idl.json';

const PROGRAM_ID_STR = import.meta.env.VITE_PROGRAM_ID || '11111111111111111111111111111111';
const PLATFORM_WALLET = import.meta.env.VITE_PLATFORM_WALLET || '11111111111111111111111111111111';
const PLATFORM_FEE_PERCENT = 3;
const PROGRAM_NOT_CONFIGURED = PROGRAM_ID_STR === '11111111111111111111111111111111';
const PLATFORM_NOT_CONFIGURED = PLATFORM_WALLET === '11111111111111111111111111111111';

const EscrowDetails = () => {
  const { id } = useParams();
  const [escrow, setEscrow] = useState(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [githubLink, setGithubLink] = useState('');
  const [notes, setNotes] = useState('');
  const [txStatus, setTxStatus] = useState(null); // null | 'pending' | 'success' | 'error'
  const [txHash, setTxHash] = useState(null);

  const { user } = useAuth();
  const { walletAddress, wallet, connection, connectWallet } = useSolana();
  const navigate = useNavigate();

  const getProgram = () => {
    if (!wallet || !wallet.publicKey) {
      throw new Error('Wallet not connected. Please connect your wallet first.');
    }
    const provider = new AnchorProvider(connection, wallet, { commitment: 'confirmed' });
    const programId = new PublicKey(PROGRAM_ID_STR);
    return new Program(idl, programId, provider);
  };

  useEffect(() => {
    fetchEscrow();
  }, [id]);

  const fetchEscrow = async () => {
    try {
      const res = await api.get(`/escrow/${id}`);
      setEscrow(res.data);
      if (res.data.github_link) setGithubLink(res.data.github_link);
      if (res.data.notes) setNotes(res.data.notes);
    } catch (err) {
      console.error('Failed to fetch escrow details');
    } finally {
      setLoading(false);
    }
  };

  // ---- Real Solana Transaction (SOL transfer to escrow/freelancer) ----
  const sendSolTransaction = async (toAddress, lamports) => {
    let address = walletAddress;
    let walletAdapter = wallet;

    if (!address) {
      const result = await connectWallet();
      if (!result || !result.address) return null;
      address = result.address;
      walletAdapter = result.adapter;
    }

    const fromPubkey = new PublicKey(address);
    const toPubkey = new PublicKey(toAddress);

    const transaction = new Transaction().add(
      SystemProgram.transfer({
        fromPubkey,
        toPubkey,
        lamports,
      })
    );

    const { blockhash, lastValidBlockHeight } = await connection.getLatestBlockhash();
    transaction.recentBlockhash = blockhash;
    transaction.feePayer = fromPubkey;

    if (!walletAdapter || !walletAdapter.signTransaction) {
      throw new Error('Wallet adapter not properly initialized');
    }

    const signed = await walletAdapter.signTransaction(transaction);
    const signature = await connection.sendRawTransaction(signed.serialize());
    await connection.confirmTransaction({ signature, blockhash, lastValidBlockHeight });

    return signature;
  };

  const handleFund = async () => {
    setSubmitting(true);
    setTxStatus('pending');
    try {
      let address = walletAddress;
      let walletAdapter = wallet;

      if (!address) {
        const result = await connectWallet();
        if (!result || !result.address) { setSubmitting(false); setTxStatus(null); return; }
        address = result.address;
        walletAdapter = result.adapter;
      }

      if (PROGRAM_NOT_CONFIGURED) {
        throw new Error('Solana program ID is not configured. Set VITE_PROGRAM_ID in your frontend environment.');
      }

      if (!walletAdapter || !walletAdapter.publicKey) {
        throw new Error('Wallet adapter not properly initialized');
      }

      const clientPubkey = new PublicKey(address);
      const freelancerPubkey = new PublicKey(escrow.freelancer_wallet || '11111111111111111111111111111111');
      const escrowPda = new PublicKey(escrow.solana_escrow_pda);

      // Create provider with wallet adapter
      const provider = new AnchorProvider(connection, walletAdapter, { commitment: 'confirmed' });
      const programId = new PublicKey(PROGRAM_ID_STR);
      const program = new Program(idl, programId, provider);

      const tx = await program.methods
        .fundEscrow()
        .accounts({
          escrowAccount: escrowPda,
          client: clientPubkey,
          systemProgram: SystemProgram.programId,
        })
        .rpc();

      setTxHash(tx);
      await api.post('/escrow/fund', { escrow_id: parseInt(id), tx_hash: tx });
      setTxStatus('success');
      await fetchEscrow();
    } catch (err) {
      console.error(err);
      setTxStatus('error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleComplete = async () => {
    setSubmitting(true);
    setTxStatus('pending');
    try {
      let address = walletAddress;
      let walletAdapter = wallet;

      if (!address) {
        const result = await connectWallet();
        if (!result || !result.address) { setSubmitting(false); setTxStatus(null); return; }
        address = result.address;
        walletAdapter = result.adapter;
      }

      if (!walletAdapter || !walletAdapter.publicKey) {
        throw new Error('Wallet adapter not properly initialized');
      }

      const clientPubkey = new PublicKey(address);
      const freelancerPubkey = new PublicKey(escrow.freelancer_wallet);
      const escrowPda = new PublicKey(escrow.solana_escrow_pda);
      
      if (PLATFORM_WALLET === '11111111111111111111111111111111') {
        throw new Error('Platform wallet is not configured. Set VITE_PLATFORM_WALLET in your frontend environment.');
      }

      const platformPubkey = new PublicKey(PLATFORM_WALLET);

      // Create provider with wallet adapter
      const provider = new AnchorProvider(connection, walletAdapter, { commitment: 'confirmed' });
      const programId = new PublicKey(PROGRAM_ID_STR);
      const program = new Program(idl, programId, provider);

      const tx = await program.methods
        .releaseFunds()
        .accounts({
          escrowAccount: escrowPda,
          client: clientPubkey,
          freelancer: freelancerPubkey,
          platform: platformPubkey,
        })
        .rpc();

      setTxHash(tx);
      await api.post('/escrow/complete', { escrow_id: parseInt(id), tx_hash: tx });
      setTxStatus('success');
      await fetchEscrow();
    } catch (err) {
      console.error(err);
      setTxStatus('error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubmitWork = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await api.post('/escrow/submit', {
        escrow_id: parseInt(id),
        github_link: githubLink,
        notes,
      });
      await fetchEscrow();
    } catch (err) {
      alert('Submission failed');
    } finally {
      setSubmitting(false);
    }
  };

  const getStatusColor = (status) => {
    const map = { created: '#94a3b8', funded: '#00ffa3', submitted: '#03e1ff', completed: '#00ffa3' };
    return map[status] || '#94a3b8';
  };

  if (loading) return (
    <div className="flex items-center justify-center min-h-screen">
      <div className="text-center">
        <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-mint mx-auto mb-4"></div>
        <p className="text-muted">Loading escrow...</p>
      </div>
    </div>
  );

  if (!escrow) return (
    <div className="flex items-center justify-center min-h-screen">
      <div className="glass-card p-8 text-center">
        <AlertCircle size={40} className="mx-auto mb-4 text-red-400" />
        <p className="text-red-400">Escrow not found</p>
      </div>
    </div>
  );

  return (
    <div className="container mx-auto px-4 py-10 max-w-5xl">
      <button
        onClick={() => navigate('/dashboard')}
        className="flex items-center gap-2 text-muted hover:text-white transition-colors mb-8 bg-transparent border-0 cursor-pointer"
      >
        <ArrowLeft size={18} /> Back to Dashboard
      </button>

      {/* TX Status Banner */}
      <AnimatePresence>
        {txStatus && (
          <motion.div
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            className={`mb-6 p-4 rounded-xl flex items-center gap-3 ${
              txStatus === 'pending' ? 'bg-yellow-500/10 border border-yellow-500/30 text-yellow-300' :
              txStatus === 'success' ? 'bg-green-500/10 border border-green-500/30 text-green-300' :
              'bg-red-500/10 border border-red-500/30 text-red-400'
            }`}
          >
            {txStatus === 'pending' && <div className="animate-spin rounded-full h-4 w-4 border-t-2 border-yellow-300" />}
            {txStatus === 'success' && <CheckCircle size={18} />}
            {txStatus === 'error' && <AlertCircle size={18} />}
            <span className="text-sm font-medium">
              {txStatus === 'pending' && 'Sending transaction to Solana Devnet...'}
              {txStatus === 'success' && txHash ? (
                <span>Transaction confirmed! <a href={`https://solscan.io/tx/${txHash}?cluster=devnet`} target="_blank" rel="noopener noreferrer" className="underline">View on Solscan</a></span>
              ) : txStatus === 'success' ? 'Transaction confirmed!' : null}
              {txStatus === 'error' && 'Transaction failed. Please try again.'}
            </span>
          </motion.div>
        )}
      </AnimatePresence>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Main Info */}
        <div className="lg:col-span-2 space-y-6">
          <motion.div animate={{ opacity: 1 }} className="glass-card">
            <div className="flex justify-between items-start mb-6">
              <div>
                <span className="text-xs text-muted block mb-2 uppercase tracking-widest">Escrow Agreement</span>
                <h1 className="text-3xl font-bold">Project #{escrow.id}</h1>
              </div>
              <div className="text-right">
                <span className="text-3xl font-bold text-mint">{(escrow.amount / LAMPORTS_PER_SOL).toFixed(4)}</span>
                <span className="text-muted ml-2">SOL</span>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-6 py-5 border-y border-white/5 mb-6">
              <div>
                <p className="text-xs text-muted mb-2">Status</p>
                <span className="font-semibold capitalize" style={{ color: getStatusColor(escrow.status) }}>
                  ● {escrow.status}
                </span>
              </div>
              <div>
                <p className="text-xs text-muted mb-2">Deadline</p>
                <p className="font-semibold">{new Date(escrow.deadline).toLocaleDateString()}</p>
              </div>
            </div>

            <div>
              <p className="text-xs text-muted mb-3 uppercase tracking-widest">On-Chain Transaction</p>
              {escrow.solana_tx ? (
                <a
                  href={`https://solscan.io/tx/${escrow.solana_tx}?cluster=devnet`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center gap-3 bg-black/30 p-3 rounded-xl border border-white/5 hover:border-mint/30 transition-colors group"
                >
                  <ExternalLink size={16} className="text-mint shrink-0" />
                  <span className="text-xs font-mono truncate text-muted group-hover:text-white">{escrow.solana_tx}</span>
                </a>
              ) : (
                <p className="text-sm italic text-muted">No transactions recorded yet.</p>
              )}
            </div>
          </motion.div>

          {/* Wallet Address Display */}
          {walletAddress && (
            <div className="glass-card py-3 px-4 flex items-center gap-3">
              <Zap size={14} className="text-mint shrink-0" />
              <p className="text-xs text-muted">Connected: <span className="text-white font-mono">{walletAddress.slice(0,6)}...{walletAddress.slice(-4)}</span></p>
            </div>
          )}

          <div className="glass-card p-4 border border-white/10 bg-slate-950/50">
            <p className="text-xs uppercase tracking-[0.3em] text-muted mb-3">Platform settings</p>
            <div className="space-y-2 text-sm">
              <p>Platform fee: <span className="font-semibold">{PLATFORM_FEE_PERCENT}%</span></p>
              <p>Platform wallet: <span className="font-mono break-all">{PLATFORM_NOT_CONFIGURED ? 'Not configured' : PLATFORM_WALLET}</span></p>
              {PLATFORM_NOT_CONFIGURED && (
                <p className="text-xs text-yellow-300">Set <code className="bg-white/5 px-1 rounded">VITE_PLATFORM_WALLET</code> in your frontend environment to enable release funds transactions.</p>
              )}
              {PROGRAM_NOT_CONFIGURED && (
                <p className="text-xs text-yellow-300">Set <code className="bg-white/5 px-1 rounded">VITE_PROGRAM_ID</code> in your frontend environment before funding or releasing escrow.</p>
              )}
            </div>
          </div>

          {/* Work Submission */}
          {(escrow.status === 'funded' || escrow.status === 'submitted') && (
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              className="glass-card"
            >
              <h3 className="text-xl mb-4 flex items-center gap-3">
                <GitPullRequest className="text-blue-400" size={20} />
                Work Submission
              </h3>

              {escrow.status === 'submitted' ? (
                <div className="space-y-4">
                  <div className="bg-black/30 p-4 rounded-xl border border-white/5">
                    <p className="text-xs text-muted mb-2 uppercase tracking-widest">Deliverables</p>
                    <a
                      href={githubLink}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-mint hover:underline flex items-center gap-2 text-sm"
                    >
                      <ExternalLink size={14} /> {githubLink}
                    </a>
                  </div>
                  {user.role === 'client' && (
                    <button
                      onClick={handleComplete}
                      disabled={submitting}
                      className="btn-premium w-full justify-center h-11"
                    >
                      {submitting ? 'Processing...' : '✓ Release Funds to Freelancer'}
                    </button>
                  )}
                </div>
              ) : user.role === 'freelancer' ? (
                <form onSubmit={handleSubmitWork} className="space-y-4">
                  <div>
                    <label>GitHub Repository URL</label>
                    <input
                      type="url"
                      value={githubLink}
                      onChange={(e) => setGithubLink(e.target.value)}
                      className="form-control-premium"
                      placeholder="https://github.com/..."
                      required
                    />
                  </div>
                  <div>
                    <label>Additional Notes</label>
                    <textarea
                      value={notes}
                      onChange={(e) => setNotes(e.target.value)}
                      className="form-control-premium h-24 resize-none"
                      placeholder="Describe your work..."
                    />
                  </div>
                  <button type="submit" disabled={submitting} className="btn-premium w-full justify-center h-11">
                    {submitting ? 'Submitting...' : 'Submit Work for Review'}
                  </button>
                </form>
              ) : (
                <div className="text-center py-8 opacity-40">
                  <div className="flex justify-center mb-3"><Clock size={32} /></div>
                  <p className="text-sm">Waiting for freelancer to submit work...</p>
                </div>
              )}
            </motion.div>
          )}
        </div>

        {/* Sidebar Actions */}
        <div className="space-y-6">
          <div className="glass-card">
            <h3 className="text-base font-semibold mb-4">Actions</h3>

            {escrow.status === 'created' && user.id === escrow.client_id && (
              <div className="space-y-3">
                {!walletAddress && (
                  <button
                    onClick={connectWallet}
                    className="btn-outline-premium w-full justify-center flex items-center gap-2 h-10 text-sm"
                  >
                    <Wallet size={16} /> Connect Phantom
                  </button>
                )}
                <button
                  onClick={handleFund}
                  disabled={submitting}
                  className="btn-premium w-full justify-center flex items-center gap-2 h-11"
                >
                  <Wallet size={16} />
                  {submitting ? 'Sending...' : `Fund ${(escrow.amount / LAMPORTS_PER_SOL).toFixed(4)} SOL`}
                </button>
                <p className="text-xs text-muted text-center">
                  This will send real Devnet SOL via Phantom.
                </p>
              </div>
            )}

            {escrow.status === 'completed' && (
              <div className="text-center py-4">
                <CheckCircle size={36} className="mx-auto mb-2 text-mint" />
                <p className="font-bold text-mint">Completed</p>
                <p className="text-xs text-muted mt-1">Funds have been released.</p>
              </div>
            )}

            {escrow.status === 'funded' && (
              <div className="text-center py-4 opacity-60">
                <div className="flex justify-center mb-2"><Clock size={28} /></div>
                <p className="text-sm">Escrow is funded. Awaiting work submission.</p>
              </div>
            )}
          </div>

          {/* Devnet Notice */}
          <div className="glass-card py-4 px-4 border border-yellow-500/20 bg-yellow-500/5">
            <p className="text-xs text-yellow-400 font-semibold mb-1">⚠ Devnet Mode</p>
            <p className="text-xs text-muted">Transactions use Solana Devnet. No real funds are at risk.</p>
          </div>
        </div>
      </div>
    </div>
  );
};

export default EscrowDetails;
