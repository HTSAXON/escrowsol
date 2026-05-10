import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../api/axios';
import { useAuth } from '../context/AuthContext';
import { Plus, Eye, Clock, Wallet, CheckCircle2 } from 'lucide-react';
import { motion } from 'framer-motion';

const Dashboard = () => {
  const [escrows, setEscrows] = useState([]);
  const [loading, setLoading] = useState(true);
  const { user } = useAuth();

  useEffect(() => {
    fetchEscrows();
  }, []);

  const fetchEscrows = async () => {
    try {
      const res = await api.get(`/escrow/list/${user.id}`);
      setEscrows(res.data);
    } catch (err) {
      console.error('Failed to fetch escrows');
    } finally {
      setLoading(false);
    }
  };

  const getStatusBadge = (status) => {
    const styles = {
      created: 'text-yellow-400 bg-yellow-400/10 border-yellow-400/20',
      funded: 'text-blue-400 bg-blue-400/10 border-blue-400/20',
      submitted: 'text-purple-400 bg-purple-400/10 border-purple-400/20',
      completed: 'text-mint bg-mint/10 border-mint/20',
      refunded: 'text-red-400 bg-red-400/10 border-red-400/20',
    };
    return (
      <span className={`px-3 py-1 rounded-full text-xs border uppercase font-medium ${styles[status] || 'text-gray-400'}`}>
        {status}
      </span>
    );
  };

  return (
    <div className="container mx-auto px-4 py-12">
      <div className="flex justify-between items-end mb-10">
        <div>
          <h1 className="text-4xl mb-2">My Escrows</h1>
          <p className="text-muted">Manage your active agreements and payments.</p>
        </div>
        {user.role === 'client' && (
          <Link to="/create" className="btn-premium">
            <Plus size={20} /> Create New Escrow
          </Link>
        )}
      </div>

      {loading ? (
        <div className="text-center py-20">
          <div className="animate-spin h-8 w-8 border-2 border-mint border-t-transparent rounded-full mx-auto mb-4"></div>
          <p className="text-muted">Loading your escrows...</p>
        </div>
      ) : escrows.length > 0 ? (
        <motion.div 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="glass-card overflow-hidden"
        >
          <div className="overflow-x-auto">
            <table className="premium-table">
              <thead>
                <tr>
                  <th className="pl-8">ID</th>
                  <th>Role</th>
                  <th>Amount</th>
                  <th>Status</th>
                  <th>Deadline</th>
                  <th className="pr-8 text-right">Action</th>
                </tr>
              </thead>
              <tbody>
                {escrows.map((escrow) => (
                  <tr key={escrow.id} className="hover:bg-white/[0.02] transition-colors">
                    <td className="pl-6 font-mono text-[10px] text-muted">#{escrow.id}</td>
                    <td>
                      <span className="text-xs">
                        {escrow.client_id === user.id ? 'Client' : 'Freelancer'}
                      </span>
                    </td>
                    <td>
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-mint text-sm">{(escrow.amount / 1e9).toFixed(2)}</span>
                        <span className="text-[10px] text-muted">SOL</span>
                      </div>
                    </td>
                    <td>{getStatusBadge(escrow.status)}</td>
                    <td>
                      <div className="flex items-center gap-2 text-xs text-muted">
                        <Clock size={12} />
                        {new Date(escrow.deadline).toLocaleDateString()}
                      </div>
                    </td>
                    <td className="pr-6 text-right">
                      <Link 
                        to={`/escrow/${escrow.id}`} 
                        className="btn-outline-premium py-2 px-4 text-xs inline-flex items-center gap-2"
                      >
                        <Eye size={14} /> View Details
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </motion.div>
      ) : (
        <div className="glass-card p-12 text-center">
          <div className="bg-glass w-16 h-16 rounded-full flex items-center justify-center mx-auto mb-6 border border-glass-border">
            <CheckCircle2 size={32} className="text-muted" />
          </div>
          <h3 className="text-xl mb-2">No escrows found</h3>
          <p className="text-muted mb-8">You don't have any active escrow agreements yet.</p>
          {user.role === 'client' && (
            <Link to="/create" className="btn-premium">
              Start your first agreement
            </Link>
          )}
        </div>
      )}
    </div>
  );
};

export default Dashboard;
