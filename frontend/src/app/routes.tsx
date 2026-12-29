import { Outlet, ScrollRestoration, type RouteObject } from 'react-router';
import ProductDetailPage from '@/features/products/ProductDetailPage.tsx';
import ProductsPage from '@/features/products/ProductsPage.tsx';
import Layout from '@/shared/components/Layout.tsx';
import NotFoundPage from './NotFoundPage.tsx';

export const routes: RouteObject[] = [
  {
    element: (
      <Layout>
        <Outlet />
        <ScrollRestoration />
      </Layout>
    ),
    children: [
      { index: true, element: <ProductsPage /> },
      { path: 'products/:productId', element: <ProductDetailPage /> },
      { path: '*', element: <NotFoundPage /> },
    ],
  },
];
