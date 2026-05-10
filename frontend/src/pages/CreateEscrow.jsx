import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../api/axios';
import { useAuth } from '../context/AuthContext';
import { useSolana } from '../context/SolanaProvider';
import { ArrowLeft, Send, Calendar, DollarSign, Users } from 'lucide-react';
import { motion } from 'framer-motion';
import { Buffer } from 'buffer';
import { PublicKey, SystemProgram } from '@solana/web3.js';
import { Program, AnchorProvider } from '@coral-xyz/anchor';
import idl from '../utils/idl.json';

const PROGRAM_ID_STR =
  import.meta.env.VITE_PROGRAM_ID || '11111111111111111111111111111111';

const PROGRAM_NOT_CONFIGURED =
  PROGRAM_ID_STR === '11111111111111111111111111111111';

const CreateEscrow = () => {
  const [freelancers, setFreelancers] = useState([]);
  const [freelancerId, setFreelancerId] = useState('');
  const [amount, setAmount] = useState('');
  const [deadline, setDeadline] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const { user } = useAuth();
  const { wallet, connection, connectWallet } = useSolana();
  const navigate = useNavigate();

  useEffect(() => {
    fetchFreelancers();
  }, []);

  const fetchFreelancers = async () => {
    try {
      const res = await api.get('/auth/freelancers');
      setFreelancers(res.data);
    } catch (err) {
      console.error('Failed to fetch freelancers');
    }
  };

  const getProgram = () => {
    if (!wallet?.publicKey) {
      throw new Error('Wallet not connected');
    }

    const provider = new AnchorProvider(connection, wallet, {
      commitment: 'confirmed',
    });

    const programId = new PublicKey(PROGRAM_ID_STR);
    return new Program(idl, programId, provider);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');

    try {
      // 1. Ensure wallet connected
      if (!wallet?.publicKey) {
        const result = await connectWallet();
        if (!result?.address) {
          throw new Error('Wallet connection required');
        }
      }

      const clientPubkey = wallet.publicKey;

      if (!clientPubkey) {
        throw new Error('Wallet not ready');
      }

      // 2. Validate freelancer
      const freelancer = freelancers.find(
        (f) => f.id === parseInt(freelancerId)
      );

      if (!freelancer?.wallet_address) {
        throw new Error('Freelancer wallet not found');
      }

      let freelancerPubkey;
      try {
        freelancerPubkey = new PublicKey(freelancer.wallet_address);
      } catch (err) {
        throw new Error('Invalid freelancer wallet address');
      }

      // 3. Program config check
      if (PROGRAM_NOT_CONFIGURED) {
        throw new Error(
          'Solana program ID not configured. Set VITE_PROGRAM_ID'
        );
      }

      const lamports = Math.floor(parseFloat(amount) * 1e9);

      // 4. PDA creation (safe)
      const [escrowPda] = PublicKey.findProgramAddressSync(
        [
          Buffer.from('escrow'),
          clientPubkey.toBuffer(),
          freelancerPubkey.toBuffer(),
        ],
        new PublicKey(PROGRAM_ID_STR)
      );

      // 5. Anchor program
      const provider = new AnchorProvider(connection, wallet, {
        commitment: 'confirmed',
      });

      const program = new Program(
        idl,
        new PublicKey(PROGRAM_ID_STR),
        provider
      );

      // 6. Call smart contract
      await program.methods
        .initializeEscrow(lamports, clientPubkey, freelancerPubkey)
        .accounts({
          escrowAccount: escrowPda,
          payer: clientPubkey,
          client: clientPubkey,
          freelancer: freelancerPubkey,
          systemProgram: SystemProgram.programId,
        })
        .rpc();

      // 7. Save to backend
      const payload = {
        client_id: user.id,
        freelancer_id: parseInt(freelancerId),
        amount: lamports,
        deadline_timestamp: Math.floor(
          new Date(deadline).getTime() / 1000
        ),
        solana_escrow_pda: escrowPda.toString(),
      };

      await api.post('/escrow/create', payload);

      navigate('/dashboard');
    } catch (err) {
      console.error('Escrow creation error:', err);
      setError(err.message || 'Failed to create escrow');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="container mx-auto px-4 py-12 max-w-2xl">
      <button
        onClick={() => navigate(-1)}
        className="flex items-center gap-2 text-muted hover:text-white mb-8"
      >
        <ArrowLeft size={18} /> Back
      </button>

      <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
        <h1 className="text-4xl mb-8">
          Create <span className="text-gradient">Escrow</span>
        </h1>

        {PROGRAM_NOT_CONFIGURED && (
          <div className="p-4 mb-4 bg-yellow-500/10 text-yellow-300">
            Program ID not configured
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Freelancer */}
          <div>
            <label className="flex gap-2 mb-2">
              <Users size={16} /> Freelancer
            </label>
            <select
              value={freelancerId}
              onChange={(e) => setFreelancerId(e.target.value)}
              className="form-control-premium"
              required
            >
              <option value="">Select</option>
              {freelancers.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.name}
                </option>
              ))}
            </select>
          </div>

          {/* Amount + Deadline */}
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="flex gap-2 mb-2">
                <DollarSign size={16} /> Amount
              </label>
              <input
                type="number"
                step="0.01"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                className="form-control-premium"
                required
              />
            </div>

            <div>
              <label className="flex gap-2 mb-2">
                <Calendar size={16} /> Deadline
              </label>
              <input
                type="date"
                value={deadline}
                onChange={(e) => setDeadline(e.target.value)}
                className="form-control-premium"
                required
              />
            </div>
          </div>

          {error && (
            <div className="text-red-400 bg-red-500/10 p-2 rounded">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={loading || PROGRAM_NOT_CONFIGURED}
            className="btn-premium w-full"
          >
            {loading ? 'Creating...' : 'Create Escrow'}
            <Send size={18} />
          </button>
        </form>
      </motion.div>
    </div>
  );
};

export default CreateEscrow;