import { useQuery } from '@tanstack/react-query';
import { tarjetasService } from '../../services/tarjetasService';
import { useAuth } from '../../context/AuthContext';

const vacio = [];

export function useTarjetas() {
  const { user } = useAuth();
  const query = useQuery({
    queryKey: ['tarjetas', user?.id],
    queryFn: tarjetasService.list,
    staleTime: 10 * 60 * 1000,
    gcTime: 30 * 60 * 1000,
    enabled: !!user,
  });
  return { ...query, tarjetas: query.data ?? vacio };
}
