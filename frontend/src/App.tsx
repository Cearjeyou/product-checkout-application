import { QueryClientProvider } from '@tanstack/react-query';
import { Provider } from 'react-redux';
import { createBrowserRouter } from 'react-router';
import { RouterProvider } from 'react-router/dom';
import { createQueryClient } from '@/app/queryClient.ts';
import { routes } from '@/app/routes.tsx';
import { createStore } from '@/app/store.ts';
import CardProvider from '@/features/payment/CardProvider.tsx';

const store = createStore();
const queryClient = createQueryClient();
const router = createBrowserRouter(routes);

function App() {
  return (
    <Provider store={store}>
      <QueryClientProvider client={queryClient}>
        <CardProvider>
          <RouterProvider router={router} />
        </CardProvider>
      </QueryClientProvider>
    </Provider>
  );
}

export default App;
