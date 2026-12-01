import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { QueryCache, QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { BrowserRouter } from 'react-router-dom';
import { App } from './app';
import { isUnauthorized } from './api/client';
import './styles.css';

let clientRef: QueryClient | null = null;

const queryClient = new QueryClient({
    queryCache: new QueryCache({
        // Un 401 en cualquier query (salvo la propia sesión, que si no entra en bucle) invalida la sesión
        // y RequireAuth redirige a /login.
        onError: (error, query) => {
            if (query.queryKey[0] !== 'session' && isUnauthorized(error)) {
                void clientRef?.removeQueries({ queryKey: ['session'] });
            }
        },
    }),
    defaultOptions: {
        queries: { retry: 1, refetchOnWindowFocus: false, staleTime: 30_000 },
    },
});
clientRef = queryClient;

const root = document.getElementById('root');
if (!root) throw new Error('Falta #root en index.html');

createRoot(root).render(
    <StrictMode>
        <QueryClientProvider client={queryClient}>
            <BrowserRouter>
                <App />
            </BrowserRouter>
        </QueryClientProvider>
    </StrictMode>,
);
