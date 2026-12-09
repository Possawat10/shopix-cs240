import { createBrowserRouter } from 'react-router';
import { RootLayout } from './components/layout/RootLayout';
import { AboutPage } from './pages/AboutPage';
import { AdminPage } from './pages/AdminPage';
import { CheckoutPage } from './pages/CheckoutPage';
import { CollectionPage } from './pages/CollectionPage';
import { ComparePage } from './pages/ComparePage';
import { DetailPage } from './pages/DetailPage';
import { FlashSalePage } from './pages/FlashSalePage';
import { ItemsPage } from './pages/ItemsPage';
import { LoginPage } from './pages/LoginPage';
import { NotFoundPage } from './pages/NotFoundPage';
import { OrdersPage } from './pages/OrdersPage';
import { RouteErrorPage } from './pages/RouteErrorPage';
import { VouchersPage } from './pages/VouchersPage';

export const router = createBrowserRouter([
  {
    path: '/',
    element: <RootLayout />,
    errorElement: <RouteErrorPage />,
    children: [
      {
        index: true,
        element: <ItemsPage />,
      },
      {
        path: 'flash-sale',
        element: <FlashSalePage />,
      },
      {
        path: 'vouchers',
        element: <VouchersPage />,
      },
      {
        path: 'product/:id',
        element: <DetailPage />,
      },
      {
        path: 'collection',
        element: <CollectionPage />,
      },
      {
        path: 'checkout',
        element: <CheckoutPage />,
      },
      {
        path: 'orders',
        element: <OrdersPage />,
      },
      {
        path: 'compare',
        element: <ComparePage />,
      },
      {
        path: 'about',
        element: <AboutPage />,
      },
      {
        path: 'login',
        element: <LoginPage />,
      },
      {
        path: 'admin',
        element: <AdminPage />,
      },
      {
        path: '*',
        element: <NotFoundPage />,
      },
    ],
  },
]);
