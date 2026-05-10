import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { LogOut, User as UserIcon } from 'lucide-react';

const Navbar = () => {
  const { user, logout, isAuthenticated } = useAuth();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/');
  };

  return (
    <nav className="navbar-glass">
      <div className="container mx-auto px-4 flex justify-between items-center">
        <Link to={isAuthenticated ? "/dashboard" : "/"} className="text-2xl font-bold text-gradient no-underline">
          EscrowSol
        </Link>
        
        <div className="flex items-center gap-6">
          {isAuthenticated ? (
            <>
              <div className="flex items-center gap-2 text-muted">
                <UserIcon size={18} />
                <span>{user.name}</span>
                <span className="text-xs bg-glass px-2 py-1 rounded border border-glass-border uppercase">
                  {user.role}
                </span>
              </div>
              <Link to="/profile" className="text-sm text-white hover:text-mint transition-colors">
                Edit Profile
              </Link>
              <button 
                onClick={handleLogout}
                className="flex items-center gap-2 text-red-400 hover:text-red-300 transition-colors bg-transparent border-0 cursor-pointer"
              >
                <LogOut size={18} />
                Logout
              </button>
            </>
          ) : (
            <div className="flex gap-4">
              {/* Login/Register handled in Home page */}
            </div>
          )}
        </div>
      </div>
    </nav>
  );
};

export default Navbar;
