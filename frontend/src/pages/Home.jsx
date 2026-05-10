import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../api/axios';
import { useAuth } from '../context/AuthContext';
import { Shield, ArrowRight, UserPlus, LogIn } from 'lucide-react';
import { motion } from 'framer-motion';

const Home = () => {
  const [isLogin, setIsLogin] = useState(true);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [role, setRole] = useState('client');
  const [walletAddress, setWalletAddress] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  
  const { login } = useAuth();
  const navigate = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      if (isLogin) {
        const res = await api.post('/auth/login', { email, password });
        login(res.data.user, res.data.token);
        navigate('/dashboard');
      } else {
        await api.post('/auth/register', {
          name,
          email,
          password,
          role,
          wallet_address: role === 'freelancer' ? walletAddress || null : null,
        });
        setIsLogin(true);
        setError('Account created! Please log in.');
      }
    } catch (err) {
      setError(err.response?.data || 'Something went wrong');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="container mx-auto px-4 py-20 min-h-[calc(100vh-80px)] flex flex-col md:flex-row items-center justify-center gap-12">
      <motion.div 
        initial={{ opacity: 0, x: -30 }}
        animate={{ opacity: 1, x: 0 }}
        className="flex-1 text-center md:text-left"
      >
        <h1 className="text-6xl md:text-7xl font-bold mb-6">
          Trustless <span className="text-gradient">Agreements</span>
        </h1>
        <p className='text-xl text-muted mb-8 max-w-xl'>
            University of Management and Technology
        </p>
        <p className="text-xl text-muted mb-8 max-w-xl">
          The ultimate hybrid platform combining the ease of Web2 with the uncompromised security of Solana Web3 smart contracts.
        </p>
        <div className="flex flex-wrap gap-4 justify-center md:justify-start">
          <div className="flex items-center gap-2 bg-glass px-4 py-2 rounded-full border border-glass-border">
            <Shield className="text-mint" size={20} />
            <span className="text-sm">Secured by Solana</span>
          </div>
        </div>
      </motion.div>

      <motion.div 
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        className="w-full max-w-md"
      >
        <div className="glass-card p-8">
          <div className="flex gap-4 mb-8">
            <button 
              onClick={() => setIsLogin(true)}
              className={`flex-1 py-2 text-sm font-semibold rounded-lg transition-all ${isLogin ? 'bg-glass border-mint border text-mint' : 'text-muted border border-transparent'}`}
            >
              Login
            </button>
            <button 
              onClick={() => setIsLogin(false)}
              className={`flex-1 py-2 text-sm font-semibold rounded-lg transition-all ${!isLogin ? 'bg-glass border-mint border text-mint' : 'text-muted border border-transparent'}`}
            >
              Register
            </button>
          </div>

          <h2 className="text-2xl mb-6">{isLogin ? 'Welcome Back' : 'Create Account'}</h2>

          <form onSubmit={handleSubmit} className="space-y-4">
            {!isLogin && (
              <div>
                <label className="block text-sm text-muted mb-2">Full Name</label>
                <input 
                  type="text" 
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="form-control-premium" 
                  placeholder="John Doe"
                  required 
                />
              </div>
            )}
            <div>
              <label className="block text-sm text-muted mb-2">Email Address</label>
              <input 
                type="email" 
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="form-control-premium" 
                placeholder="name@example.com"
                required 
              />
            </div>
            <div>
              <label className="block text-sm text-muted mb-2">Password</label>
              <input 
                type="password" 
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="form-control-premium" 
                placeholder="••••••••"
                required 
              />
            </div>
            {!isLogin && (
              <>
                <div>
                  <label className="block text-sm text-muted mb-2">Your Role</label>
                  <select 
                    value={role}
                    onChange={(e) => setRole(e.target.value)}
                    className="form-control-premium"
                  >
                    <option value="client">Client</option>
                    <option value="freelancer">Freelancer</option>
                  </select>
                </div>

                {role === 'freelancer' && (
                  <div>
                    <label className="block text-sm text-muted mb-2">Wallet Address</label>
                    <input
                      type="text"
                      value={walletAddress}
                      onChange={(e) => setWalletAddress(e.target.value)}
                      className="form-control-premium"
                      placeholder="Enter Solana wallet address"
                      required
                    />
                  </div>
                )}
              </>
            )}

            {error && (
              <div className={`p-3 rounded-lg text-sm ${error.includes('successful') || error.includes('created') ? 'bg-green-500/10 text-green-400 border border-green-500/20' : 'bg-red-500/10 text-red-400 border border-red-500/20'}`}>
                {error}
              </div>
            )}

            <button 
              type="submit" 
              disabled={loading}
              className="btn-premium w-full justify-center mt-4 h-11"
            >
              {loading ? 'Processing...' : isLogin ? (
                <>Login <LogIn size={18} /></>
              ) : (
                <>Register <UserPlus size={18} /></>
              )}
            </button>
          </form>
        </div>
      </motion.div>
    </div>
  );
};

export default Home;
