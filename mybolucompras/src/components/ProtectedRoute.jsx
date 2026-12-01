import React from 'react';
import { Navigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import AnimatedSplash from './AnimatedSplash';

export default function ProtectedRoute({ children }) {
  const { user, loading } = useAuth();

  if (loading) return <AnimatedSplash still />;

  if (!user) return <Navigate to="/login" replace />;

  return children;
}
