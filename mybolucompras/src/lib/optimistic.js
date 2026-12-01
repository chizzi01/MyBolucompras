// Aplica un cambio optimista a la caché y devuelve rollback() que restaura el snapshot exacto.
// Se restaura vía setState (no setQueryData) para evitar el structural sharing, que devolvería
// una copia en vez de la misma referencia del snapshot.
export function optimisticUpdate(queryClient, key, updater) {
  const snapshot = queryClient.getQueryData(key);
  queryClient.setQueryData(key, updater);
  return () => {
    const query = queryClient.getQueryCache().find({ queryKey: key, exact: true });
    if (query) query.setState({ data: snapshot });
    // El snapshot puede ser más viejo que el servidor: revalidar
    queryClient.invalidateQueries({ queryKey: key, exact: true });
  };
}
