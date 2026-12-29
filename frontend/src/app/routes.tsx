import { Outlet, ScrollRestoration, type RouteObject } from 'react-router';
import CartLink from '@/features/cart/CartLink.tsx';
import CartSkeleton from '@/features/cart/CartSkeleton.tsx';
import PaymentNotice from '@/features/payment/PaymentNotice.tsx';
import ProductDetailPage from '@/features/products/ProductDetailPage.tsx';
import ProductsPage from '@/features/products/ProductsPage.tsx';
import Layout from '@/shared/components/Layout.tsx';
import NotFoundPage from './NotFoundPage.tsx';
import RouteErrorPage from './RouteErrorPage.tsx';

export const routes: RouteObject[] = [
  {
    element: (
      <Layout headerAction={<CartLink />}>
        <PaymentNotice />
        <Outlet />
        <ScrollRestoration />
      </Layout>
    ),
    children: [
      {
        errorElement: <RouteErrorPage />,
        children: [
          { index: true, element: <ProductsPage /> },
          { path: 'products/:productId', element: <ProductDetailPage /> },
          {
            path: 'cart',
            hydrateFallbackElement: (
              <div className="page-container py-8 md:py-12">
                <CartSkeleton />
              </div>
            ),
            lazy: async () => {
              const page = await import('@/features/cart/CartPage.tsx');

              return { Component: page.default };
            },
          },
          {
            path: 'summary',
            hydrateFallbackElement: <></>,
            lazy: async () => {
              const page = await import('@/features/summary/SummaryPage.tsx');

              return { Component: page.default };
            },
          },
          {
            path: 'payment',
            hydrateFallbackElement: <></>,
            lazy: async () => {
              const page = await import('@/features/payment/PaymentPage.tsx');

              return { Component: page.default };
            },
          },
          { path: '*', element: <NotFoundPage /> },
        ],
      },
    ],
  },
];
